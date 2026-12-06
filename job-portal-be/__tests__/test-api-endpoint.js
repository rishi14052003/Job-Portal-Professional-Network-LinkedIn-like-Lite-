import assert from 'node:assert/strict'
import { once } from 'node:events'
import test from 'node:test'
import express from 'express'
import users from '../routes/userRoutes.js'
import jobs from '../routes/jobRoutes.js'

test('private routes require a signed-in account', async t => {
  const app = express()
  app.use('/api/users', users)
  app.use('/api/jobs', jobs)
  const server = app.listen(0, '127.0.0.1')
  t.after(() => new Promise(resolve => server.close(resolve)))
  await once(server, 'listening')
  for (const [method, route] of [
    ['GET', 'users/profile'], ['PUT', 'users/update'], ['DELETE', 'users/details'],
    ['GET', 'jobs/mine'], ['POST', 'jobs/create'], ['PUT', 'jobs/1'], ['DELETE', 'jobs/1'],
    ['POST', 'jobs/apply'], ['DELETE', 'jobs/withdraw'], ['GET', 'jobs/applications/me'],
    ['GET', 'jobs/1/applications'], ['PUT', 'jobs/applications/1/respond']
  ]) {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/api/${route}`, { method })
    assert.equal(response.status, 401, `${method} ${route}`)
  }
})
