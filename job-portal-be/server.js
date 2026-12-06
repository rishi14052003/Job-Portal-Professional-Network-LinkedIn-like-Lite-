import express from 'express'
import db from './config/db.js'
import { logger, logRequest } from './config/logger.js'
import { purgeImages } from './config/storage.js'
import { InputError } from './config/network.js'
import helmet from 'helmet'
import cors from 'cors'
import dotenv from 'dotenv'
import userRoutes from './routes/userRoutes.js'
import connections from './routes/connectionRoutes.js'
import posts from './routes/postRoutes.js'
import search from './routes/searchRoutes.js'
import { alerts,messages } from './routes/socialRoutes.js'
import jobRoutes from './routes/jobRoutes.js'

dotenv.config()
const app = express()
app.use(logRequest)
app.use(helmet())
if (process.env.TRUSTED_PROXY_CIDRS) app.set('trust proxy', process.env.TRUSTED_PROXY_CIDRS)
const developmentOrigin = process.env.NODE_ENV === 'production' ? undefined : 'http://localhost:3000'
const frontendUrl = process.env.FRONTEND_URL || developmentOrigin
app.use(cors({
  origin: frontendUrl ? [new URL(frontendUrl).origin] : false,
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}))
app.use(express.json({ limit: '50kb' }))
app.use('/api/users', userRoutes)
app.use('/api/jobs', jobRoutes)
app.use('/api/connections',connections)
app.use('/api/posts',posts)
app.use('/api/search',search)
app.use('/api/notifications',alerts)
app.use('/api/messages',messages)
const imageCleanup = setInterval(() => purgeImages().catch(error => logger.error({ code: error.code }, 'Image cleanup failed')), 60000)
imageCleanup.unref()
const retention = setInterval(() => {
  db.execute('DELETE FROM notifications WHERE is_read=1 AND created_at<CURRENT_TIMESTAMP-INTERVAL 90 DAY LIMIT 5000')
    .catch(error => logger.error({code:error.code}, 'Notification cleanup failed'))
}, 60 * 60 * 1000)
retention.unref()
app.get('/health', async (req, res) => {
  res.set('Cache-Control', 'no-store')
  try {
    await db.query({ sql: 'SELECT 1', timeout: 2000 })
    res.json({ status: 'ok', db: 'ok', uptime: process.uptime() })
  } catch {
    res.status(503).json({ status: 'error', db: 'unreachable' })
  }
})
app.get('/', (req, res) => res.send('<h3>Workaholic Backend API is running</h3>'))
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err)
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, message: 'JSON request bodies must be 50 KB or smaller.' })
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Invalid JSON request body.' })
  }
  if (err instanceof InputError) return res.status(err.status).json({ success: false, message: err.message })
  req.log.error({ errorType: err.name, code: err.code, route: req.route?.path }, 'Request failed')
  if (['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND'].includes(err.code)) {
    return res.status(503).json({ success: false, message: 'The database is unavailable. Please try again later.' })
  }
  res.status(500).json({ success: false, message: 'Internal Server Error' })
})
const PORT = process.env.PORT || 5000
app.listen(PORT, () => logger.info({ port: PORT }, 'API listening'))
