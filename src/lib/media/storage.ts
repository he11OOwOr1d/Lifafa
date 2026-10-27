import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  DeleteObjectsCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { MediaError, PHOTO_MAX_BYTES } from '@/lib/media-validation'
function config() {
  const endpoint = process.env['R2_ENDPOINT'],
    bucket = process.env['R2_BUCKET_NAME'],
    accessKeyId = process.env['R2_ACCESS_KEY_ID'],
    secretAccessKey = process.env['R2_SECRET_ACCESS_KEY']
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey)
    throw new MediaError('Photo storage is temporarily unavailable.', 503)
  const url = new URL(endpoint)
  if (
    url.protocol !== 'https:' ||
    !url.hostname.endsWith('.r2.cloudflarestorage.com') ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !['', '/'].includes(url.pathname)
  )
    throw new MediaError('Photo storage configuration is unavailable.', 503)
  return {
    bucket,
    client: new S3Client({
      endpoint: url.origin,
      region: 'auto',
      credentials: { accessKeyId, secretAccessKey },
      maxAttempts: 2,
    }),
  }
}
export async function uploadUrl(key: string, size: number, contentType: string) {
  const { client, bucket } = config()
  try {
    return await getSignedUrl(
      client,
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        ContentType: contentType,
        ContentLength: size,
      }),
      { expiresIn: 180, signableHeaders: new Set(['content-type', 'content-length']) },
    )
  } finally {
    client.destroy()
  }
}
export async function sourceBytes(key: string, expected: number) {
  const { client, bucket } = config()
  try {
    const head = await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }))
    if (head.ContentLength !== expected || head.ContentLength > PHOTO_MAX_BYTES)
      throw new MediaError(
        'The uploaded photo has an unexpected size. Please select it again.',
        422,
      )
    const response = await client.send(
      new GetObjectCommand({ Bucket: bucket, Key: key, IfMatch: head.ETag! }),
    )
    if (!response.Body) throw new MediaError('The photo could not be read.', 422)
    const bytes = await response.Body.transformToByteArray()
    if (bytes.length !== expected || bytes.length > PHOTO_MAX_BYTES)
      throw new MediaError('The uploaded photo exceeds the allowed size.', 422)
    return Buffer.from(bytes)
  } catch (e) {
    if (e instanceof MediaError) throw e
    throw new MediaError(
      'The upload could not be read. Please retry after uploading the photo.',
      503,
    )
  } finally {
    client.destroy()
  }
}
export async function putImage(key: string, body: Buffer) {
  const { client, bucket } = config()
  try {
    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: body,
        ContentType: 'image/webp',
        CacheControl: 'private, no-store',
      }),
    )
  } finally {
    client.destroy()
  }
}
export async function readImage(key: string, max: number) {
  const { client, bucket } = config()
  try {
    const r = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }))
    if (!r.Body || !r.ContentLength || r.ContentLength > max)
      throw new MediaError('Photo currently unavailable.', 404)
    const body = await r.Body.transformToByteArray()
    if (body.length > max) throw new MediaError('Photo currently unavailable.', 404)
    return body
  } finally {
    client.destroy()
  }
}
export async function deleteImages(keys: string[]) {
  if (!keys.length) return
  const { client, bucket } = config()
  try {
    const r = await client.send(
      new DeleteObjectsCommand({
        Bucket: bucket,
        Delete: { Objects: [...new Set(keys)].map((Key) => ({ Key })), Quiet: true },
      }),
    )
    if (r.Errors?.length) throw new MediaError('Photo cleanup will be retried.', 503)
  } finally {
    client.destroy()
  }
}
