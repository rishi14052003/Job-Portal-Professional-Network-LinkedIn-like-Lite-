import { purgeReadNotifications } from '../utils/notificationCleanup.js'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import db from '../config/db.js'
import { InputError } from '../config/network.js'
import { signToken } from '../middleware/authMiddleware.js'
import people from '../routes/userRoutes.js'
import connections from '../routes/connectionRoutes.js'
import posts from '../routes/postRoutes.js'
import search from '../routes/searchRoutes.js'
import alerts from '../routes/notificationRoutes.js'
import { messages } from '../routes/socialRoutes.js'

test('members share profiles, private posts and conversations within their network', async (t) => {
  const app = express(),
    accounts = []
  app.use(express.json())
  for (const [mount, router] of Object.entries({
    users: people,
    posts,
    connections,
    search,
    messages,
    notifications: alerts
  }))
    app.use('/' + mount, router)
  app.use((err, req, res, next) =>
    err instanceof InputError ? res.status(err.status).json({ message: err.message }) : next(err)
  )
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    await new Promise((resolve) => server.close(resolve))
    try {
      for (const a of accounts) await db.execute('DELETE FROM user_login WHERE id=?', [a.id])
    } finally {
      await db.end()
    }
  })
  async function member() {
    const email = randomUUID() + '@example.test'
    const [r] = await db.execute('INSERT INTO user_login(user_email,password) VALUES (?,?)', [
      email,
      'fixture'
    ])
    const a = { id: r.insertId, token: signToken(r.insertId) }
    accounts.push(a)
    await db.execute(
      "INSERT INTO user_details(user_id,name,role,details_completed) VALUES (?,?,'freelancer',1)",
      [a.id, 'Member ' + a.id]
    )
    await db.execute('INSERT INTO freelancer_details(user_id,skills_json) VALUES (?,?)', [
      a.id,
      JSON.stringify([{ skills: 'Design' }])
    ])
    return a
  }
  async function request(actor, method, path, status, body) {
    const r = await fetch('http://127.0.0.1:' + server.address().port + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(actor ? { Authorization: 'Bearer ' + actor.token } : {})
      },
      body: JSON.stringify(body)
    })
    const text = await r.text()
    assert.equal(r.status, status, method + ' ' + path + ' ' + text)
    return r.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : null
  }
  const a = await member(),
    b = await member(),
    c = await member()
  const inbox = '/notifications'
  const count = async (actor) => (await request(actor, 'GET', inbox + '/unread-count', 200)).count
  const initial = await request(a, 'GET', inbox, 200)
  assert.deepEqual(initial, {
    success: true,
    notifications: [],
    totalUnread: 0,
    currentPage: 1,
    totalPages: 0
  })
  assert.equal(await count(a), 0)
  async function connect(from, to) {
    await request(from, 'POST', '/connections/request/' + to.id, 201)
    await request(to, 'POST', '/connections/request/' + from.id, 409)
    const pending = (await request(to, 'GET', '/connections/pending', 200)).connections.find(
      (r) => r.userId === from.id
    )
    await request(from, 'PUT', '/connections/' + pending.id + '/accept', 404)
    await request(to, 'PUT', '/connections/' + pending.id + '/accept', 204)
    return pending.id
  }
  await request(a, 'PUT', '/users/profile', 204, {
    headline: 'Interface designer',
    about: 'Work samples',
    open_to_work: true
  })
  const me = await request(a, 'GET', '/users/profile/me', 200)
  const pub = await request(null, 'GET', '/users/profile/' + a.id, 200)
  assert.equal(pub.profileViews, me.profileViews + 1)
  assert.equal(pub.user_email, undefined)
  const exp = { company_name: 'Example', role: 'Designer', start_date: '2024-01-01' }
  const job = await request(a, 'POST', '/users/experience', 201, exp)
  await request(b, 'DELETE', '/users/experience/' + job.id, 404)
  await request(a, 'PUT', '/users/experience/' + job.id, 400, { ...exp, end_date: '2023-01-01' })
  await request(a, 'POST', '/users/education', 201, {
    institution: 'Academy',
    start_year: 2016,
    end_year: 2020
  })
  await request(b, 'POST', '/users/' + a.id + '/endorse', 201, { skill: 'Design' })
  await request(b, 'POST', '/users/' + a.id + '/endorse', 409, { skill: 'Design' })
  assert.equal((await request(a, 'GET', '/users/profile/me', 200)).skills[0].count, 1)
  const [listing] = await db.execute(
    "INSERT INTO jobs(company_id,title,description,location,remote_work,job_type) VALUES (?,'Network fixture engineer','Build search','Pune',1,'contract')",
    [a.id]
  )
  const found = await request(
    b,
    'GET',
    '/search/jobs?q=engineer&location=Pune&remote=1&job_type=contract',
    200
  )
  assert.ok(found.jobs.some((j) => j.id === listing.insertId))
  const excluded = await request(b, 'GET', '/search/jobs?q=engineer&remote=0', 200)
  assert.ok(excluded.jobs.every((j) => j.id !== listing.insertId))
  const link = await connect(a, b)
  await connect(b, c)
  assert.ok(
    (await request(a, 'GET', '/connections/suggestions', 200)).people.some(
      (p) => p.userId === c.id && p.mutualConnections === 1
    )
  )
  const post = await request(a, 'POST', '/posts', 201, { content: 'Private draft' })
  const path = '/posts/' + post.id
  assert.equal(post.author.id, a.id)
  assert.equal(post.visibility, 'connections')
  const endorsements = (await request(a, 'GET', inbox, 200)).notifications.filter(
    (n) => n.type === 'endorsement'
  )
  assert.equal(endorsements.length, 1)
  assert.ok(endorsements[0].message.includes('Member ' + b.id))
  await request(a, 'PUT', inbox + '/read-all', 200)
  assert.equal(await count(a), 0)
  await request(a, 'POST', path + '/like', 400)
  await request(a, 'POST', path + '/repost', 400)
  await request(b, 'POST', path + '/like', 204)
  assert.equal(await count(a), 1)
  const likePage = await request(a, 'GET', inbox + '?page=1&limit=1', 200)
  const like = likePage.notifications[0]
  assert.equal(likePage.totalUnread, 1)
  assert.equal(like.type, 'like')
  assert.equal(like.relatedId, post.id)
  assert.equal(like.isRead, false)
  assert.ok(like.createdAt)
  const item = inbox + '/' + like.id
  await request(b, 'PUT', item + '/read', 404)
  await request(b, 'DELETE', item, 404)
  for (let n = 0; n < 2; n++) await request(a, 'PUT', item + '/read', 200)
  assert.equal(await count(a), 0)
  assert.equal((await request(a, 'GET', inbox, 200)).notifications[0].isRead, true)
  await request(a, 'DELETE', item, 200)
  await request(a, 'DELETE', item, 404)
  await request(b, 'POST', path + '/like', 409)
  assert.equal(await count(a), 0)
  await request(a, 'PUT', path, 204, { content: 'Revised draft', visibility: 'public' })
  await request(a, 'POST', '/posts', 400, { content: 'Photo', image_url: 'https://example.test/photo' })
  await request(c, 'GET', path + '/comments', 404)
  await request(c, 'PUT', path, 404, { content: 'Other' })
  const comment = await request(b, 'POST', path + '/comments', 201, { content: 'Interesting' })
  const reply = await request(a, 'POST', path + '/comments', 201, {
    content: 'Thanks',
    parent_comment_id: comment.id
  })
  await request(b, 'POST', path + '/comments', 400, { content: 'Too deep', parent_comment_id: reply.id })
  await request(b, 'POST', path + '/repost', 204)
  await request(b, 'POST', path + '/repost', 409)
  await request(b, 'POST', path + '/comments', 400, { content: 'a'.repeat(501) })
  const threadPage = await request(a, 'GET', path + '/comments?page=1&limit=1', 200)
  assert.equal(threadPage.comments[0].replies[0].id, reply.id)
  assert.equal(threadPage.comments[0].canDelete, true)
  assert.equal(threadPage.comments[0].author.id, b.id)
  let feed = (await request(b, 'GET', '/posts/feed', 200)).posts
  assert.equal(feed[0].like_count, 1)
  assert.equal(feed[0].comment_count, 2)
  assert.ok(!(await request(c, 'GET', '/posts/feed', 200)).posts.some((p) => p.id === post.id))
  assert.equal(feed[0].repost_count, 1)
  assert.deepEqual(await request(b, 'DELETE', path + '/like', 200), {
    success: true,
    message: 'Like removed.'
  })
  assert.deepEqual(await request(b, 'DELETE', path + '/like', 404), {
    success: false,
    message: 'You have not liked this post.'
  })
  await request(b, 'DELETE', path + '/repost', 204)
  const after = (await request(b, 'GET', '/posts/feed?limit=1', 200)).posts[0]
  assert.equal(after.repost_count, 0)
  assert.equal(after.like_count, 0)
  await request(a, 'DELETE', path + '/comments/' + comment.id, 204)
  assert.equal((await request(b, 'GET', '/posts/feed', 200)).posts[0].comment_count, 0)
  const commentAlert = (await request(a, 'GET', inbox, 200)).notifications[0]
  assert.equal(commentAlert.relatedId, comment.id)
  assert.equal(commentAlert.type, 'comment')
  assert.equal((await request(a, 'PUT', inbox + '/read-all', 200)).updated, 1)
  assert.equal((await request(a, 'PUT', inbox + '/read-all', 200)).updated, 0)
  assert.equal((await request(a, 'GET', '/notifications/unread-count', 200)).unread, 0)
  assert.ok(
    (await request(b, 'GET', '/search?q=Interface', 200)).users.results.some((p) => p.userId === a.id)
  )
  await request(a, 'POST', '/messages/conversations', 403, { userId: c.id })
  const thread = (await request(a, 'POST', '/messages/conversations', 200, { userId: b.id })).conversationId
  assert.equal(
    (await request(b, 'POST', '/messages/conversations', 200, { userId: a.id })).conversationId,
    thread
  )
  await request(b, 'POST', '/messages/conversations/' + thread, 201, { content: 'Hello' })
  await request(c, 'GET', '/messages/conversations/' + thread, 404)
  assert.equal((await request(a, 'GET', '/messages/unread-count', 200)).unread, 1)
  await request(a, 'PUT', '/messages/conversations/' + thread + '/read', 204)
  assert.equal((await request(a, 'GET', '/messages/unread-count', 200)).unread, 0)
  for (let n = 0; n < 21; n++)
    await db.execute('INSERT INTO posts(user_id,content) VALUES (?,?)', [a.id, 'Cursor fixture ' + n])
  const one = await request(b, 'GET', '/posts/feed?limit=1', 200)
  assert.equal(one.posts.length, 1)
  const older = await request(b, 'GET', '/posts/feed?limit=2&cursor=' + one.posts[0].id, 200)
  assert.equal(older.posts.length, 2)
  assert.ok(older.posts.every((p) => p.id < one.posts[0].id))
  for (let n = 0; n < 21; n++) {
    await db.execute('INSERT INTO notifications(user_id,title,message) VALUES (?,?,?)', [
      c.id,
      'Fixture',
      'Page ' + n
    ])
  }
  const capped = await request(c, 'GET', inbox + '?limit=80', 200)
  assert.equal(capped.notifications.length, 20)
  const last = await request(c, 'GET', inbox + '?page=2', 200)
  assert.equal(last.currentPage, 2)
  assert.equal(last.totalPages, capped.totalPages)
  assert.ok(
    last.notifications.length && last.notifications.every((row) => row.id < capped.notifications.at(-1).id)
  )
  await request(c, 'GET', inbox + '?page=0', 400)
  const oldIds = []
  for (const [age, isRead] of [
    [91, 1],
    [91, 0],
    [89, 1]
  ]) {
    const [result] = await db.execute(
      'INSERT INTO notifications(user_id,title,message,is_read,created_at) VALUES (?,?,?,?,DATE_SUB(CURRENT_TIMESTAMP, INTERVAL ? DAY))',
      [c.id, 'Retention', 'Fixture', isRead, age]
    )
    oldIds.push(result.insertId)
  }
  await purgeReadNotifications()
  const [retained] = await db.execute('SELECT id FROM notifications WHERE id IN (?,?,?) ORDER BY id', oldIds)
  assert.deepEqual(
    retained.map((row) => row.id),
    oldIds.slice(1)
  )
  const first = await request(b, 'GET', '/posts/feed', 200)
  assert.equal(first.posts.length, 20)
  const second = await request(b, 'GET', '/posts/feed?cursor=' + first.nextCursor, 200)
  assert.ok(second.posts.length > 0 && second.posts.every((p) => first.posts.every((q) => q.id !== p.id)))
  await request(b, 'DELETE', '/connections/' + link, 204)
  await request(b, 'POST', '/messages/conversations/' + thread, 403, { content: 'Hello' })
  await request(b, 'GET', path + '/comments', 404)
  await t.test('search finds members and jobs with filters, totals and prefix suggestions', async () => {
    const get = (path, status = 200) => request(b, 'GET', '/search' + path, status)
    await request(null, 'GET', '/search?q=react', 401)
    for (const q of ['', 'a', 'x'.repeat(101)]) await get('/users?q=' + q, 400)
    assert.equal((await get('/users?q=a', 400)).message, 'Search query must be at least 2 characters.')
    for (const filter of [
      'job_type=invalid',
      'experience_level=invalid',
      'remote=maybe',
      'page=0',
      'limit=-1'
    ])
      await get('/jobs?q=react&' + filter, 400)
    await get('/users?q=jo&role=admin', 400)
    await get('/suggestions?q=r&type=bad', 400)
    await db.execute("UPDATE user_details SET name='John Example',location='Pune' WHERE user_id=?", [a.id])
    await db.execute('UPDATE freelancer_details SET skills_json=? WHERE user_id=?', [
      JSON.stringify([{ skills: 'React', experience: 2 }]),
      a.id
    ])
    const jobs = []
    for (let i = 0; i < 7; i++) {
      const profile = await member()
      await db.execute(
        "UPDATE user_details SET name=?,role='company',company_name='Test company' WHERE user_id=?",
        ['React studio ' + i, profile.id]
      )
      const [job] = await db.execute(
        `INSERT INTO jobs(company_id,title,description,location,job_type,experience_level,remote_work)
        VALUES (?,?,'Develop React applications','Pune',?,?,?)`,
        [
          profile.id,
          'React engineer ' + i,
          i % 2 ? 'contract' : 'full-time',
          i % 2 ? 'senior' : 'mid',
          i % 2 ? 0 : 1
        ]
      )
      jobs.push(job.insertId)
    }
    await db.execute("UPDATE jobs SET status='closed' WHERE id=?", [jobs[6]])
    await db.execute(
      'INSERT INTO saved_jobs(job_id,user_email) SELECT ?,user_email FROM user_login WHERE id=?',
      [jobs[0], b.id]
    )
    await db.execute(
      'INSERT INTO job_applications(job_id,user_email) SELECT ?,user_email FROM user_login WHERE id=?',
      [jobs[0], b.id]
    )
    assert.ok((await get('/users?q=jo')).users.some((u) => u.id === a.id))
    const members = await get('/users?q=john&role=freelancer&location=pune')
    assert.ok(members.users.some((u) => u.id === a.id))
    assert.ok(
      members.users.every((u) => u.role === 'freelancer' && u.location.toLowerCase().includes('pune'))
    )
    assert.ok(!(await get('/users?q=me')).users.some((u) => u.id === b.id))
    const skilled = await get('/users?q=react&role=freelancer')
    assert.ok(skilled.users.some((u) => u.id === a.id))
    for (const q of ['%25react%25', 're_act', 're%5Cact'])
      assert.deepEqual((await get('/users?q=' + q + '&role=freelancer')).users, skilled.users)
    assert.ok(!(await get('/users?q=System%20Administrator')).users.some(u => u.role === 'admin'))
    const noPeople = await get('/users?q=zznomatchfixture')
    assert.deepEqual([noPeople.success, noPeople.users, noPeople.total], [true, [], 0])
    for (let i = 0; i < 22; i++) {
      await db.execute("INSERT INTO jobs(company_id,title,description,location) VALUES (?,?,'Fixture','Pune')",
        [a.id, 'Pagingsample ' + i])
    }
    const defaultPage = await get('/jobs?q=pagingsample')
    const limited = await get('/jobs?q=pagingsample&limit=500')
    assert.equal(defaultPage.jobs.length, 10)
    assert.equal(limited.jobs.length, 20)
    assert.equal(limited.totalPages, 2)
    const global = await get('?q=react')
    assert.equal(global.users.results.length, 5)
    assert.equal(global.jobs.results.length, 5)
    assert.equal(global.users.total, (await get('/users?q=react')).totalResults)
    assert.equal(global.jobs.total, (await get('/jobs?q=react')).totalResults)
    const short = await get('/jobs?q=re')
    assert.ok(short.jobs.some((j) => j.id === jobs[0]))
    assert.ok(short.jobs.every((j) => j.title.toLowerCase().includes('re')))
    const full = await get('/jobs?q=react&job_type=full-time&experience_level=mid&remote=true&location=pune')
    assert.ok(
      full.jobs.length &&
        full.jobs.every((j) => j.remote_work && j.job_type === 'full-time' && j.experience_level === 'mid')
    )
    assert.ok(full.jobs.every((j, i) => !i || j.relevance <= full.jobs[i - 1].relevance))
    const saved = full.jobs.find((j) => j.id === jobs[0])
    assert.equal(saved.isSaved, true)
    assert.equal(saved.application_count, 1)
    assert.ok(full.jobs.some((j) => j.isSaved === false))
    assert.ok(!full.jobs.some((j) => j.id === jobs[6]))
    for (const [value, expected] of [
      ['1', 1],
      ['false', 0],
      ['0', 0]
    ]) {
      const list = await get('/jobs?q=react&remote=' + value)
      assert.equal(list.filters.remote, expected)
      assert.ok(list.jobs.length && list.jobs.every((j) => j.remote_work === expected))
    }
    const second = await get('/jobs?q=react&page=2&limit=1')
    assert.equal(second.currentPage, 2)
    assert.equal(second.totalPages, second.totalResults)
    assert.equal(second.jobs.length, 1)
    const empty = await get('/jobs?q=zznomatchfixture')
    assert.deepEqual([empty.success, empty.jobs, empty.totalResults, empty.totalPages], [true, [], 0, 0])
    const hints = (await get('/suggestions?q=r')).suggestions
    assert.equal(hints.users.length, 5)
    assert.equal(hints.jobs.length, 5)
    assert.ok(hints.users.every((u) => u.name.toLowerCase().startsWith('r')))
    const onlyJobs = (await get('/suggestions?q=re&type=jobs')).suggestions
    assert.deepEqual(onlyJobs.users, [])
    assert.ok(onlyJobs.jobs.every((j) => j.title.toLowerCase().startsWith('re')))
  })
})
