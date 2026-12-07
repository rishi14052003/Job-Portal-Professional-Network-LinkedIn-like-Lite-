import db from '../config/db.js'
import { logger } from '../config/logger.js'

export async function purgeReadNotifications() {
  try {
    const [result] = await db.execute(
      'DELETE FROM notifications WHERE is_read=1 AND created_at<CURRENT_TIMESTAMP-INTERVAL 90 DAY'
    )
    logger.info({ removed: result.affectedRows }, 'Notification cleanup finished')
  } catch (error) {
    logger.error({ code: error.code }, 'Notification cleanup failed')
  }
}
