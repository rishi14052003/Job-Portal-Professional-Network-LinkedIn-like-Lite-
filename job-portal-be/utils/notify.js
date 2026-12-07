import db from '../config/db.js'
import { logger } from '../config/logger.js'

export async function createNotification(userId, actorId, type, title, message, relatedId = null) {
  if (userId === actorId) return
  try {
    if (typeof message === 'function') {
      const [[actor]] = await db.execute(
        "SELECT COALESCE(NULLIF(d.name,''), u.user_email) AS name FROM user_login u LEFT JOIN user_details d ON d.user_id=u.id WHERE u.id=?",
        [actorId]
      )
      message = message(actor?.name || 'Someone')
    }
    await db.execute(
      'INSERT INTO notifications (user_id,notification_type,title,message,related_id) VALUES (?,?,?,?,?)',
      [userId, type, title, message, relatedId]
    )
  } catch (error) {
    logger.warn({ code: error.code, type }, 'Could not record notification')
  }
}
