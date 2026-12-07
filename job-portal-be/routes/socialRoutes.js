import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { protect } from '../middleware/authMiddleware.js'
import {
  createConversation,
  list,
  markRead,
  send,
  threadMessages,
  unread
} from '../controllers/conversations.js'

export const messages = Router()
messages.use(protect)
messages.get('/unread-count', unread)
messages.get('/conversations', list)
messages.post('/conversations', createConversation)
messages.get('/conversations/:id', threadMessages)
messages.post('/conversations/:id', rateLimit({ windowMs: 60000, limit: 60 }), send)
messages.put('/conversations/:id/read', markRead)
