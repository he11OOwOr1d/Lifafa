import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import type { Collection, Db, Document } from 'mongodb'

const PASSWORD_HASH_BYTES = 64
const SCRYPT_OPTIONS = { N: 32_768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }
const scrypt = (password: string, salt: Buffer, keyLength: number, options = SCRYPT_OPTIONS) =>
  new Promise<Buffer>((resolve, reject) => {
    scryptCallback(password, salt, keyLength, options, (error, derivedKey) => {
      if (error) reject(error)
      else resolve(derivedKey)
    })
  })

export async function hashPassword(password: string) {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt, PASSWORD_HASH_BYTES)
  return `scrypt$${SCRYPT_OPTIONS.N}$${SCRYPT_OPTIONS.r}$${SCRYPT_OPTIONS.p}$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, encodedHash: string) {
  const [algorithm, cost, blockSize, parallelization, saltHex, hashHex] = encodedHash.split('$')
  if (algorithm !== 'scrypt' || !cost || !blockSize || !parallelization || !saltHex || !hashHex) {
    return false
  }

  const N = Number(cost)
  const r = Number(blockSize)
  const p = Number(parallelization)
  const expected = Buffer.from(hashHex, 'hex')
  const salt = Buffer.from(saltHex, 'hex')
  if (
    N !== SCRYPT_OPTIONS.N ||
    r !== SCRYPT_OPTIONS.r ||
    p !== SCRYPT_OPTIONS.p ||
    salt.length !== 16 ||
    expected.length !== PASSWORD_HASH_BYTES
  ) {
    return false
  }

  const actual = await scrypt(password, salt, expected.length, {
    N,
    r,
    p,
    maxmem: 64 * 1024 * 1024,
  })
  return timingSafeEqual(actual, expected)
}

export function hashValue(value: string) {
  return createHash('sha256').update(value).digest('hex')
}

type RateLimitRecord = {
  _id: string
  windowStartedAt: Date
  count: number
  expiresAt: Date
}

let rateLimitIndexPromise: Promise<string> | undefined

async function getRateLimitCollection(db: Db): Promise<Collection<RateLimitRecord & Document>> {
  const collection = db.collection<RateLimitRecord & Document>('authRateLimits')
  rateLimitIndexPromise ??= collection.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  await rateLimitIndexPromise
  return collection
}

export async function consumeRateLimit(
  db: Db,
  namespace: string,
  value: string,
  limit: number,
  windowMs: number,
) {
  const collection = await getRateLimitCollection(db)
  const id = `${namespace}:${hashValue(value)}`
  const now = new Date()
  const windowStart = new Date(now.getTime() - windowMs)

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const current = await collection.findOne({ _id: id })
    if (current && current.windowStartedAt > windowStart) {
      const result = await collection.updateOne(
        { _id: id, windowStartedAt: current.windowStartedAt },
        { $inc: { count: 1 } },
      )
      if (result.modifiedCount === 0) continue
      return current.count < limit
    }

    try {
      await collection.updateOne(
        { _id: id },
        {
          $set: {
            windowStartedAt: now,
            count: 1,
            expiresAt: new Date(now.getTime() + windowMs * 2),
          },
        },
        { upsert: true },
      )
      return true
    } catch (error) {
      if (attempt === 2 || (error as { code?: number }).code !== 11000) throw error
    }
  }

  return false
}
