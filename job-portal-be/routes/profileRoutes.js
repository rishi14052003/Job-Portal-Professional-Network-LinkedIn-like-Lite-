import { Router } from 'express'
import db from '../config/db.js'
import { check, id, string, transaction } from '../config/network.js'
import { deleteImage, finishUpload, imageUrl, uploadTicket } from '../config/storage.js'
import { protect } from '../middleware/authMiddleware.js'

import { createNotification } from '../utils/notify.js'

const router = Router()
function skillsOf(raw) {
  const array = typeof raw === 'string' ? JSON.parse(raw) : raw
  return (Array.isArray(array) ? array : [])
    .map((s) => (typeof s === 'string' ? s : s.skills || s.skill))
    .filter(Boolean)
}

router.get(
  '/profile/:userId',
  (req, res, next) =>
    req.headers.authorization || req.params.userId === 'me' ? protect(req, res, next) : next(),
  async (req, res) => {
    const target = req.params.userId === 'me' ? req.user.id : id(req.params.userId)
    const [rows] = await db.execute(
      `SELECT d.user_id AS userId,d.name,d.headline,d.about,d.location,d.role,d.company_name AS companyName,
    d.profile_photo_url AS photo,d.open_to_work AS openToWork,d.profile_views AS profileViews,f.skills_json,
    (SELECT COUNT(*) FROM connections c WHERE (c.requester_id=d.user_id OR c.receiver_id=d.user_id) AND c.status='accepted') AS connectionCount
    FROM user_details d LEFT JOIN freelancer_details f ON f.user_id=d.user_id WHERE d.user_id=? AND d.role IN ('freelancer','company')`,
      [target]
    )
    check(rows.length, 'Profile not found.', 404)
    const { photo, skills_json, ...profile } = rows[0]
    if (req.user?.id !== target) {
      await db.execute('UPDATE user_details SET profile_views=profile_views+1 WHERE user_id=?', [target])
      profile.profileViews++
    }
    const [[workExperience], [education], [endorsements]] = await Promise.all([
      db.execute(
        "SELECT id,company_name,role,DATE_FORMAT(start_date,'%Y-%m-%d') AS start_date,DATE_FORMAT(end_date,'%Y-%m-%d') AS end_date,description FROM work_experience WHERE user_id=? ORDER BY start_date DESC,id DESC",
        [target]
      ),
      db.execute(
        'SELECT id,institution,degree,field_of_study,start_year,end_year FROM education WHERE user_id=? ORDER BY start_year DESC,id DESC',
        [target]
      ),
      db.execute(
        'SELECT skill,COUNT(*) AS total,MAX(endorser_user_id=?) AS endorsed FROM skill_endorsements WHERE endorsed_user_id=? GROUP BY skill',
        [req.user?.id || 0, target]
      )
    ])
    const skills = skillsOf(skills_json).map((skill) => {
      const row = endorsements.find((e) => e.skill.toLowerCase() === skill.toLowerCase())
      return { skill, count: row?.total || 0, endorsed: Boolean(row?.endorsed) }
    })
    res
      .set('Cache-Control', 'no-store')
      .json({
        ...profile,
        profilePhotoUrl: await imageUrl(photo),
        skills,
        workExperience,
        education,
        isOwner: req.user?.id === target
      })
  }
)

router.put('/profile', protect, async (req, res) => {
  const { headline, about, open_to_work } = req.body
  check(typeof open_to_work === 'boolean', 'Choose an open-to-work status.')
  await db.execute('UPDATE user_details SET headline=?,about=?,open_to_work=? WHERE user_id=?', [
    string(headline, 220, false),
    string(about, 2600, false),
    open_to_work,
    req.user.id
  ])
  res.sendStatus(204)
})
router.post('/photo/upload-url', protect, uploadTicket)
router.put('/photo', protect, async (req, res) => {
  const key = await finishUpload(req.user.id, req.body.key)
  try {
    await transaction(async (conn) => {
      const [rows] = await conn.execute(
        'SELECT profile_photo_url FROM user_details WHERE user_id=? FOR UPDATE',
        [req.user.id]
      )
      check(rows.length, 'Profile not found.', 404)
      await conn.execute('UPDATE user_details SET profile_photo_url=? WHERE user_id=?', [key, req.user.id])
      if (rows[0].profile_photo_url)
        await conn.execute('INSERT IGNORE INTO image_deletions(object_key) VALUES (?)', [
          rows[0].profile_photo_url
        ])
    })
  } catch (error) {
    await deleteImage(key)
    throw error
  }
  res.json({ profilePhotoUrl: await imageUrl(key) })
})
function date(value) {
  check(
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1000-01-01',
    'Invalid date.'
  )
  const parsed = new Date(value + 'T00:00:00Z')
  check(Number.isFinite(+parsed) && parsed.toISOString().startsWith(value), 'Invalid date.')
  return value
}
function experience(b) {
  const start = date(b.start_date)
  const end = b.end_date ? date(b.end_date) : null
  check(!end || end > start, 'End date must follow the start date.')
  return {
    company_name: string(b.company_name, 255),
    role: string(b.role, 255),
    start_date: start,
    end_date: end,
    description: string(b.description, 5000, false)
  }
}
function education(b) {
  function year(v) {
    if (v == null || v === '') return null
    check(Number.isInteger(Number(v)) && Number(v) >= 1000 && Number(v) <= 9999, 'Invalid year.')
    return Number(v)
  }
  const start = year(b.start_year),
    end = year(b.end_year)
  check(!start || !end || end >= start, 'End year must be at least the start year.')
  return {
    institution: string(b.institution, 255),
    degree: string(b.degree, 255, false),
    field_of_study: string(b.field_of_study, 255, false),
    start_year: start,
    end_year: end
  }
}
for (const [path, table, validate] of [
  ['experience', 'work_experience', experience],
  ['education', 'education', education]
]) {
  router.post('/' + path, protect, async (req, res) => {
    const fields = validate(req.body || {})
    const [result] = await db.execute(
      'INSERT INTO ' +
        table +
        ' (user_id,' +
        Object.keys(fields).join(',') +
        ') VALUES (' +
        Array(Object.keys(fields).length + 1)
          .fill('?')
          .join(',') +
        ')',
      [req.user.id, ...Object.values(fields)]
    )
    res.status(201).json({ id: result.insertId })
  })
  router.put('/' + path + '/:id', protect, async (req, res) => {
    const fields = validate(req.body || {})
    const [result] = await db.execute(
      'UPDATE ' +
        table +
        ' SET ' +
        Object.keys(fields)
          .map((k) => k + '=?')
          .join(',') +
        ' WHERE id=? AND user_id=?',
      [...Object.values(fields), id(req.params.id), req.user.id]
    )
    res.sendStatus(result.affectedRows ? 204 : 404)
  })
  router.delete('/' + path + '/:id', protect, async (req, res) => {
    const [result] = await db.execute('DELETE FROM ' + table + ' WHERE id=? AND user_id=?', [
      id(req.params.id),
      req.user.id
    ])
    res.sendStatus(result.affectedRows ? 204 : 404)
  })
}
router.post('/:userId/endorse', protect, async (req, res) => {
  const target = id(req.params.userId),
    skill = string(req.body.skill, 100)
  check(target !== req.user.id, 'Choose another member.')
  const [rows] = await db.execute('SELECT skills_json FROM freelancer_details WHERE user_id=?', [target])
  check(rows.length && skillsOf(rows[0].skills_json).includes(skill), 'Skill not on this profile.', 404)
  try {
    await db.execute(
      'INSERT INTO skill_endorsements (endorsed_user_id,endorser_user_id,skill) VALUES (?,?,?)',
      [target, req.user.id, skill]
    )
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') check(false, 'Already endorsed.', 409)
    throw e
  }
  await createNotification(target, req.user.id, 'endorsement', 'New endorsement',
    name => name + ' endorsed you for ' + skill + '.', target)
  res.sendStatus(201)
})
router.delete('/:userId/endorse', protect, async (req, res) => {
  await db.execute(
    'DELETE FROM skill_endorsements WHERE endorsed_user_id=? AND endorser_user_id=? AND skill=?',
    [id(req.params.userId), req.user.id, string(req.body.skill, 100)]
  )
  res.sendStatus(204)
})
export default router
