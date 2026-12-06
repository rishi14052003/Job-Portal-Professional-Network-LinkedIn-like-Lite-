import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import db from '../config/db.js'
import { protect } from '../middleware/authMiddleware.js'
import {
  createConversation,
  list,
  markRead,
  send,
  threadMessages,
  unread
} from '../controllers/conversations.js'
import { notifications, readNotification } from '../controllers/activity.js'

export const messages = Router()
messages.use(protect)
messages.get('/unread-count', unread)
messages.get('/conversations', list)
messages.post('/conversations', createConversation)
messages.get('/conversations/:id', threadMessages)
messages.post('/conversations/:id', rateLimit({ windowMs: 60000, limit: 60 }), send)
messages.put('/conversations/:id/read', markRead)

export const alerts = Router()
alerts.use(protect)
alerts.get('/', notifications)
alerts.get('/unread-count', async (req, res) => {
  const [[r]] = await db.execute(
    'SELECT COUNT(*) AS unread FROM notifications WHERE user_id=? AND is_read=0',
    [req.user.id]
  )
  res.json(r)
})
alerts.put('/read-all', async (req, res) => {
  await db.execute('UPDATE notifications SET is_read=1 WHERE user_id=? AND is_read=0', [req.user.id])
  res.sendStatus(204)
})
alerts.put('/:id/read', readNotification)
