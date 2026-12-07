import 'dotenv/config'
import pino from 'pino'
import { randomUUID } from 'node:crypto'

export const logger = pino({ level: process.env.LOG_LEVEL || 'info' })

export function logRequest(req, res, next) {
  const start = performance.now()
  req.log = logger.child({ requestId: randomUUID(), method: req.method })
  res.once('finish', () => {
    req.log.info({ route: req.route?.path || '(unmatched)', status: res.statusCode, durationMs: Math.round(performance.now() - start) }, 'Request completed')
  })
  next()
}
