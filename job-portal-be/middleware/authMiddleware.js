import jwt from 'jsonwebtoken'
import 'dotenv/config'
import db from '../config/db.js'

if (!process.env.JWT_SECRET) throw new Error('Set JWT_SECRET before starting the API')

export const signToken = (id, version = 0) => jwt.sign({ id, version: Number(version) }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '15m' })

export async function protect(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1]
  let version
  let id
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    id = claims.id
    version = claims.version ?? 0
    if (!Number.isSafeInteger(id) || id < 1) throw new Error('Invalid account')
  } catch (error) {
    if (error.name === 'TokenExpiredError') return res.status(401).json({ code: 'ACCESS_EXPIRED', message: 'Access token expired.' })
    return res.status(401).json({ message: 'Sign in to continue.' })
  }
  const [accounts] = await db.execute(
    'SELECT l.id, l.user_email, d.role, COALESCE(r.session_version, 0) AS version FROM user_login l LEFT JOIN password_recovery r ON r.user_id = l.id LEFT JOIN user_details d ON d.user_id = l.id WHERE l.id = ?', [id]
  )
  if (!accounts.length) return res.status(401).json({ message: 'Account no longer exists.' })
  if (Number(accounts[0].version) !== Number(version)) return res.status(401).json({ message: 'Sign in again with your updated password.' })
  req.user = accounts[0]
  // Older clients send an email as well as their token. It must identify this account.
  const emails = [req.body?.user_email, req.query.user_email, req.params.user_email, req.params.email]
  if (emails.some(email => email !== undefined && (typeof email !== 'string' || email.toLowerCase() !== req.user.user_email.toLowerCase()))) {
    return res.status(403).json({ message: 'Access to another account is restricted.' })
  }
  next()
}

export const requireRole = role => (req, res, next) => {
  if (req.user.role !== role) return res.status(403).json({ message: 'This action is unavailable for your account type.' })
  next()
}
