import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import { searchUsers, searchJobs, globalSearch, getSuggestions } from '../controllers/searchController.js'

const router = Router()
router.use(protect)
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
router.get('/suggestions', getSuggestions)
router.get('/users', searchUsers)
router.get('/jobs', searchJobs)
router.get('/', globalSearch)
export default router
