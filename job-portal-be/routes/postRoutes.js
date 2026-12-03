import { Router } from 'express'
import { protect } from '../middleware/authMiddleware.js'
import { uploadTicket } from '../config/storage.js'
import {
  createPost,
  listPosts,
  updatePost,
  deletePost,
  reaction,
  getComments,
  addComment,
  deleteComment
} from '../controllers/postController.js'

const router = Router()
router.use(protect)
router.post('/image/upload-url', uploadTicket)
router.post('/', createPost)
router.get('/feed', listPosts)
router.get('/user/:userId', listPosts)
router.put('/:postId', updatePost)
router.delete('/:postId', deletePost)
router.post('/:postId/like', reaction('like'))
router.delete('/:postId/like', reaction('like', true))
router.post('/:postId/repost', reaction('repost'))
router.delete('/:postId/repost', reaction('repost', true))
router.get('/:postId/comments', getComments)
router.post('/:postId/comments', addComment)
router.delete('/:postId/comments/:commentId', deleteComment)
export default router
