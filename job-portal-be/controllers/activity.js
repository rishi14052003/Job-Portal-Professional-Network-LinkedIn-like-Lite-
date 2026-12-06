import { openThread,writeMessage } from './conversations.js'
import { transaction,check,id } from '../config/network.js'
import db from '../config/db.js'

// Each page can use the last row's id as the exclusive cursor for the next page.
function cursor(req) {
  const id = Number(req.query.before ?? 2147483648)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

export async function savedJobs(req, res) {
  const before = cursor(req)
  if (!before) return res.status(400).json({ message: 'Invalid page cursor.' })
  const [jobs] = await db.execute(
    `SELECT s.id, j.id AS job_id, j.title, j.location, j.job_type, s.saved_at
     FROM saved_jobs s JOIN jobs j ON j.id = s.job_id
     WHERE s.user_email = ? AND s.id < ? ORDER BY s.id DESC LIMIT 50`, [req.user.user_email, before])
  res.json({ jobs })
}

export async function saveJob(req, res) {
  const [result] = await db.execute(
    `INSERT INTO saved_jobs (user_email, job_id) SELECT ?, id FROM jobs WHERE id = ?
     ON DUPLICATE KEY UPDATE job_id = VALUES(job_id)`, [req.user.user_email, req.params.jobId])
  if (!result.affectedRows) {
    const [jobs] = await db.execute('SELECT id FROM jobs WHERE id = ?', [req.params.jobId])
    if (!jobs.length) return res.sendStatus(404)
  }
  res.sendStatus(204)
}

export async function unsaveJob(req, res) {
  await db.execute('DELETE FROM saved_jobs WHERE user_email = ? AND job_id = ?', [req.user.user_email, req.params.jobId])
  res.sendStatus(204)
}

export async function notifications(req, res) {
  const before = cursor(req)
  if (!before) return res.status(400).json({ message: 'Invalid page cursor.' })
  const [items] = await db.execute(
    'SELECT id, title, message, related_id, is_read, created_at FROM notifications WHERE user_id = ? AND id < ? ORDER BY id DESC LIMIT 20',
    [req.user.id, before])
  res.json({ notifications: items })
}

export async function readNotification(req, res) {
  const [result] = await db.execute('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?', [req.params.id, req.user.id])
  res.sendStatus(result.affectedRows ? 204 : 404)
}

export async function messages(req, res) {
  const before = cursor(req)
  if (!before) return res.status(400).json({ message: 'Invalid page cursor.' })
  const [items] = await db.execute(
    `SELECT m.id, m.job_id, m.sender_email, m.receiver_email, m.message, m.sent_at, a.id AS applicationId
     FROM messages m LEFT JOIN jobs j ON j.id = m.job_id LEFT JOIN user_login owner ON owner.id = j.company_id
     LEFT JOIN job_applications a ON a.job_id = m.job_id AND a.user_email =
       CASE WHEN owner.user_email = m.sender_email THEN m.receiver_email ELSE m.sender_email END
     WHERE (m.sender_email = ? OR m.receiver_email = ?) AND m.id < ? ORDER BY m.id DESC LIMIT 50`,
    [req.user.user_email, req.user.user_email, before])
  res.json({ messages: items })
}

export async function sendMessage(req,res) {
  const result=await transaction(async conn=>{
    const [rows]=await conn.execute(`SELECT a.job_id,IF(j.company_id=?,applicant.id,j.company_id) AS other FROM job_applications a
      JOIN jobs j ON j.id=a.job_id JOIN user_login applicant ON applicant.user_email=a.user_email
      WHERE a.id=? AND ? IN (j.company_id,applicant.id)`,[req.user.id,id(req.body.applicationId),req.user.id])
    check(rows.length,'Application not found.',404)
    const thread=await openThread(conn,req.user.id,rows[0].other)
    return writeMessage(conn,thread,req.user.id,req.body.message,rows[0].job_id)
  })
  res.status(201).json({id:result})
}
