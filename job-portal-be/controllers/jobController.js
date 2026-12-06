import { notify } from '../config/network.js'
import db from '../config/db.js'

const jobTypes = ['full-time', 'part-time', 'contract', 'freelance', 'internship']
const experienceLevels = ['entry', 'mid', 'senior', 'executive']

function jobFields(body = {}) {
  const { title, description, location, job_type, salary_range, experience_level, remote_work } = body
  if (![title, description, location].every(value => typeof value === 'string' && value.trim())) return null
  if (job_type !== undefined && !jobTypes.includes(job_type)) return null
  if (experience_level !== undefined && !experienceLevels.includes(experience_level)) return null
  if (salary_range != null && (typeof salary_range !== 'string' || salary_range.length > 100)) return null
  if (remote_work !== undefined && ![true, false, 0, 1].includes(remote_work)) return null
  const fields = { title: title.trim(), description: description.trim(), location: location.trim() }
  if (job_type !== undefined) fields.job_type = job_type
  if (experience_level !== undefined) fields.experience_level = experience_level
  if (salary_range !== undefined) fields.salary_range = salary_range || null
  if (remote_work !== undefined) fields.remote_work = Number(remote_work)
  return fields
}

export async function createJob(req, res) {
  const fields = jobFields(req.body)
  if (!fields) return res.status(400).json({ message: 'Invalid job posting fields.' })
  fields.company_id = req.user.id
  const columns = Object.keys(fields)
  await db.execute(`INSERT INTO jobs (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, Object.values(fields))
  return res.status(201).json({ success: true, message: 'Job posted successfully' })
}

export const getAllJobs = async (req, res, next) => {
  try {
    let page = Number(req.query.page ?? 1);
    const requestedLimit = Number(req.query.limit ?? 10);
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1) {
      return res.status(400).json({ message: 'Page and limit must be positive integers.' });
    }
    const limit = Math.min(requestedLimit, 50);
    if (req.query.jobId !== undefined) {
      const id = Number(req.query.jobId);
      if (!Number.isSafeInteger(id) || id < 1) {
        return res.status(400).json({ message: 'Invalid job ID.' });
      }
      const [rows] = await db.execute('SELECT COUNT(*) AS earlierCount FROM jobs j JOIN jobs target ON target.id = ? WHERE (j.created_at, j.id) < (target.created_at, target.id)', [id]);
      page = Math.floor(rows[0].earlierCount / limit) + 1;
    }
    const [totalRows] = await db.execute('SELECT COUNT(id) AS count FROM jobs');
    const totalJobs = totalRows[0].count;
    const totalPages = Math.ceil(totalJobs / limit);

    if (req.query.jobId !== undefined) page = Math.min(page, totalPages || 1);
    const offset = (page - 1) * limit;
    if (!Number.isSafeInteger(offset)) {
      return res.status(400).json({ message: 'Page is too large.' });
    }

    const query = `
      SELECT jp.id, jp.title, jp.description, jp.location, jp.job_type, jp.salary_range, jp.experience_level, jp.remote_work, UNIX_TIMESTAMP(jp.created_at) * 1000 AS postedAt, jp.company_id, ud.company_name AS companyName
      FROM jobs jp
      LEFT JOIN user_details ud ON jp.company_id = ud.user_id
      ORDER BY jp.created_at ASC, jp.id ASC
      LIMIT ? OFFSET ?;
    `;

    // mysql2 encodes JS numbers as DOUBLE. Bind decimal strings for MySQL's integer-only LIMIT and OFFSET.
    const [jobs] = await db.execute(query, [String(limit), String(offset)]);

    res.status(200).json({
      currentPage: page,
      totalPages,
      totalJobs,
      limit,
      jobs,
    });
  } catch (err) {
    next(err);
  }
};

export async function getCompanyJobs(req, res) {
    const [jobs] = await db.execute(
        `SELECT j.id, j.title, j.description, j.location, j.job_type, j.salary_range, j.experience_level, j.remote_work, j.company_id, d.company_name AS companyName,
          (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id AND a.status <> 'withdrawn') AS applicantCount,
          (SELECT COUNT(*) FROM job_applications a WHERE a.job_id = j.id AND a.status = 'pending') AS pendingCount
         FROM jobs j LEFT JOIN user_details d ON d.user_id = j.company_id
         WHERE j.company_id = ? ORDER BY j.id DESC`, [req.user.id]
    )
    return res.json({ jobs })
}

export const applyToJob = async (req, res, next) => {
    try {
        const { user_email } = req.user
        const { job_id } = req.body
        if (!job_id) return res.status(400).json({ success: false, message: 'Missing fields' })

        const [exists] = await db.execute('SELECT id FROM job_applications WHERE job_id = ? AND user_email = ?', [job_id, user_email])
        if (exists.length) return res.status(400).json({ success: false, message: 'Already applied' })

        await db.execute('INSERT INTO job_applications (job_id, user_email, status) VALUES (?, ?, ?)', [job_id, user_email, 'pending'])
        return res.status(201).json({ success: true, message: 'Applied successfully' })
    } catch (err) {
        next(err)
    }
}

export const withdrawApplication = async (req, res, next) => {
    let connection
    try {
        const { user_email } = req.user
        const { job_id } = req.body
        if (!job_id) return res.status(400).json({ success: false, message: 'Missing fields' })

        connection = await db.getConnection()
        await connection.beginTransaction()
        const [result] = await connection.execute(
            "DELETE FROM job_applications WHERE job_id = ? AND user_email = ? AND status = 'pending'",
            [job_id, user_email]
        )
        if (result.affectedRows === 0) {
            const [existing] = await connection.execute('SELECT id FROM job_applications WHERE job_id = ? AND user_email = ?', [job_id, user_email])
            await connection.rollback()
            if (!existing.length) return res.status(404).json({ success: false, message: 'Application not found' })
            return res.status(409).json({ success: false, message: 'Only pending applications can be withdrawn.' })
        }
        await connection.commit()
        return res.status(200).json({ success: true, message: 'Application withdrawn successfully' })
    } catch (err) {
        if (connection) await connection.rollback()
        next(err)
    } finally {
        connection?.release()
    }
}

export const getCompanyApplicants = async (req, res, next) => {
    try {
        const { jobId } = req.params
        if (jobId !== undefined) {
            const [owned] = await db.execute('SELECT id FROM jobs WHERE id = ? AND company_id = ?', [jobId, req.user.id])
            if (!owned.length) return res.status(404).json({ message: 'Job not found' })
        }
        const [applicants] = await db.execute(
            `SELECT ja.id AS applicationId, j.id AS jobId, j.title AS jobTitle, ja.status, u.id AS applicantId, u.user_email, COALESCE(fd.name, ud.name) AS name, fd.skills_json AS skills, fd.experience
            FROM job_applications ja
            JOIN user_login u ON ja.user_email = u.user_email
            LEFT JOIN freelancer_details fd ON u.id = fd.user_id
            LEFT JOIN user_details ud ON u.id = ud.user_id
            JOIN jobs j ON j.id = ja.job_id
            WHERE j.company_id = ? ${jobId !== undefined ? 'AND ja.job_id = ?' : ''}
            ORDER BY ja.id DESC`,
            jobId !== undefined ? [req.user.id, jobId] : [req.user.id]
        )
        return res.status(200).json(applicants)
    } catch (err) {
        next(err)
    }
}

export async function respondToApplication(req, res) {
  const { action } = req.body
  if (!['accept', 'reject'].includes(action)) return res.status(400).json({ message: 'Invalid action' })
  const status = action === 'accept' ? 'accepted' : 'rejected'
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute(
      'SELECT a.id, a.status, u.id AS applicantId, j.title FROM job_applications a JOIN jobs j ON j.id = a.job_id JOIN user_login u ON u.user_email=a.user_email WHERE a.id = ? AND j.company_id = ? FOR UPDATE',
      [req.params.applicationId, req.user.id])
    const application = rows[0]
    if (!application || (!['pending', 'reviewing'].includes(application.status) && application.status !== status)) {
      await connection.rollback()
      return application ? res.status(409).json({ message: 'Application status has already changed.' }) : res.status(404).json({ message: 'Application not found' })
    }
    if (application.status !== status) {
      await connection.execute('UPDATE job_applications SET status = ? WHERE id = ?', [status, application.id])
      await notify(connection,application.applicantId,req.user.id,'application_update','Application ' + status,
        `Your application for ${application.title} was ${status}.`,application.id)
    }
    await connection.commit()
    return res.json({ success: true, status, message: `Application ${status} successfully` })
  } catch (error) {
    await connection.rollback()
    throw error
  } finally { connection.release() }
}

export async function updateJob(req, res) {
  const fields = jobFields(req.body)
  if (!fields) return res.status(400).json({ message: 'Invalid job posting fields.' })
  const assignments = Object.keys(fields).map(column => column + ' = ?')
  const [result] = await db.execute(`UPDATE jobs SET ${assignments.join(', ')} WHERE id = ? AND company_id = ?`,
    [...Object.values(fields), req.params.jobId, req.user.id])
  if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Job not found' })
  return res.json({ success: true, message: 'Job updated successfully' })
}

export const deleteJob = async (req, res, next) => {
    try {
        const { jobId } = req.params
        const [result] = await db.execute('DELETE FROM jobs WHERE id = ? AND company_id = ?', [jobId, req.user.id])
        if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Job not found' })
        return res.status(200).json({ success: true, message: 'Job deleted successfully' })
    } catch (err) {
        next(err)
    }
}

export const getApplicationsByFreelancer = async (req, res, next) => {
    try {
        const { user_email } = req.user
        const [applications] = await db.execute(
            `SELECT ja.id AS applicationId, ja.status, ja.job_id, jp.company_id, jp.title, jp.description, ud.company_name AS companyName, jp.location, jp.job_type, jp.salary_range, jp.experience_level, jp.remote_work, UNIX_TIMESTAMP(jp.created_at) * 1000 AS postedAt
            FROM job_applications ja
            JOIN jobs jp ON ja.job_id = jp.id
            LEFT JOIN user_details ud ON jp.company_id = ud.user_id
            WHERE ja.user_email = ?
            ORDER BY jp.created_at ASC, jp.id ASC`,
            [user_email]
        )
        return res.status(200).json({ success: true, applications })
    } catch (err) {
        next(err)
    }
}

