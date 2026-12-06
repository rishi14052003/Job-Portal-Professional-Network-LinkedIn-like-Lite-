import { randomUUID } from 'node:crypto'
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import sharp from 'sharp'
import db from './db.js'
import { check } from './network.js'

const bucket = process.env.S3_BUCKET
const client = new S3Client({
  endpoint: process.env.S3_ENDPOINT || undefined,
  region: process.env.S3_REGION || 'us-east-1',
  credentials: process.env.S3_ACCESS_KEY
    ? { accessKeyId: process.env.S3_ACCESS_KEY, secretAccessKey: process.env.S3_SECRET_KEY }
    : undefined,
  requestChecksumCalculation: 'WHEN_REQUIRED'
})
const types = { 'image/jpeg': 'jpeg', 'image/png': 'png', 'image/webp': 'webp' }
const maxSize = 5 * 1024 * 1024

export async function uploadTicket(req, res) {
  const { contentType, size } = req.body || {}
  check(
    Object.hasOwn(types, contentType) && Number.isInteger(size) && size > 0 && size <= maxSize,
    'Choose a JPEG, PNG or WebP image up to 5 MB.'
  )
  check(bucket, 'Image storage is unavailable.', 503)
  const key = 'staging/' + req.user.id + '/' + randomUUID()
  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    ContentType: contentType,
    ContentLength: size
  })
  const uploadUrl = await getSignedUrl(client, command, {
    expiresIn: 300,
    signableHeaders: new Set(['content-type', 'content-length'])
  })
  res.set('Cache-Control', 'no-store').json({ key, uploadUrl })
}

export async function imageUrl(key) {
  return key && bucket
    ? getSignedUrl(client, new GetObjectCommand({ Bucket: bucket, Key: key }), { expiresIn: 900 })
    : null
}
export async function deleteImage(key) {
  if (key && bucket) await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }))
}
export async function purgeImages() {
  if (!bucket) return
  const [items] = await db.execute('SELECT object_key FROM image_deletions ORDER BY queued_at LIMIT 100')
  for (const { object_key } of items) {
    await deleteImage(object_key)
    await db.execute('DELETE FROM image_deletions WHERE object_key=?', [object_key])
  }
}
export async function finishUpload(userId, key) {
  check(
    typeof key === 'string' &&
      key.startsWith('staging/' + userId + '/') &&
      /^[a-f0-9-]{36}$/.test(key.split('/')[2]) &&
      key.split('/').length === 3,
    'Invalid upload key.'
  )
  check(bucket, 'Image storage is unavailable.', 503)
  let object
  try {
    object = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key, Range: 'bytes=0-' + maxSize })
    )
  } catch (error) {
    if (error.$metadata?.httpStatusCode === 404) check(false, 'Upload not found.', 404)
    throw error
  }
  const data = await object.Body.transformToByteArray()
  check(data.length > 0 && data.length <= maxSize, 'Image exceeds 5 MB.')
  let output
  try {
    const image = sharp(Buffer.from(data), { limitInputPixels: 24000000 })
    const meta = await image.metadata()
    if (meta.format === types[object.ContentType])
      output = await image
        .rotate()
        .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
        .webp()
        .toBuffer()
  } catch {
    /* Invalid or unsupported image. */
  }
  check(output, 'Image contents do not match a supported format.')
  const finalKey = 'images/' + userId + '/' + randomUUID() + '.webp'
  await client.send(
    new PutObjectCommand({ Bucket: bucket, Key: finalKey, Body: output, ContentType: 'image/webp' })
  )
  await deleteImage(key)
  return finalKey
}
