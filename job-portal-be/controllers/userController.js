import { createRefreshToken, setRefreshCookie } from './sessions.js'
import bcrypt from 'bcryptjs'
import db from '../config/db.js'
import { signToken } from '../middleware/authMiddleware.js'

function arrayValue(value) {
  if (typeof value === 'string') {
    try { value = JSON.parse(value) } catch { return [] }
  }
  return Array.isArray(value) ? value : []
}

async function readDetails(id, connection = db) {
  const [rows] = await connection.execute(
    `SELECT u.id AS company_id, COALESCE(d.name, f.name) AS name, d.age, d.role,
      d.company_name AS companyName, d.location, d.companies, d.details_completed,
      f.name AS freelancerName, f.skills_json AS skills, f.experience
     FROM user_login u LEFT JOIN user_details d ON d.user_id = u.id
     LEFT JOIN freelancer_details f ON f.user_id = u.id WHERE u.id = ?`, [id]
  )
  const { skills, companies, details_completed, ...details } = rows[0]
  return { ...details, companies: arrayValue(companies), skillsList: arrayValue(skills), detailsCompleted: Boolean(details_completed) }
}

export async function registerUser(req, res) {
  const email = typeof req.body.user_email === 'string' ? req.body.user_email.trim() : ''
  const password = typeof req.body.password === 'string' ? req.body.password.trim() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 255 || !password) {
    return res.status(400).json({ success: false, message: 'A valid email address and password are required.' })
  }
  const hashed = await bcrypt.hash(password, 10)
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [account] = await connection.execute('INSERT INTO user_login (user_email, password) VALUES (?, ?)', [email, hashed])
    const id = account.insertId
    await connection.execute('INSERT INTO user_details (user_id, details_completed) VALUES (?, 0)', [id])
    await connection.execute('INSERT INTO freelancer_details (user_id) VALUES (?)', [id])
    const userDetails = await readDetails(id, connection)
    const token = signToken(id)
    const refresh = await createRefreshToken(connection, id, 0)
    await connection.commit()
    setRefreshCookie(res, refresh)
    return res.status(201).json({ success: true, message: 'User registered successfully', token, user_email: email, userDetails, isNewUser: true, role: null })
  } catch (err) {
    await connection.rollback()
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ success: false, message: 'User already exists' })
    throw err
  } finally {
    connection.release()
  }
}

export async function loginUser(req, res) {
  const email = typeof req.body.user_email === 'string' ? req.body.user_email.trim() : ''
  const password = typeof req.body.password === 'string' ? req.body.password.trim() : ''
  if (!email || !password) return res.status(400).json({ success: false, message: 'Email and password required' })
  const [accounts] = await db.execute('SELECT u.id, u.user_email, u.password, COALESCE(r.session_version, 0) AS version FROM user_login u LEFT JOIN password_recovery r ON r.user_id = u.id WHERE u.user_email = ?', [email])
  const account = accounts[0]
  if (!account) return res.status(404).json({ success: false, message: 'User not registered' })
  if (!await bcrypt.compare(password, account.password)) return res.status(401).json({ success: false, message: 'Incorrect password' })
  const userDetails = await readDetails(account.id)
  setRefreshCookie(res, await createRefreshToken(db, account.id, account.version))
  return res.json({ success: true, message: 'Login successful', token: signToken(account.id, account.version), user_email: account.user_email,
    userDetails, role: userDetails.role, isNewUser: !userDetails.detailsCompleted })
}

export async function getUserProfile(req, res) {
  return res.json({ success: true, user_email: req.user.user_email, userDetails: await readDetails(req.user.id) })
}

// Preserve the response shape for existing clients that request their own email.
export async function getUserByEmail(req, res) {
  return res.json(await readDetails(req.user.id))
}

export async function updateUserDetails(req, res) {
  const id = req.user.id
  const { name, age, companyName, company_name, location, companies, skillsList } = req.body
  const role = req.body.role || req.user.role
  if (!['company', 'freelancer'].includes(role) || !name || age == null) {
    return res.status(400).json({ success: false, message: 'Name, age and a valid account type are required.' })
  }
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const [rows] = await connection.execute('SELECT role FROM user_details WHERE user_id = ? FOR UPDATE', [id])
    if (rows[0]?.role && rows[0].role !== role) {
      await connection.rollback()
      return res.status(403).json({ success: false, message: 'Account type cannot be changed from the profile.' })
    }
    await connection.execute(
      `INSERT INTO user_details (user_id, name, age, role, company_name, location, companies, details_completed)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1) ON DUPLICATE KEY UPDATE name = VALUES(name), age = VALUES(age),
       role = VALUES(role), company_name = VALUES(company_name), location = VALUES(location),
       companies = VALUES(companies), details_completed = 1`,
      [id, name, age, role, companyName || company_name || null, location || null, JSON.stringify(arrayValue(companies))]
    )
    if (role === 'freelancer') {
      const skills = arrayValue(skillsList).map(item => ({ skills: item.skills || item.skill, experience: item.experience || 0 })).filter(item => item.skills)
      const serialized = JSON.stringify(skills)
      await connection.execute(
        `INSERT INTO freelancer_details (user_id, name, skills_json, experience) VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE name = VALUES(name), skills_json = VALUES(skills_json), experience = VALUES(experience)`,
        [id, name, serialized, serialized]
      )
    }
    const userDetails = await readDetails(id, connection)
    await connection.commit()
    return res.json({ success: true, message: 'User details updated', userDetails })
  } catch (err) {
    await connection.rollback()
    throw err
  } finally {
    connection.release()
  }
}

export async function deleteUserDetails(req, res) {
  const id = req.user.id
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    await connection.execute('UPDATE user_details SET name = NULL, age = NULL, role = NULL, company_name = NULL, location = NULL, companies = NULL, details_completed = 0 WHERE user_id = ?', [id])
    await connection.execute('UPDATE freelancer_details SET name = NULL, skills_json = NULL, experience = NULL WHERE user_id = ?', [id])
    await connection.commit()
    return res.json({ success: true, message: 'User details deleted' })
  } catch (err) {
    await connection.rollback()
    throw err
  } finally {
    connection.release()
  }
}
