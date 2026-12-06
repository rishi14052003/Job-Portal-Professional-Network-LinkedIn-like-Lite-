import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import db from '../config/db.js'
import { check, id, notify, string, transaction } from '../config/network.js'
import { deleteImage, finishUpload, imageUrl, uploadTicket } from '../config/storage.js'

const router = Router()
router.use(protect)
const audience = `(p.user_id=? OR p.visibility='public' OR EXISTS(SELECT 1 FROM connections c
 WHERE c.status='accepted' AND c.pair_low=LEAST(?,p.user_id) AND c.pair_high=GREATEST(?,p.user_id)))`
async function allowed(conn, viewer, postId, lock = false) {
  const [rows] = await conn.execute(
    'SELECT p.id,p.user_id,p.image_url FROM posts p WHERE p.id=? AND ' +
      audience +
      (lock ? ' FOR UPDATE' : ''),
    [postId, viewer, viewer, viewer]
  )
  check(rows.length, 'Post not found.', 404)
  return rows[0]
}
function fields(body) {
  const visibility = body.visibility ?? 'connections'
  check(['public', 'connections'].includes(visibility), 'Invalid audience.')
  return [string(body.content, 3000), visibility]
}
router.post('/image/upload-url', uploadTicket)
router.post('/', async (req, res) => {
  const [content, visibility] = fields(req.body)
  const key = req.body.imageKey ? await finishUpload(req.user.id, req.body.imageKey) : null
  try {
    const [r] = await db.execute('INSERT INTO posts(user_id,content,visibility,image_url) VALUES (?,?,?,?)', [
      req.user.id,
      content,
      visibility,
      key
    ])
    res.status(201).json({ id: r.insertId })
  } catch (e) {
    await deleteImage(key)
    throw e
  }
})
async function list(req, res) {
  const me = req.user.id,
    author = req.params.userId && id(req.params.userId)
  let timestamp = 253402300799,
    lastId = 2147483647
  if (req.query.cursor) {
    const match = /^(\d{1,12})\.(\d{1,10})$/.exec(req.query.cursor)
    check(match, 'Invalid post cursor.')
    timestamp = Number(match[1])
    lastId = id(match[2])
  }
  const [rows] = await db.execute(
    `WITH network AS (
    SELECT ? AS member UNION SELECT IF(requester_id=?,receiver_id,requester_id) FROM connections
    WHERE status='accepted' AND ? IN(requester_id,receiver_id)
  ), activity AS (
    SELECT p.id AS post_id,p.created_at AS activity_at FROM posts p WHERE ${author ? 'p.user_id=?' : 'p.user_id IN(SELECT member FROM network)'}
    UNION ALL SELECT r.post_id,r.created_at FROM reposts r WHERE ${author ? 'r.user_id=?' : 'r.user_id IN(SELECT member FROM network)'}
  ), latest AS (SELECT post_id,MAX(activity_at) AS activity_at FROM activity GROUP BY post_id)
  SELECT p.id,p.user_id,p.content,p.image_url,p.visibility,p.created_at,p.like_count,p.comment_count,
    (SELECT COUNT(*) FROM reposts r WHERE r.post_id=p.id) AS repost_count,
    UNIX_TIMESTAMP(l.activity_at) AS stamp,d.name AS authorName,d.headline AS authorHeadline,d.profile_photo_url AS authorPhoto,
    EXISTS(SELECT 1 FROM post_likes a WHERE a.post_id=p.id AND a.user_id=?) AS isLiked,
    EXISTS(SELECT 1 FROM reposts a WHERE a.post_id=p.id AND a.user_id=?) AS isReposted
    FROM latest l JOIN posts p ON p.id=l.post_id JOIN user_details d ON d.user_id=p.user_id
    WHERE ${audience} AND (UNIX_TIMESTAMP(l.activity_at),p.id)<(?,?)
    ORDER BY l.activity_at DESC,p.id DESC LIMIT 21`,
    [me, me, me, ...(author ? [author, author] : []), me, me, me, me, me, timestamp, lastId]
  )
  const more = rows.length > 20
  if (more) rows.pop()
  const posts = await Promise.all(
    rows.map(async (p) => ({
      ...p,
      image_url: await imageUrl(p.image_url),
      authorPhoto: await imageUrl(p.authorPhoto),
      isOwner: p.user_id === me
    }))
  )
  const tail = rows.at(-1)
  res.set('Cache-Control', 'no-store').json({ posts, nextCursor: more ? tail.stamp + '.' + tail.id : null })
}
router.get('/feed', list)
router.get('/user/:userId', list)
router.put('/:postId', async (req, res) => {
  const [content, visibility] = fields(req.body)
  const [r] = await db.execute('UPDATE posts SET content=?,visibility=? WHERE id=? AND user_id=?', [
    content,
    visibility,
    id(req.params.postId),
    req.user.id
  ])
  res.sendStatus(r.affectedRows ? 204 : 404)
})
router.delete('/:postId', async (req, res) => {
  await transaction(async (conn) => {
    const post = await allowed(conn, req.user.id, id(req.params.postId), true)
    check(post.user_id === req.user.id, 'Post not found.', 404)
    await conn.execute('DELETE FROM posts WHERE id=?', [post.id])
    if (post.image_url)
      await conn.execute('INSERT IGNORE INTO image_deletions(object_key) VALUES (?)', [post.image_url])
  })
  res.sendStatus(204)
})
for (const [path, table] of [
  ['like', 'post_likes'],
  ['repost', 'reposts']
]) {
  router.post('/:postId/' + path, async (req, res) => {
    await transaction(async (conn) => {
      const post = await allowed(conn, req.user.id, id(req.params.postId), true)
      const [exists] = await conn.execute('SELECT 1 FROM ' + table + ' WHERE post_id=? AND user_id=?', [
        post.id,
        req.user.id
      ])
      if (exists.length) return
      await conn.execute('INSERT INTO ' + table + '(post_id,user_id) VALUES (?,?)', [post.id, req.user.id])
      if (path === 'like')
        await notify(
          conn,
          post.user_id,
          req.user.id,
          'like',
          'New like',
          'A member liked your post.',
          post.id
        )
    })
    res.sendStatus(204)
  })
  router.delete('/:postId/' + path, async (req, res) => {
    await db.execute('DELETE FROM ' + table + ' WHERE post_id=? AND user_id=?', [
      id(req.params.postId),
      req.user.id
    ])
    res.sendStatus(204)
  })
}
router.get('/:postId/comments', async (req, res) => {
  const postId = id(req.params.postId)
  await allowed(db, req.user.id, postId)
  const [comments] = await db.execute(
    `SELECT c.id,c.content,c.user_id,c.parent_comment_id,c.created_at,d.name AS authorName
    FROM post_comments c JOIN user_details d ON d.user_id=c.user_id JOIN posts p ON p.id=c.post_id WHERE p.id=? AND ${audience} ORDER BY c.id`,
    [postId, req.user.id, req.user.id, req.user.id]
  )
  res.json({ comments: comments.map((c) => ({ ...c, isOwner: c.user_id === req.user.id })) })
})
router.post('/:postId/comments', async (req, res) => {
  const content = string(req.body.content, 3000)
  const parent = req.body.parent_comment_id == null ? null : id(req.body.parent_comment_id)
  const comment = await transaction(async (conn) => {
    const post = await allowed(conn, req.user.id, id(req.params.postId), true)
    if (parent) {
      const [rows] = await conn.execute(
        'SELECT id FROM post_comments WHERE id=? AND post_id=? AND parent_comment_id IS NULL',
        [parent, post.id]
      )
      check(rows.length, 'Choose a top-level comment on this post.')
    }
    const [r] = await conn.execute(
      'INSERT INTO post_comments(post_id,user_id,parent_comment_id,content) VALUES (?,?,?,?)',
      [post.id, req.user.id, parent, content]
    )
    await notify(
      conn,
      post.user_id,
      req.user.id,
      'comment',
      'New comment',
      'A member commented on your post.',
      post.id
    )
    return r.insertId
  })
  res.status(201).json({ id: comment })
})
router.delete('/:postId/comments/:commentId', async (req, res) => {
  await transaction(async (conn) => {
    const post = await allowed(conn, req.user.id, id(req.params.postId), true)
    const commentId = id(req.params.commentId)
    const [rows] = await conn.execute('SELECT id FROM post_comments WHERE id=? AND post_id=? AND user_id=?', [
      commentId,
      post.id,
      req.user.id
    ])
    check(rows.length, 'Comment not found.', 404)
    // Explicitly delete replies so their counter triggers run before the parent is removed.
    await conn.execute('DELETE FROM post_comments WHERE parent_comment_id=?', [commentId])
    await conn.execute('DELETE FROM post_comments WHERE id=?', [commentId])
  })
  res.sendStatus(204)
})
export default router
