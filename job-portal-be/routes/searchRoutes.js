import { Router } from 'express'
import db from '../config/db.js'
import { check } from '../config/network.js'
import { imageUrl } from '../config/storage.js'
import { protect } from '../middleware/authMiddleware.js'

const router = Router()
router.use(protect)
function query(req, preview = false) {
  const q = req.query.q
  check(typeof q === 'string' && q.trim().length >= 2 && q.length <= 160, 'Enter 2 to 160 characters.')
  const term = q
    .trim()
    .replace(/[%_\\]/g, '')
    .trim()
  check(term.length >= 2, 'Enter at least two searchable characters.')
  const page = Number(req.query.page ?? 1),
    limit = preview ? 5 : Number(req.query.limit ?? 20)
  check(
    Number.isSafeInteger(page) &&
      page > 0 &&
      page <= 100000 &&
      Number.isInteger(limit) &&
      limit > 0 &&
      limit <= 50,
    'Invalid page.'
  )
  return {
    term,
    pattern: '%' + term + '%',
    limit: String(limit),
    offset: String(preview ? 0 : (page - 1) * limit)
  }
}
async function people(req, options) {
  const { pattern, limit, offset } = options,
    me = req.user.id
  const [users] = await db.execute(
    `SELECT d.user_id AS userId,d.name,d.headline,d.location,d.profile_photo_url AS photo,d.open_to_work AS openToWork,
    IF(c.status='accepted','connected',IF(c.status='pending','pending','none')) AS connectionStatus,
    (SELECT COUNT(*) FROM connections n WHERE n.status='accepted' AND d.user_id IN(n.receiver_id,n.requester_id)) AS connectionCount
    FROM user_details d LEFT JOIN freelancer_details f ON f.user_id=d.user_id
    LEFT JOIN connections c ON c.pair_low=LEAST(?,d.user_id) AND c.pair_high=GREATEST(?,d.user_id)
    WHERE d.role IN ('company','freelancer') AND d.user_id<>? AND (d.name LIKE ? OR d.headline LIKE ? OR d.location LIKE ? OR d.company_name LIKE ?
    OR JSON_SEARCH(f.skills_json,'one',?,NULL,'$[*].skills') IS NOT NULL)
    ORDER BY connectionCount DESC,d.user_id LIMIT ? OFFSET ?`,
    [me, me, me, pattern, pattern, pattern, pattern, pattern, limit, offset]
  )
  return Promise.all(users.map(async ({ photo, ...u }) => ({ ...u, profilePhotoUrl: await imageUrl(photo) })))
}
async function postings(req, { term, pattern, limit, offset }) {
  const conditions = [
    "j.status='active'",
    '(MATCH(j.title,j.description) AGAINST (?) OR j.title LIKE ? OR j.description LIKE ?)'
  ]
  const params = [term, term, pattern, pattern]
  for (const [field, values] of [
    ['job_type', ['full-time', 'part-time', 'contract', 'freelance', 'internship']],
    ['experience_level', ['entry', 'mid', 'senior', 'executive']]
  ]) {
    if (req.query[field] !== undefined) {
      check(values.includes(req.query[field]), 'Invalid job filter.')
      conditions.push('j.' + field + '=?')
      params.push(req.query[field])
    }
  }
  if (req.query.remote !== undefined) {
    check(['0', '1'].includes(req.query.remote), 'Invalid remote filter.')
    conditions.push('j.remote_work=?')
    params.push(Number(req.query.remote))
  }
  if (req.query.location) {
    check(typeof req.query.location === 'string' && req.query.location.length <= 255, 'Invalid location.')
    conditions.push('j.location LIKE ?')
    params.push('%' + req.query.location.replace(/[%_\\]/g, '') + '%')
  }
  const [jobs] = await db.execute(
    `SELECT j.id,j.title,j.description,j.location,j.job_type,j.experience_level,j.remote_work,j.salary_range,
    j.created_at,j.company_id,d.company_name AS companyName,MATCH(j.title,j.description) AGAINST (?) AS relevance
    FROM jobs j LEFT JOIN user_details d ON d.user_id=j.company_id WHERE ${conditions.join(' AND ')}
    ORDER BY relevance DESC,j.created_at DESC,j.id DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset]
  )
  return jobs
}
router.get('/users', async (req, res) => res.json({ users: await people(req, query(req)) }))
router.get('/jobs', async (req, res) => res.json({ jobs: await postings(req, query(req)) }))
router.get('/', async (req, res) => {
  const options = query(req, true)
  const [users, jobs] = await Promise.all([people(req, options), postings(req, options)])
  res.json({ users, jobs })
})
export default router
