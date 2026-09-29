import express from 'express'
import { protect, requireRole } from '../middleware/authMiddleware.js'
import {
  createJob, getAllJobs, getCompanyJobs, applyToJob, withdrawApplication,
  getApplicantsByJob, respondToApplication, updateJob, deleteJob, getApplicationsByFreelancer
} from '../controllers/jobController.js'

const router = express.Router()
const company = [protect, requireRole('company')]
const freelancer = [protect, requireRole('freelancer')]

router.get('/', getAllJobs)
router.get('/mine', ...company, getCompanyJobs)
router.post('/create', ...company, createJob)
router.put('/:jobId', ...company, updateJob)
router.post('/apply', ...freelancer, applyToJob)
router.delete('/withdraw', ...freelancer, withdrawApplication)
router.delete('/:jobId', ...company, deleteJob)
router.get('/applications/me', ...freelancer, getApplicationsByFreelancer)
router.get('/freelancer/:user_email/applications', ...freelancer, getApplicationsByFreelancer)
router.get('/:jobId/applications', ...company, getApplicantsByJob)
router.put('/applications/:applicationId/respond', ...company, respondToApplication)

export default router
