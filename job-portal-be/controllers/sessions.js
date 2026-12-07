import { createHash, randomBytes } from 'node:crypto'
import jwt from 'jsonwebtoken'
import db from '../config/db.js'
import { signToken } from '../middleware/authMiddleware.js'

const cookieName = 'workaholic_refresh'
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  path: '/api/users'
}
const hash = value => createHash('sha256').update(value).digest()

export async function createRefreshToken(connection, id, version) {
  const value = randomBytes(32).toString('hex')
  await connection.execute('DELETE FROM refresh_tokens WHERE expires_at <= UTC_TIMESTAMP() LIMIT 100')
  await connection.execute(
    'INSERT INTO refresh_tokens (token_hash, user_id, session_version, expires_at) VALUES (?, ?, ?, UTC_TIMESTAMP() + INTERVAL 7 DAY)',
    [hash(value), id, version]
  )
  return value
}

export function setRefreshCookie(res, value) {
  res.set('Cache-Control', 'no-store').cookie(cookieName, value, { ...cookieOptions, maxAge: 7 * 86400000 })
}

function cookieHash(req) {
  const match = req.headers.cookie?.match(/(?:^|;\s*)workaholic_refresh=([a-f0-9]{64})(?:;|$)/)
  return match && hash(match[1])
}

// Cookie mutations require a header that cross-origin HTML forms cannot send.
export function requireSessionHeader(req, res, next) {
  if (req.get('X-Requested-With') !== 'Workaholic') return res.sendStatus(403)
  res.set('Cache-Control', 'no-store')
  next()
}

export async function refreshSession(req, res) {
  const previous = cookieHash(req)
  const invalid = () => res.status(401).json({ message: 'Sign in to renew your session.' })
  if (!previous) return invalid()
  let claims
  try {
    claims = jwt.verify(req.get('Authorization')?.replace(/^Bearer /i, ''), process.env.JWT_SECRET, { algorithms: ['HS256'], ignoreExpiration: true })
  } catch { return invalid() }
  const value = randomBytes(32).toString('hex')
  const version = claims.version ?? 0
  const [result] = await db.execute(
    `UPDATE refresh_tokens t LEFT JOIN password_recovery r ON r.user_id = t.user_id
     SET t.token_hash = ? WHERE t.token_hash = ? AND t.user_id = ? AND t.expires_at > UTC_TIMESTAMP()
     AND t.session_version = ? AND t.session_version = COALESCE(r.session_version, 0)`,
    [hash(value), previous, claims.id, version]
  )
  if (!result.affectedRows) return invalid()
  setRefreshCookie(res, value)
  return res.json({ token: signToken(claims.id, version) })
}

export function clearRefreshCookie(res) {
  res.clearCookie(cookieName, cookieOptions)
}

export async function endSession(req, res) {
  const digest = cookieHash(req)
  if (digest) await db.execute('DELETE FROM refresh_tokens WHERE token_hash = ?', [digest])
  clearRefreshCookie(res)
  res.sendStatus(204)
}
