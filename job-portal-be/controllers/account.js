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
