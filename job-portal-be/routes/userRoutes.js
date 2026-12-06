import express from 'express'
import { registerUser, loginUser, updateUserDetails, getUserByEmail, deleteUserDetails, getUserProfile } from '../controllers/userController.js'
import { protect } from '../middleware/authMiddleware.js'

import { rateLimit } from 'express-rate-limit'
import { forgotPassword, resetPassword } from '../controllers/passwordRecovery.js'

import { messages, sendMessage, notifications, readNotification } from '../controllers/activity.js'
import profileRoutes from './profileRoutes.js'
import { listConnections } from './connectionRoutes.js'
import { id } from '../config/network.js'
import { deleteAccount } from '../controllers/account.js'
import { endSession, refreshSession, requireSessionHeader } from '../controllers/sessions.js'

const router = express.Router()
const authLimit = limit => rateLimit({
  limit,
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
})
router.post('/forgot-password', authLimit(10), forgotPassword)
router.post('/reset-password', authLimit(20), resetPassword)
router.post('/register', authLimit(10), registerUser)
router.post('/login', authLimit(10), loginUser)
router.post('/refresh', requireSessionHeader, refreshSession)
router.post('/logout', requireSessionHeader, endSession)
router.get('/notifications', protect, notifications)
router.put('/notifications/:id/read', protect, readNotification)
router.get('/messages', protect, messages)
router.post('/messages', protect, authLimit(60), sendMessage)
router.get('/profile', protect, getUserProfile)
router.use(profileRoutes)
router.get('/:userId/connections', protect, async (req,res) => res.json({ connections: await listConnections(id(req.params.userId),'accepted') }))
router.get('/:email', protect, getUserByEmail)
router.put('/update', protect, updateUserDetails)
router.delete('/account', protect, authLimit(10), deleteAccount)
router.delete('/details', protect, deleteUserDetails)

export default router
