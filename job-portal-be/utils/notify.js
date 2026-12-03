import db from '../config/db.js'
import { logger } from '../config/logger.js'

export async function createNotification(userId, type, title, message, relatedId = null, actorId) {
  if (userId === actorId) return
  try {
    await db.execute(
      'INSERT INTO notifications (user_id,notification_type,title,message,related_id) VALUES (?,?,?,?,?)',
      [userId, type, title, message, relatedId]
    )
  } catch (error) {
    logger.warn({ code: error.code, type }, 'Could not record notification')
  }
}
