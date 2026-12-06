import db from './db.js'

export class InputError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}
export function check(condition, message, status = 400) {
  if (!condition) throw new InputError(status, message)
}
export function id(value) {
  const n = Number(value)
  check(Number.isSafeInteger(n) && n > 0 && n <= 2147483647, 'Invalid ID.')
  return n
}
export function string(value, max, required = true) {
  if (value == null && !required) return null
  check(
    typeof value === 'string' && value.trim().length <= max && (!required || value.trim()),
    'Invalid text field.'
  )
  return value.trim() || null
}
export async function transaction(run) {
  const connection = await db.getConnection()
  try {
    await connection.beginTransaction()
    const result = await run(connection)
    await connection.commit()
    return result
  } catch (error) {
    await connection.rollback()
    throw error
  } finally {
    connection.release()
  }
}
export async function notify(conn, userId, actor, type, title, message, relatedId) {
  if (userId !== actor)
    await conn.execute(
      'INSERT INTO notifications (user_id,notification_type,title,message,related_id) VALUES (?,?,?,?,?)',
      [userId, type, title, message, relatedId]
    )
}
export const pair = 'pair_low=LEAST(?,?) AND pair_high=GREATEST(?,?)'
export async function relationship(conn, me, other, lock = false) {
  const [rows] = await conn.execute(
    'SELECT id,status,requester_id,receiver_id FROM connections WHERE ' + pair + (lock ? ' FOR UPDATE' : ''),
    [me, other, me, other]
  )
  return rows[0]
}
