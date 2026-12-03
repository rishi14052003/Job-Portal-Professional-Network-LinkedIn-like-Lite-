import db from '../config/db.js'
import { check, transaction } from '../config/network.js'
import { imageUrl } from '../config/storage.js'

function sanitizeSearchTerm(value) {
  return value.replace(/[%_\\]/g, '').trim()
}

function searchTerm(value, minimum = 2) {
  const term = typeof value === 'string' ? sanitizeSearchTerm(value) : ''
  check(
    term.length >= minimum,
    minimum === 1
      ? 'Search query must be at least 1 character.'
      : 'Search query must be at least 2 characters.'
  )
  check(value.trim().length <= 100, 'Search query must be at most 100 characters.')
  return term
}

function locationFilter(value) {
  if (value === undefined) return null
  check(typeof value === 'string' && value.trim().length <= 255, 'Invalid location.')
  return sanitizeSearchTerm(value) || null
}

function choice(value, allowed, name) {
  if (value === undefined) return null
  check(allowed.includes(value), 'Invalid ' + name + '.')
  return value
}

function positiveInteger(value, fallback) {
  if (value === undefined) return fallback
  check(
    typeof value === 'string' &&
      /^\d+$/.test(value) &&
      Number.isSafeInteger(Number(value)) &&
      Number(value) > 0,
    'Invalid pagination.'
  )
  return Number(value)
}

function pagination(query) {
  const page = positiveInteger(query.page, 1)
  const limit = Math.min(positiveInteger(query.limit, 10), 20)
  const offset = (page - 1) * limit
  check(Number.isSafeInteger(offset), 'Page is out of range.')
  return { page, limit, offset }
}

const preview = { page: 1, limit: 5, offset: 0 }

async function loadPage(fields, from, order, selectParams, filterParams, { limit, offset }) {
  // SQL fragments are fixed by the callers. Every search value is a bound parameter.
  return transaction(async (conn) => {
    const [[{ total }]] = await conn.execute('SELECT COUNT(*) AS total ' + from, filterParams)
    if (offset >= total) return { results: [], total }
    const [results] = await conn.execute(fields + from + order + ' LIMIT ? OFFSET ?', [
      ...selectParams,
      ...filterParams,
      String(limit),
      String(offset)
    ])
    return { results, total }
  })
}

async function people(me, term, { location = null, role = null }, page) {
  const pattern = '%' + term + '%'
  const from = ` FROM user_details d LEFT JOIN freelancer_details f ON f.user_id=d.user_id
    WHERE d.user_id<>? AND d.role IN ('freelancer','company')
    AND (d.name LIKE ? OR d.headline LIKE ? OR d.location LIKE ? OR d.company_name LIKE ?
      OR (d.role='freelancer' AND JSON_SEARCH(LOWER(CAST(f.skills_json AS CHAR CHARACTER SET utf8mb4)), 'one', LOWER(?)) IS NOT NULL))
    AND (? IS NULL OR d.location LIKE ?) AND (? IS NULL OR d.role=?)`
  const fields = `SELECT d.user_id AS id,d.name,d.headline,d.location,d.profile_photo_url AS photo,d.open_to_work AS openToWork,d.role,
    (SELECT COUNT(*) FROM connections n WHERE n.status='accepted' AND d.user_id IN(n.requester_id,n.receiver_id)) AS connectionCount,
    (SELECT c.status FROM connections c WHERE c.pair_low=LEAST(?,d.user_id) AND c.pair_high=GREATEST(?,d.user_id)) AS connectionStatus`
  const locationPattern = location ? '%' + location + '%' : null
  const { results, total } = await loadPage(
    fields,
    from,
    ' ORDER BY connectionCount DESC,d.name,d.user_id',
    [me, me],
    [me, pattern, pattern, pattern, pattern, term, location, locationPattern, role, role],
    page
  )
  return {
    total,
    results: await Promise.all(
      results.map(async ({ photo, ...row }) => ({
        ...row,
        userId: row.id,
        openToWork: Boolean(row.openToWork),
        profilePhotoUrl: await imageUrl(photo)
      }))
    )
  }
}

async function postings(
  email,
  term,
  { location = null, job_type = null, experience_level = null, remote = null },
  page
) {
  const fullText = term.length >= 3
  const match = 'MATCH(j.title,j.description) AGAINST (? IN NATURAL LANGUAGE MODE)'
  const from =
    ` FROM jobs j LEFT JOIN user_details d ON d.user_id=j.company_id WHERE j.status='active'
    AND (? IS NULL OR j.location LIKE ?) AND (? IS NULL OR j.job_type=?)
    AND (? IS NULL OR j.experience_level=?) AND (? IS NULL OR j.remote_work=?) AND ` +
    (fullText ? match : 'j.title LIKE ?')
  const fields =
    `SELECT j.id,j.title,j.description,j.location,j.job_type,j.salary_range,j.experience_level,
    j.remote_work,j.created_at,j.company_id,COALESCE(j.company_name,d.company_name) AS companyName,d.profile_photo_url AS logo,
    (SELECT COUNT(*) FROM job_applications a WHERE a.job_id=j.id) AS application_count,
    EXISTS(SELECT 1 FROM saved_jobs s WHERE s.job_id=j.id AND s.user_email=?) AS isSaved, ` +
    (fullText ? match : '0') +
    ' AS relevance'
  const { results, total } = await loadPage(
    fields,
    from,
    ' ORDER BY relevance DESC,j.created_at DESC,j.id DESC',
    fullText ? [email, term] : [email],
    [
      location,
      location ? '%' + location + '%' : null,
      job_type,
      job_type,
      experience_level,
      experience_level,
      remote,
      remote,
      fullText ? term : '%' + term + '%'
    ],
    page
  )
  return {
    total,
    results: await Promise.all(
      results.map(async ({ logo, ...row }) => ({
        ...row,
        isSaved: Boolean(row.isSaved),
        companyLogo: await imageUrl(logo)
      }))
    )
  }
}

function pageInfo({ page, limit }, total) {
  return { currentPage: page, totalPages: Math.ceil(total / limit), totalResults: total, total }
}

export async function searchUsers(req, res, next) {
  try {
    const term = searchTerm(req.query.q)
    const page = pagination(req.query)
    const filters = {
      location: locationFilter(req.query.location),
      role: choice(req.query.role, ['freelancer', 'company'], 'role')
    }
    const { results, total } = await people(req.user.id, term, filters, page)
    res.json({ success: true, users: results, ...pageInfo(page, total) })
  } catch (error) {
    next(error)
  }
}

export async function searchJobs(req, res, next) {
  try {
    const q = searchTerm(req.query.q)
    const page = pagination(req.query)
    const remote = choice(req.query.remote, ['0', '1', 'false', 'true'], 'remote filter')
    const filters = {
      q,
      location: locationFilter(req.query.location),
      job_type: choice(
        req.query.job_type,
        ['full-time', 'part-time', 'contract', 'freelance', 'internship'],
        'job type'
      ),
      experience_level: choice(
        req.query.experience_level,
        ['entry', 'mid', 'senior', 'executive'],
        'experience level'
      ),
      remote: remote === null ? null : Number(remote === '1' || remote === 'true')
    }
    const { results, total } = await postings(req.user.user_email, q, filters, page)
    res.json({ success: true, jobs: results, ...pageInfo(page, total), filters })
  } catch (error) {
    next(error)
  }
}

export async function globalSearch(req, res, next) {
  try {
    const q = searchTerm(req.query.q)
    const [users, jobs] = await Promise.all([
      people(req.user.id, q, {}, preview),
      postings(req.user.user_email, q, {}, preview)
    ])
    res.json({ success: true, q, users, jobs })
  } catch (error) {
    next(error)
  }
}

export async function getSuggestions(req, res, next) {
  try {
    const prefix = searchTerm(req.query.q, 1) + '%'
    const type = choice(req.query.type, ['users', 'jobs', 'all'], 'suggestion type') ?? 'all'
    const [[members], [jobs]] = await Promise.all([
      type === 'jobs'
        ? [[]]
        : db.execute(
            `SELECT user_id AS id,name,headline,profile_photo_url AS photo FROM user_details
        WHERE role IN ('freelancer','company') AND user_id<>? AND name LIKE ? ORDER BY name,user_id LIMIT 5`,
            [req.user.id, prefix]
          ),
      type === 'users'
        ? [[]]
        : db.execute(
            `SELECT j.id,j.title,COALESCE(j.company_name,d.company_name) AS companyName
        FROM jobs j LEFT JOIN user_details d ON d.user_id=j.company_id WHERE j.status='active' AND j.title LIKE ? ORDER BY j.title,j.id LIMIT 5`,
            [prefix]
          )
    ])
    const users = await Promise.all(
      members.map(async ({ photo, ...row }) => ({ ...row, profilePhotoUrl: await imageUrl(photo) }))
    )
    res.json({ success: true, suggestions: { users, jobs } })
  } catch (error) {
    next(error)
  }
}
