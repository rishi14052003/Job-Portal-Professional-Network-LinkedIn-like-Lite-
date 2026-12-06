import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import users from '../routes/userRoutes.js'
import jobs from '../routes/jobRoutes.js'
import { InputError } from '../config/network.js'
import connections from '../routes/connectionRoutes.js'
import db from '../config/db.js'

test('work-email profiles and the hiring flow respect account ownership', async t => {
  const app = express()
  app.use(express.json())
  app.use('/users', users)
  app.use('/jobs', jobs)
  app.use('/connections',connections)
  app.use((err,req,res,next)=>err instanceof InputError ? res.status(err.status).json({message:err.message}) : next(err))
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const accounts = []
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    try {
      for (const { email } of accounts) {
        await db.execute('DELETE FROM user_login WHERE user_email = ?', [email])
      }
    } finally { await db.end() }
  })
  async function request(method, route, status, token, body) {
    const headers = { 'Content-Type': 'application/json' }
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(`http://127.0.0.1:${server.address().port}${route}`, {
      method, headers, body: JSON.stringify(body)
    })
    assert.equal(response.status, status, `${method} ${route}`)
    return response.headers.get('content-type')?.includes('application/json') ? response.json() : null
  }
  async function account(role) {
    const email = `${randomUUID()}@example.test`
    const password = randomUUID()
    await request('POST', '/users/register', 201, null, { user_email: email, password })
    accounts.push({ email })
    const { token } = await request('POST', '/users/login', 200, null, { user_email: email, password })
    const profile = { role, name: 'Test member', age: 30, companyName: 'Shared display name', skillsList: [{ skills: 'Design', experience: 2 }] }
    await request('PUT', '/users/update', 200, token, profile)
    const { userDetails } = await request('GET', '/users/profile', 200, token)
    assert.equal(userDetails.role, role)
    return { email, token, password }
  }
  async function checkSessionRotation(member) {
    const base = 'http://127.0.0.1:' + server.address().port + '/users'
    const response = await fetch(base + '/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_email: member.email, password: member.password })
    })
    assert.equal(response.status, 200)
    const cookie = res => res.headers.get('set-cookie').split(';')[0]
    const headers = { Cookie: cookie(response), Authorization: 'Bearer ' + (await response.json()).token, 'X-Requested-With': 'Workaholic' }
    const refresh = () => fetch(base + '/refresh', { method: 'POST', headers })
    const attempts = await Promise.all([refresh(), refresh()])
    assert.deepEqual(attempts.map(res => res.status).sort(), [200, 401])
    headers.Cookie = cookie(attempts.find(res => res.ok))
    assert.equal((await fetch(base + '/logout', { method: 'POST', headers })).status, 204)
    assert.equal((await refresh()).status, 401)
  }
  const owner = await account('company')
  await checkSessionRotation(owner)
  const colleague = await account('company')
  const applicant = await account('freelancer')
  const otherApplicant = await account('freelancer')
  const posting = { title: 'Designer', location: 'Remote', description: 'Example opening', remote_work: true, job_type: 'contract', experience_level: 'senior', salary_range: '100-120' }
  await request('POST', '/jobs/create', 201, owner.token, posting)
  const { jobs: postings } = await request('GET', '/jobs/mine', 200, owner.token)
  const id = postings[0].id
  assert.equal(postings[0].job_type, 'contract')
  assert.equal(postings[0].remote_work, 1)
  await request('PUT', `/jobs/${id}`, 400, owner.token, { ...posting, job_type: 'unknown' })
  await request('PUT', `/jobs/${id}`, 200, owner.token, { title: 'Designer', location: 'Remote', description: 'Updated' })
  assert.equal((await request('GET', '/jobs?jobId=' + id, 200)).jobs.find(job => job.id === id)?.salary_range, '100-120')
  await request('POST', `/jobs/${id}/save`, 204, applicant.token)
  await request('POST', `/jobs/${id}/save`, 204, applicant.token)
  assert.equal((await request('GET', '/jobs/saved', 200, applicant.token)).jobs.length, 1)
  assert.equal((await request('GET', '/jobs/saved', 200, otherApplicant.token)).jobs.length, 0)
  assert.deepEqual((await request('GET', '/jobs/mine', 200, colleague.token)).jobs, [])
  await request('PUT', `/jobs/${id}`, 404, colleague.token, posting)
  await request('DELETE', `/jobs/${id}`, 404, colleague.token)
  await request('POST', '/jobs/create', 403, applicant.token, posting)
  await request('POST', '/jobs/apply', 201, applicant.token, { job_id: id })
  await request('POST', '/jobs/apply', 201, otherApplicant.token, { job_id: id })
  assert.equal((await request('GET', '/jobs/mine', 200, owner.token)).jobs[0].applicantCount, 2)
  await request('DELETE', '/jobs/withdraw', 200, otherApplicant.token, { job_id: id })
  assert.equal((await request('GET', '/jobs/mine', 200, owner.token)).jobs[0].applicantCount, 1)
  const applicants = await request('GET', `/jobs/${id}/applications`, 200, owner.token)
  assert.equal(applicants[0].user_email, applicant.email)
  await request('GET', `/jobs/${id}/applications`, 404, colleague.token)
  await request('GET', `/jobs/${id}/applications`, 403, applicant.token)
  const decision = `/jobs/applications/${applicants[0].applicationId}/respond`
  await request('PUT', decision, 404, colleague.token, { action: 'reject' })
  await request('PUT', decision, 200, owner.token, { action: 'accept' })
  assert.equal((await request('GET', '/jobs/applications/me', 200, applicant.token)).applications[0].status, 'accepted')
  assert.deepEqual((await request('GET', '/jobs/applications/me', 200, otherApplicant.token)).applications, [])
  await request('GET', `/jobs/freelancer/${applicant.email}/applications`, 403, otherApplicant.token)
  await request('GET', `/users/${owner.email}`, 403, colleague.token)
  await request('DELETE', '/users/details', 403, colleague.token, { user_email: owner.email })
  await request('PUT', '/users/update', 403, colleague.token, { user_email: owner.email })
  await request('PUT', decision, 200, owner.token, { action: 'accept' })
  const { notifications } = await request('GET', '/users/notifications', 200, applicant.token)
  assert.equal(notifications.length, 1)
  await request('PUT', `/users/notifications/${notifications[0].id}/read`, 404, otherApplicant.token)
  await request('PUT', `/users/notifications/${notifications[0].id}/read`, 204, applicant.token)
  const body = { applicationId: applicants[0].applicationId, message: 'Can we schedule an interview?' }
  await request('POST', '/users/messages', 404, colleague.token, body)
  await request('POST', '/users/messages', 403, owner.token, body)
  const profile = await request('GET','/users/profile/me',200,applicant.token)
  await request('POST','/connections/request/'+profile.userId,201,owner.token)
  const pending = await request('GET','/connections/pending',200,applicant.token)
  await request('PUT','/connections/'+pending.connections[0].id+'/accept',204,applicant.token)
  await request('POST', '/users/messages', 201, owner.token, body)
  assert.equal((await request('GET', '/users/messages', 200, applicant.token)).messages[0].message, body.message)
  assert.equal((await request('GET', '/users/messages', 200, otherApplicant.token)).messages.length, 0)
  await request('DELETE', '/users/account', 403, applicant.token, { password: 'wrong' })
  await request('DELETE', '/users/account', 204, applicant.token, { password: applicant.password })
  await request('GET', '/users/profile', 401, applicant.token)
  assert.equal((await request('GET', '/users/messages', 200, owner.token)).messages.length, 0)
  assert.equal((await request('GET', '/jobs/mine', 200, owner.token)).jobs[0].applicantCount, 0)
  await request('DELETE', '/users/account', 204, owner.token, { password: owner.password })
  const [deleted] = await db.execute('SELECT id FROM jobs WHERE id = ?', [id])
  assert.equal(deleted.length, 0)
})
