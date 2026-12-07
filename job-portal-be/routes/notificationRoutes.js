import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import {
  getNotifications,
  getUnreadCount,
  markAllAsRead,
  markAsRead,
  deleteNotification
} from '../controllers/notificationController.js'

const router = Router()
router.use(protect)
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get('/', getNotifications)
router.get('/unread-count', getUnreadCount)
router.put('/read-all', markAllAsRead)
router.put('/:id/read', markAsRead)
router.delete('/:id', deleteNotification)
export default router
