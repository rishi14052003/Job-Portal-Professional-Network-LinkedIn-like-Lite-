import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import dotenv from 'dotenv'
import userRoutes from './routes/userRoutes.js'
import jobRoutes from './routes/jobRoutes.js'

dotenv.config()
const app = express()
app.use(helmet())
if (process.env.TRUSTED_PROXY_CIDRS) app.set('trust proxy', process.env.TRUSTED_PROXY_CIDRS)
const developmentOrigin = process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000'
const frontendUrl = process.env.FRONTEND_URL || developmentOrigin
app.use(cors({
  origin: frontendUrl ? [new URL(frontendUrl).origin] : false,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}))
app.use(express.json({ limit: '50kb' }))
app.use('/api/users', userRoutes)
app.use('/api/jobs', jobRoutes)
app.get('/', (req, res) => res.send('<h3>Workaholic Backend API is running</h3>'))
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'JSON request bodies must be 50 KB or smaller.' })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON request body.' })
  }
  console.error(err)
  if (['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND'].includes(err.code)) {
    return res.status(503).json({ success: false, message: 'The database is unavailable. Please try again later.' })
  }
  res.status(500).json({ success: false, message: 'Internal Server Error' })
})
const PORT = process.env.PORT || 5000
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`))
