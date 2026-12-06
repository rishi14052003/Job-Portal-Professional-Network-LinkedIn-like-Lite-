import db from '../config/db.js'
import { check, id, relationship, string, transaction } from '../config/network.js'

export async function openThread(conn, me, other) {
  check(me !== other, 'Choose another member.')
  const link = await relationship(conn, me, other, true)
  check(link?.status === 'accepted', 'Connect with this member before messaging.', 403)
  const [r] = await conn.execute(
    'INSERT INTO conversations(low_id,high_id) VALUES (?,?) ON DUPLICATE KEY UPDATE id=LAST_INSERT_ID(id)',
    [Math.min(me, other), Math.max(me, other)]
  )
  const thread = r.insertId
  await conn.execute(
    'INSERT IGNORE INTO conversation_participants(conversation_id,user_id) VALUES (?,?),(?,?)',
    [thread, me, thread, other]
  )
  return thread
}
async function participant(conn, thread, me) {
  const [rows] = await conn.execute(
    'SELECT IF(c.low_id=?,c.high_id,c.low_id) AS other FROM conversations c JOIN conversation_participants cp ON cp.conversation_id=c.id WHERE c.id=? AND cp.user_id=?',
    [me, thread, me]
  )
  check(rows.length, 'Conversation not found.', 404)
  return rows[0].other
}
export async function writeMessage(conn, thread, me, content, job = null) {
  const other = await participant(conn, thread, me)
  const link = await relationship(conn, me, other, true)
  check(link?.status === 'accepted', 'Connect with this member before messaging.', 403)
  const [r] = await conn.execute(
    `INSERT INTO messages(conversation_id,sender_id,sender_email,receiver_email,job_id,message)
    SELECT ?,s.id,s.user_email,r.user_email,?,? FROM user_login s JOIN user_login r ON r.id=? WHERE s.id=?`,
    [thread, job, string(content, 2000), other, me]
  )
  await conn.execute('UPDATE conversations SET updated_at=CURRENT_TIMESTAMP(6) WHERE id=?', [thread])
  return r.insertId
}
export async function createConversation(req, res) {
  const thread = await transaction((conn) => openThread(conn, req.user.id, id(req.body.userId)))
  res.json({ conversationId: thread })
}
export async function send(req, res) {
  const messageId = await transaction((conn) =>
    writeMessage(conn, id(req.params.id), req.user.id, req.body.content)
  )
  res.status(201).json({ id: messageId })
}
export async function list(req, res) {
  const [conversations] = await db.execute(
    `SELECT c.id,c.updated_at,d.user_id AS userId,d.name,
    (SELECT LEFT(m.message,140) FROM messages m WHERE m.conversation_id=c.id ORDER BY m.id DESC LIMIT 1) AS preview,
    (SELECT COUNT(*) FROM messages m WHERE m.conversation_id=c.id AND m.sender_id<>? AND m.is_read=0) AS unread
    FROM conversations c JOIN conversation_participants cp ON cp.conversation_id=c.id
    JOIN user_details d ON d.user_id=IF(c.low_id=?,c.high_id,c.low_id)
    WHERE cp.user_id=? ORDER BY c.updated_at DESC,c.id DESC`,
    Array(3).fill(req.user.id)
  )
  res.json({ conversations })
}
export async function threadMessages(req, res) {
  const thread = id(req.params.id),
    me = req.user.id
  await participant(db, thread, me)
  const before = req.query.before ? id(req.query.before) : 2147483648
  const [messages] = await db.execute(
    `SELECT m.id,m.message AS content,m.sender_id,m.sent_at AS created_at,d.name FROM messages m
    JOIN user_details d ON d.user_id=m.sender_id WHERE m.conversation_id=? AND m.id<? ORDER BY m.id DESC LIMIT 51`,
    [thread, before]
  )
  const more = messages.length > 50
  if (more) messages.pop()
  res.json({ messages: messages.reverse(), nextCursor: more ? messages[0].id : null })
}
export async function markRead(req, res) {
  const thread = id(req.params.id),
    me = req.user.id,
    through = req.body?.through ? id(req.body.through) : 2147483647
  await transaction(async (conn) => {
    await participant(conn, thread, me)
    await conn.execute(
      'UPDATE messages SET is_read=1 WHERE conversation_id=? AND sender_id<>? AND id<=? AND is_read=0',
      [thread, me, through]
    )
    await conn.execute(
      'UPDATE conversation_participants SET last_read_at=CURRENT_TIMESTAMP WHERE conversation_id=? AND user_id=?',
      [thread, me]
    )
  })
  res.sendStatus(204)
}
export async function unread(req, res) {
  const [[r]] = await db.execute(
    'SELECT COUNT(*) AS unread FROM conversation_participants cp JOIN messages m ON m.conversation_id=cp.conversation_id WHERE cp.user_id=? AND m.sender_id<>? AND m.is_read=0',
    [req.user.id, req.user.id]
  )
  res.json(r)
}
