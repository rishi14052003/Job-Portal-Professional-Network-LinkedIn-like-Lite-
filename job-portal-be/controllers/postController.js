import db from '../config/db.js'
import { check, id, string, transaction } from '../config/network.js'
import { deleteImage, finishUpload, imageUrl } from '../config/storage.js'
import { createNotification } from '../utils/notify.js'

const visible = `(p.user_id=? OR p.visibility='public' OR EXISTS (
  SELECT 1 FROM connections c WHERE c.status='accepted' AND
  c.pair_low=LEAST(?,p.user_id) AND c.pair_high=GREATEST(?,p.user_id)))`
const selectPost = `SELECT p.id,p.user_id,p.content,p.image_url,p.visibility,p.created_at,p.updated_at,
  p.like_count,p.comment_count,p.repost_count,d.name AS authorName,d.headline AS authorHeadline,
  d.profile_photo_url AS authorPhoto, EXISTS(SELECT 1 FROM post_likes WHERE post_id=p.id AND user_id=?) AS isLiked,
  EXISTS(SELECT 1 FROM reposts WHERE post_id=p.id AND user_id=?) AS isReposted
  FROM posts p JOIN user_details d ON d.user_id=p.user_id`

function pageSize(value, fallback) {
  if (value === undefined) return fallback
  return Math.min(id(value), 50)
}
async function present(row, me) {
  const [photo, image] = await Promise.all([imageUrl(row.authorPhoto), imageUrl(row.image_url)])
  return {
    ...row,
    authorPhoto: photo,
    image_url: image,
    isLiked: Boolean(row.isLiked),
    isReposted: Boolean(row.isReposted),
    isOwner: row.user_id === me,
    author: { id: row.user_id, name: row.authorName, headline: row.authorHeadline, profilePhotoUrl: photo }
  }
}
async function accessible(conn, me, postId, lock = false) {
  const [rows] = await conn.execute(
    'SELECT p.id,p.user_id,p.image_url FROM posts p WHERE p.id=? AND ' +
      visible +
      (lock ? ' FOR UPDATE' : ''),
    [postId, me, me, me]
  )
  check(rows.length, 'Post not found.', 404)
  return rows[0]
}
async function attachment(userId, body) {
  if (!body.image_url) return body.imageKey ? finishUpload(userId, body.imageKey) : null
  check(!body.imageKey, 'Choose one uploaded image.')
  let url
  try {
    url = new URL(body.image_url)
  } catch {
    check(false, 'Invalid image URL.')
  }
  const match = /\/(staging\/\d+\/[a-f0-9-]{36})$/.exec(url.pathname)
  check(match, 'Choose an uploaded image from this bucket.')
  const reference = await imageUrl(match[1])
  check(
    reference && url.origin === new URL(reference).origin && url.pathname === new URL(reference).pathname,
    'Choose an uploaded image from this bucket.'
  )
  return finishUpload(userId, match[1])
}
export async function createPost(req, res) {
  const body = req.body || {},
    me = req.user.id
  const content = string(body.content, 3000),
    visibility = body.visibility ?? 'connections'
  check(['public', 'connections'].includes(visibility), 'Invalid audience.')
  const key = await attachment(me, body)
  let row
  try {
    row = await transaction(async (conn) => {
      const [result] = await conn.execute(
        'INSERT INTO posts(user_id,content,visibility,image_url) VALUES (?,?,?,?)',
        [me, content, visibility, key]
      )
      const [[post]] = await conn.execute(selectPost + ' WHERE p.id=?', [me, me, result.insertId])
      return present(post, me)
    })
  } catch (error) {
    await deleteImage(key)
    throw error
  }
  res.status(201).json(row)
}
export async function listPosts(req, res) {
  const me = req.user.id,
    limit = pageSize(req.query.limit, 20)
  // Older clients sent a timestamp and ID separated by a dot.
  let cursor = req.query.cursor
  if (typeof cursor === 'string' && /^\d{1,12}\.\d{1,10}$/.test(cursor)) cursor = cursor.split('.')[1]
  const before = cursor === undefined ? 2147483648 : id(cursor)
  const memberPosts = `(p.user_id=? OR EXISTS (SELECT 1 FROM connections c WHERE c.status='accepted'
    AND c.pair_low=LEAST(?,p.user_id) AND c.pair_high=GREATEST(?,p.user_id)))`
  const byAuthor = req.params.userId !== undefined
  const filter = byAuthor ? 'p.user_id=? AND ' + visible : memberPosts
  const params = byAuthor ? [id(req.params.userId), me, me, me] : [me, me, me]
  const [rows] = await db.execute(
    selectPost + ' WHERE ' + filter + ' AND p.id<? ORDER BY p.id DESC LIMIT ?',
    [me, me, ...params, before, String(limit + 1)]
  )
  const more = rows.length > limit
  if (more) rows.pop()
  res
    .set('Cache-Control', 'no-store')
    .json({
      posts: await Promise.all(rows.map((r) => present(r, me))),
      nextCursor: more ? rows.at(-1).id : null
    })
}
export async function updatePost(req, res) {
  const content = string(req.body?.content, 3000)
  const [result] = await db.execute('UPDATE posts SET content=? WHERE id=? AND user_id=?', [
    content,
    id(req.params.postId),
    req.user.id
  ])
  res.sendStatus(result.affectedRows ? 204 : 404)
}
export async function deletePost(req, res) {
  await transaction(async (conn) => {
    const post = await accessible(conn, req.user.id, id(req.params.postId), true)
    check(post.user_id === req.user.id, 'Post not found.', 404)
    if (post.image_url)
      await conn.execute('INSERT IGNORE INTO image_deletions(object_key) VALUES (?)', [post.image_url])
    await conn.execute('DELETE FROM posts WHERE id=?', [post.id])
  })
  res.sendStatus(204)
}

const reactionSql = {
  like: [
    'INSERT INTO post_likes(post_id,user_id) VALUES (?,?)',
    'DELETE FROM post_likes WHERE post_id=? AND user_id=?'
  ],
  repost: [
    'INSERT INTO reposts(post_id,user_id) VALUES (?,?)',
    'DELETE FROM reposts WHERE post_id=? AND user_id=?'
  ]
}
export function reaction(kind, remove = false) {
  return async (req, res) => {
    const me = req.user.id,
      postId = id(req.params.postId)
    if (remove) {
      const [result] = await db.execute(reactionSql[kind][1], [postId, me])
      if (kind === 'like') {
        if (!result.affectedRows) return res.status(404).json({ success: false, message: 'You have not liked this post.' })
        return res.status(200).json({ success: true, message: 'Like removed.' })
      }
    } else {
      const post = await transaction(async (conn) => {
        const target = await accessible(conn, me, postId, true)
        check(target.user_id !== me, "Choose another member's post.")
        try {
          await conn.execute(reactionSql[kind][0], [postId, me])
        } catch (error) {
          if (error.code === 'ER_DUP_ENTRY') check(false, 'Reaction already exists.', 409)
          throw error
        }
        return target
      })
      if (kind === 'like')
        await createNotification(post.user_id, me, 'like', 'New like', name => name + ' liked your post.', post.id)
    }
    res.sendStatus(204)
  }
}
export async function getComments(req, res) {
  const me = req.user.id,
    postId = id(req.params.postId)
  const post = await accessible(db, me, postId)
  const page = req.query.page === undefined ? 1 : id(req.query.page),
    limit = pageSize(req.query.limit, 20)
  const [rows] = await db.execute(
    `WITH roots AS (
    SELECT id FROM post_comments WHERE post_id=? AND parent_comment_id IS NULL ORDER BY id LIMIT ? OFFSET ?
  ) SELECT c.id,c.content,c.user_id,c.parent_comment_id,c.created_at,c.like_count,d.name AS authorName,d.profile_photo_url
    FROM post_comments c JOIN roots r ON r.id=COALESCE(c.parent_comment_id,c.id)
    JOIN posts p ON p.id=c.post_id JOIN user_details d ON d.user_id=c.user_id WHERE ` +
      visible +
      ' ORDER BY r.id,c.id',
    [postId, String(limit + 1), String((page - 1) * limit), me, me, me]
  )
  const roots = rows.filter((c) => c.parent_comment_id === null)
  const extra = roots[limit]?.id
  const comments = new Map()
  for (const row of rows) {
    if (extra && (row.parent_comment_id || row.id) === extra) continue
    const { profile_photo_url, ...c } = row
    c.author = { id: c.user_id, name: c.authorName, profilePhotoUrl: await imageUrl(profile_photo_url) }
    c.isOwner = c.user_id === me
    c.canDelete = c.isOwner || post.user_id === me
    if (c.parent_comment_id) comments.get(c.parent_comment_id).replies.push(c)
    else comments.set(c.id, { ...c, replies: [] })
  }
  res.json({ comments: [...comments.values()], page, hasMore: Boolean(extra) })
}
export async function addComment(req, res) {
  const me = req.user.id,
    content = string(req.body?.content, 500)
  const parent = req.body.parent_comment_id == null ? null : id(req.body.parent_comment_id)
  const result = await transaction(async (conn) => {
    const post = await accessible(conn, me, id(req.params.postId), true)
    if (parent) {
      const [rows] = await conn.execute(
        'SELECT id FROM post_comments WHERE id=? AND post_id=? AND parent_comment_id IS NULL',
        [parent, post.id]
      )
      check(rows.length, 'Choose a top-level comment on this post.')
    }
    const [r] = await conn.execute(
      'INSERT INTO post_comments(post_id,user_id,parent_comment_id,content) VALUES (?,?,?,?)',
      [post.id, me, parent, content]
    )
    return { post, id: r.insertId }
  })
  await createNotification(
    result.post.user_id,
    me,
    'comment',
    'New comment',
    name => name + ' commented on your post.',
    result.id
  )
  res.status(201).json({ id: result.id })
}
export async function deleteComment(req, res) {
  await transaction(async (conn) => {
    const me = req.user.id,
      post = await accessible(conn, me, id(req.params.postId), true),
      commentId = id(req.params.commentId)
    const [rows] = await conn.execute('SELECT user_id FROM post_comments WHERE id=? AND post_id=?', [
      commentId,
      post.id
    ])
    check(rows.length && (rows[0].user_id === me || post.user_id === me), 'Comment not found.', 404)
    await conn.execute('DELETE FROM post_comments WHERE parent_comment_id=?', [commentId])
    await conn.execute('DELETE FROM post_comments WHERE id=?', [commentId])
  })
  res.sendStatus(204)
}
