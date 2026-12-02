import { clearRefreshCookie } from './sessions.js'
import bcrypt from 'bcryptjs'
import db from '../config/db.js'

export async function deleteAccount(req, res) {
  const password = req.body?.password
  if (typeof password !== 'string' || !password) return res.status(400).json({ message: 'Enter your current password.' })
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [users] = await connection.execute('SELECT password FROM user_login WHERE id = ? FOR UPDATE', [req.user.id])
    if (!users.length || !await bcrypt.compare(password.trim(), users[0].password)) {
      await connection.rollback()
      return res.status(403).json({ message: 'Incorrect password.' })
    }
    await connection.execute('INSERT IGNORE INTO image_deletions(object_key) SELECT profile_photo_url FROM user_details WHERE user_id=? AND profile_photo_url IS NOT NULL',[req.user.id])
    await connection.execute('INSERT IGNORE INTO image_deletions(object_key) SELECT image_url FROM posts WHERE user_id=? AND image_url IS NOT NULL',[req.user.id])
    // MySQL skips child-table triggers during cascading deletes. Update social counters first.
    await connection.execute('DELETE FROM reposts WHERE user_id=?', [req.user.id])
    await connection.execute('DELETE FROM post_likes WHERE user_id=?', [req.user.id])
    await connection.execute('DELETE child FROM post_comments child JOIN post_comments parent ON parent.id=child.parent_comment_id WHERE parent.user_id=?', [req.user.id])
    await connection.execute('DELETE FROM post_comments WHERE user_id=?', [req.user.id])
    // Foreign keys remove account data including posted jobs and their applications.
    await connection.execute('DELETE FROM user_login WHERE id = ?', [req.user.id])
    await connection.commit()
    clearRefreshCookie(res)
    return res.sendStatus(204)
  } catch (error) {
    await connection.rollback()
    throw error
  } finally { connection.release() }
}
