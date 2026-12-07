import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import db from '../config/db.js'
import { check, id, relationship, transaction } from '../config/network.js'
import { createNotification } from '../utils/notify.js'

const router = Router()
router.use(protect)
export async function listConnections(user, status, direction) {
  const clause =
    direction === 'in'
      ? 'c.receiver_id=?'
      : direction === 'out'
        ? 'c.requester_id=?'
        : '? IN (c.requester_id,c.receiver_id)'
  const [rows] = await db.execute(
    `SELECT c.id,c.status,d.user_id AS userId,d.name,d.headline FROM connections c
    JOIN user_details d ON d.user_id=IF(c.requester_id=?,c.receiver_id,c.requester_id)
    WHERE ${clause} AND c.status=? ORDER BY c.updated_at DESC,c.id DESC`,
    [user, user, status]
  )
  return rows
}
router.get('/', async (req, res) => res.json({ connections: await listConnections(req.user.id, 'accepted') }))
router.get('/pending', async (req, res) =>
  res.json({ connections: await listConnections(req.user.id, 'pending', 'in') })
)
router.get('/sent', async (req, res) =>
  res.json({ connections: await listConnections(req.user.id, 'pending', 'out') })
)
router.get('/status/:userId', async (req, res) =>
  res.json((await relationship(db, req.user.id, id(req.params.userId))) || { status: 'none' })
)
router.get('/suggestions', async (req, res) => {
  const [people] = await db.execute(
    `WITH edges AS (
    SELECT requester_id AS a,receiver_id AS b FROM connections WHERE status='accepted'
    UNION ALL SELECT receiver_id,requester_id FROM connections WHERE status='accepted')
    SELECT d.user_id AS userId,d.name,d.headline,COUNT(*) AS mutualConnections FROM edges first_edge
    JOIN edges second_edge ON first_edge.b=second_edge.a JOIN user_details d ON d.user_id=second_edge.b
    WHERE first_edge.a=? AND second_edge.b<>? AND NOT EXISTS(SELECT 1 FROM connections c
    WHERE c.pair_low=LEAST(?,second_edge.b) AND c.pair_high=GREATEST(?,second_edge.b))
    GROUP BY d.user_id,d.name,d.headline ORDER BY mutualConnections DESC,d.user_id LIMIT 10`,
    Array(4).fill(req.user.id)
  )
  res.json({ people })
})
router.post('/request/:userId', async (req, res) => {
  const me = req.user.id,
    other = id(req.params.userId)
  check(me !== other, 'Choose another member.')
  const [people] = await db.execute(
    "SELECT user_id FROM user_details WHERE user_id=? AND role IN ('company','freelancer')",
    [other]
  )
  check(people.length, 'Member not found.', 404)
  try {
    await db.execute('INSERT INTO connections(requester_id,receiver_id) VALUES (?,?)', [me, other])
  } catch (e) {
    if (e.code !== 'ER_DUP_ENTRY') throw e
    const [result] = await db.execute(
      "UPDATE connections SET requester_id=?,receiver_id=?,status='pending' WHERE pair_low=? AND pair_high=? AND status='rejected' AND updated_at<=CURRENT_TIMESTAMP-INTERVAL 30 DAY",
      [me, other, Math.min(me, other), Math.max(me, other)]
    )
    check(result.affectedRows, 'A connection or recent request already exists.', 409)
  }
  res.sendStatus(201)
})
for (const [action, status] of [
  ['accept', 'accepted'],
  ['reject', 'rejected']
]) {
  router.put('/:id/' + action, async (req, res) => {
    const requester = await transaction(async (conn) => {
      const [rows] = await conn.execute(
        "SELECT requester_id FROM connections WHERE id=? AND receiver_id=? AND status='pending' FOR UPDATE",
        [id(req.params.id), req.user.id]
      )
      check(rows.length, 'Pending invitation not found.', 404)
      await conn.execute('UPDATE connections SET status=? WHERE id=?', [status, req.params.id])
      return rows[0].requester_id
    })
    if (status === 'accepted') {
      await createNotification(requester, req.user.id, 'connection', 'Connection accepted', name => name + ' accepted your connection request.', req.params.id)
    }
    res.sendStatus(204)
  })
}
router.delete('/:id', async (req, res) => {
  const [r] = await db.execute(
    "DELETE FROM connections WHERE id=? AND ((status='pending' AND requester_id=?) OR (status='accepted' AND ? IN (requester_id,receiver_id)))",
    [id(req.params.id), req.user.id, req.user.id]
  )
  res.sendStatus(r.affectedRows ? 204 : 404)
})
export default router
