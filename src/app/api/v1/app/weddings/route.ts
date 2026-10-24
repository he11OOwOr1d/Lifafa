import { NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { auth } from '@/auth'
import { currentWedding, validateWedding, weddingDatabase } from '@/lib/weddings'

export async function POST(request: Request) {
  const origin = request.headers.get('origin')
  if (!origin || origin !== new URL(request.url).origin)
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 })
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Please sign in again.' }, { status: 401 })
  if (new TextEncoder().encode(await request.clone().text()).length > 8192)
    return NextResponse.json({ error: 'Request is too large.' }, { status: 413 })
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 })
  }
  const result = validateWedding(body)
  if (!result.value) return NextResponse.json({ errors: result.errors }, { status: 400 })
  try {
    if (await currentWedding(session.user.id)) return NextResponse.json({ ok: true })
    const { client, db } = await weddingDatabase()
    const transaction = client.startSession()
    try {
      await transaction.withTransaction(async () => {
        const userId = new ObjectId(session.user.id)
        if (!(await db.collection('users').findOne({ _id: userId }, { session: transaction })))
          throw new Error('User no longer exists')
        const membership = await db
          .collection('weddingMemberships')
          .findOne({ userId, occupiesActiveSlot: true }, { session: transaction })
        if (membership) return
        const now = new Date()
        const value = result.value!
        const weddingId = new ObjectId()
        await db
          .collection('weddings')
          .insertOne(
            {
              _id: weddingId,
              title: value.title,
              couple: { brideName: value.brideName, groomName: value.groomName },
              ...(value.weddingDate ? { startDate: new Date(value.weddingDate) } : {}),
              ...(value.city ? { primaryCity: { displayName: value.city } } : {}),
              timeZone: 'Asia/Kolkata',
              currency: 'INR',
              lifecycle: 'DRAFT',
              lifecycleVersion: 1,
              invitationPublished: false,
              publicSite: { enabled: false, selectedEventIds: [], showContact: false },
              rsvp: { state: 'CLOSED' },
              storage: { limitBytes: 0, usedBytes: 0, reservedBytes: 0 },
              createdBy: userId,
              createdAt: now,
              updatedAt: now,
            },
            { session: transaction },
          )
        await db
          .collection('weddingMemberships')
          .insertOne(
            {
              weddingId,
              userId,
              role: 'ADMIN',
              status: 'ACTIVE',
              occupiesActiveSlot: true,
              joinedAt: now,
              createdAt: now,
              updatedAt: now,
            },
            { session: transaction },
          )
      })
    } finally {
      await transaction.endSession()
    }
    return NextResponse.json({ ok: true }, { status: 201 })
  } catch {
    if (await currentWedding(session.user.id).catch(() => null))
      return NextResponse.json({ ok: true })
    return NextResponse.json(
      {
        error:
          'We couldn’t create your wedding space. Your details are preserved. Please try again.',
      },
      { status: 503 },
    )
  }
}
