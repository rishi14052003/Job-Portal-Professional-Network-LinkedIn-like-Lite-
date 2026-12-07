import { createHash, randomBytes } from 'node:crypto'
import { logger } from '../config/logger.js'
import bcrypt from 'bcryptjs'
import nodemailer from 'nodemailer'
import db from '../config/db.js'

const digest = token => createHash('sha256').update(token).digest()
const confirmation = 'If an account uses that email, you will receive a password reset link.'

export async function forgotPassword(req, res) {
  const email = req.body?.user_email
  if (typeof email !== 'string' || email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: 'Enter a valid email address.' })
  }
  const { SMTP_HOST, SMTP_FROM, SMTP_USER, SMTP_PASS, FRONTEND_URL } = process.env
  if (!SMTP_HOST || !SMTP_FROM || !FRONTEND_URL) {
    return res.status(503).json({ message: 'Password recovery is temporarily unavailable.' })
  }
  await db.execute('DELETE FROM password_recovery WHERE session_version = 0 AND (expires_at <= UTC_TIMESTAMP() OR token_hash IS NULL) LIMIT 100')
  await db.execute('UPDATE password_recovery SET token_hash = NULL, expires_at = NULL WHERE session_version > 0 AND expires_at <= UTC_TIMESTAMP() LIMIT 100')
  const url = new URL('/reset-password', FRONTEND_URL)
  const token = randomBytes(32).toString('hex')
  url.hash = 'token=' + token
  const [accounts] = await db.execute('SELECT id, user_email FROM user_login WHERE user_email = ?', [email.trim()])
  if (accounts.length) {
    const { id, user_email } = accounts[0]
    const hash = digest(token)
    await db.execute(
      `INSERT INTO password_recovery (user_id, token_hash, expires_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL 30 MINUTE)
       ON DUPLICATE KEY UPDATE token_hash = VALUES(token_hash), expires_at = VALUES(expires_at)`, [id, hash]
    )
    const port = Number(process.env.SMTP_PORT || 587)
    const transport = nodemailer.createTransport({
      host: SMTP_HOST, port, secure: port === 465,
      requireTLS: port !== 465 && process.env.NODE_ENV === 'production',
      auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASS } : undefined,
    })
    // Keep mail delivery off the response path for both privacy and responsiveness.
    transport.sendMail({
      from: SMTP_FROM, to: { address: user_email, name: '' }, subject: 'Reset your Workaholic password',
      text: `Use this link within 30 minutes to set a new password:\n\n${url.href}\n\nIf you did not request a reset, you can ignore this email.`,
    }).catch(async () => {
      logger.error('Password reset email delivery failed. Check the SMTP configuration.')
      await db.execute('UPDATE password_recovery SET token_hash = NULL, expires_at = NULL WHERE user_id = ? AND token_hash = ?', [id, hash])
    }).catch(() => logger.error('Could not clear the undelivered reset token.'))
  }
  res.json({ message: confirmation })
}

export async function resetPassword(req, res) {
  const { token, password } = req.body || {}
  const expired = () => res.status(410).json({ message: 'This link has expired or has already been used.' })
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return expired()
  if (typeof password !== 'string' || password !== password.trim() || !/^(?=.*[A-Z]).{8,}$/.test(password) || Buffer.byteLength(password) > 72) {
    return res.status(400).json({ message: 'Use 8 or more characters, an uppercase letter, no outer spaces and at most 72 bytes.' })
  }
  const hash = digest(token)
  const credential = await bcrypt.hash(password, 10)
  // One InnoDB statement commits the password, token consumption and session revocation together.
  const [result] = await db.execute(
    `UPDATE user_login u JOIN password_recovery r ON r.user_id = u.id
     SET u.password = ?, r.token_hash = NULL, r.expires_at = NULL, r.session_version = r.session_version + 1
     WHERE r.token_hash = ? AND r.expires_at > UTC_TIMESTAMP()`, [credential, hash]
  )
  if (!result.affectedRows) return expired()
  res.json({ message: 'Your password has been updated.' })
}
