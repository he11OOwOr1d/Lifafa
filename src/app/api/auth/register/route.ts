import { NextResponse } from 'next/server'
import { hashPassword, consumeRateLimit } from '@/lib/security'
import clientPromise from '@/lib/mongodb'
import { getUsersCollection } from '@/lib/users'

const MAX_PASSWORD_LENGTH = 128
const MIN_PASSWORD_LENGTH = 12

export async function POST(request: Request) {
  if (Number(request.headers.get('content-length') || 0) > 8_192) {
    return NextResponse.json({ error: 'Request is too large.' }, { status: 413 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  if (!body || typeof body !== 'object') {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }

  const values = body as Record<string, unknown>
  const email = typeof values['email'] === 'string' ? values['email'].trim().toLowerCase() : ''
  const password = typeof values['password'] === 'string' ? values['password'] : ''
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    password.length < MIN_PASSWORD_LENGTH ||
    password.length > MAX_PASSWORD_LENGTH
  ) {
    return NextResponse.json(
      {
        error: `Enter a valid email and a password of ${MIN_PASSWORD_LENGTH}–${MAX_PASSWORD_LENGTH} characters.`,
      },
      { status: 400 },
    )
  }

  try {
    const client = await clientPromise
    const db = client.db(process.env['MONGODB_DB_NAME'] || 'lifafa')
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    if (!(await consumeRateLimit(db, 'signup-ip', ipAddress, 10, 60 * 60_000))) {
      return NextResponse.json(
        { error: 'Too many account attempts. Please try again later.' },
        { status: 429 },
      )
    }

    const users = await getUsersCollection()
    const passwordHash = await hashPassword(password)
    try {
      await users.insertOne({
        email,
        emailCanonical: email,
        emailVerified: null,
        passwordHash,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error
      // Keep responses indistinguishable for existing and newly registered addresses.
    }

    return NextResponse.json({ ok: true })
  } catch {
    return NextResponse.json(
      { error: 'Account setup is temporarily unavailable.' },
      { status: 500 },
    )
  }
}
