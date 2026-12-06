import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import users from '../routes/userRoutes.js'
import jobs from '../routes/jobRoutes.js'
import db from '../config/db.js'

test('work-email profiles and the hiring flow respect account ownership', async t => {
  const app = express()
  app.use(express.json())
  app.use('/users', users)
  app.use('/jobs', jobs)
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const accounts = []
  t.after(async () => {
    await new Promise(resolve => server.close(resolve))
    try {
      for (const { email } of accounts) {
        await db.execute('DELETE FROM jobs WHERE user_email = ?', [email])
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
    return response.json()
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
    return { email, token }
  }
  const owner = await account('company')
  const colleague = await account('company')
  const applicant = await account('freelancer')
  const otherApplicant = await account('freelancer')
  const posting = { title: 'Designer', location: 'Remote', description: 'Example opening' }
  await request('POST', '/jobs/create', 201, owner.token, posting)
  const { jobs: postings } = await request('GET', '/jobs/mine', 200, owner.token)
  const id = postings[0].id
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
  await request('DELETE', `/jobs/${id}`, 200, owner.token)
})
