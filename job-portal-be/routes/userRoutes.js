import express from 'express'
import { registerUser, loginUser, updateUserDetails, getUserByEmail, deleteUserDetails, getUserProfile } from '../controllers/userController.js'
import { protect } from '../middleware/authMiddleware.js'

import { rateLimit } from 'express-rate-limit'
import { forgotPassword, resetPassword } from '../controllers/passwordRecovery.js'

const router = express.Router()
const recoveryLimit = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Try again in 15 minutes.' },
}
router.post('/forgot-password', rateLimit({ ...recoveryLimit, limit: 10 }), forgotPassword)
router.post('/reset-password', rateLimit({ ...recoveryLimit, limit: 20 }), resetPassword)
router.post('/register', registerUser)
router.post('/login', loginUser)
router.get('/profile', protect, getUserProfile)
router.get('/:email', protect, getUserByEmail)
router.put('/update', protect, updateUserDetails)
router.delete('/details', protect, deleteUserDetails)

export default router
