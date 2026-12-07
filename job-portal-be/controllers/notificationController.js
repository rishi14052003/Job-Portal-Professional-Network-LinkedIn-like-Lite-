import db from '../config/db.js'
import { check, id, transaction } from '../config/network.js'

function positiveInteger(value) {
  check(typeof value === 'string' && /^\d+$/.test(value), 'Invalid pagination value.')
  return id(value)
}

export async function getNotifications(req, res, next) {
  try {
    const me = req.user.id
    const page = req.query.page === undefined ? 1 : positiveInteger(req.query.page)
    const limit = req.query.limit === undefined ? 20 : Math.min(positiveInteger(req.query.limit), 20)
    const before = req.query.before === undefined ? null : positiveInteger(req.query.before)
    check(!before || page === 1, 'Choose a page or a cursor.')
    const result = await transaction(async (conn) => {
      const [[counts]] = await conn.execute(
        'SELECT COUNT(*) AS total, COUNT(CASE WHEN is_read=0 THEN 1 END) AS unread FROM notifications WHERE user_id=?',
        [me]
      )
      const fields =
        'SELECT id, notification_type AS type, title, message, related_id, is_read, created_at FROM notifications WHERE user_id=?'
      // Older clients page by ID. Numbered pages use creation time and ID to break ties.
      const [rows] = before
        ? await conn.execute(fields + ' AND id<? ORDER BY id DESC LIMIT ?', [me, before, String(limit)])
        : await conn.execute(fields + ' ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?', [
            me,
            String(limit),
            String((page - 1) * limit)
          ])
      return {
        success: true,
        notifications: rows.map((row) => ({
          ...row,
          relatedId: row.related_id,
          isRead: Boolean(row.is_read),
          createdAt: row.created_at
        })),
        totalUnread: counts.unread,
        currentPage: page,
        totalPages: Math.ceil(counts.total / limit)
      }
    })
    res.json(result)
  } catch (error) {
    next(error)
  }
}

export async function getUnreadCount(req, res, next) {
  try {
    const [[{ count }]] = await db.execute(
      'SELECT COUNT(*) AS count FROM notifications WHERE user_id=? AND is_read=0',
      [req.user.id]
    )
    res.json({ success: true, count, unread: count })
  } catch (error) {
    next(error)
  }
}

export async function markAsRead(req, res, next) {
  try {
    const [result] = await db.execute('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [
      id(req.params.id),
      req.user.id
    ])
    check(result.affectedRows, 'Notification not found', 404)
    res.json({ success: true, message: 'Notification marked as read' })
  } catch (error) {
    next(error)
  }
}

export async function markAllAsRead(req, res, next) {
  try {
    const [result] = await db.execute('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0', [
      req.user.id
    ])
    res.json({ success: true, message: 'All notifications marked as read', updated: result.affectedRows })
  } catch (error) {
    next(error)
  }
}

export async function deleteNotification(req, res, next) {
  try {
    const [result] = await db.execute('DELETE FROM notifications WHERE id=? AND user_id=?', [
      id(req.params.id),
      req.user.id
    ])
    check(result.affectedRows, 'Notification not found', 404)
    res.json({ success: true, message: 'Notification deleted' })
  } catch (error) {
    next(error)
  }
}
