import { ObjectId, type ClientSession, type Db, type Document } from 'mongodb'
import { guestBuffet } from '@/lib/buffet-validation'
import { weddingDatabase } from '@/lib/weddings'
import {
  EventError,
  validateEvent,
  type EventState,
  type WeddingEvent,
} from '@/lib/event-validation'

async function context(db: Db, userId: string, session?: ClientSession, includeArchived = false) {
  if (!ObjectId.isValid(userId)) throw new EventError('Sign in required.', 401)
  const member = await db.collection('weddingMemberships').findOne(
    {
      userId: new ObjectId(userId),
      status: 'ACTIVE',
      ...(includeArchived ? {} : { occupiesActiveSlot: true }),
      role: { $in: ['ADMIN', 'ORGANISER'] },
    },
    { ...(session ? { session } : {}), sort: { occupiesActiveSlot: -1, createdAt: -1 } },
  )
  if (!member) throw new EventError('Active wedding membership required.', 403)
  const wedding = await db.collection('weddings').findOne(
    {
      _id: member['weddingId'],
      lifecycle: { $in: includeArchived ? ['DRAFT', 'ACTIVE', 'ARCHIVED'] : ['DRAFT', 'ACTIVE'] },
    },
    session ? { session } : {},
  )
  if (
    !wedding ||
    (includeArchived &&
      wedding['lifecycle'] !== 'ARCHIVED' &&
      member['occupiesActiveSlot'] === false)
  )
    throw new EventError('This wedding is unavailable or read-only.', 403)
  return { member, wedding }
}
function serialize(e: Document): WeddingEvent {
  const buffet = guestBuffet(e['buffet'])
  return {
    id: e['_id'].toHexString(),
    ...(buffet ? { buffet } : {}),
    name: e['name'],
    description: e['description'],
    dressCode: e['dressCode'],
    date: e['date'],
    startTime: e['startTime'],
    startTimeTbc: e['startTimeTbc'],
    endDate: e['endDate'],
    endTime: e['endTime'],
    venue: e['venue'],
    state: e['state'],
    position: e['position'],
    version: e['version'],
    startAt: e['startAt']?.toISOString() ?? null,
    endAt: e['endAt']?.toISOString() ?? null,
  }
}
export async function listEvents(userId: string, includeArchived = false) {
  const { db } = await weddingDatabase()
  const { wedding } = await context(db, userId, undefined, includeArchived)
  const events = await db
    .collection('events')
    .find({ weddingId: wedding._id })
    .sort({ position: 1, _id: 1 })
    .limit(25)
    .toArray()
  return events.map(serialize)
}
export async function saveEvent(userId: string, body: unknown, eventId?: string) {
  const { db, client } = await weddingDatabase()
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const id = eventId ?? b['id']
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))
    throw new EventError('Invalid event identifier.')
  const objectId = new ObjectId(id)
  const session = client.startSession()
  try {
    const result = await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session)
      // Serialize with membership changes and wedding lifecycle changes.
      await db
        .collection('weddingMemberships')
        .updateOne({ _id: member._id }, { $inc: { eventWriteFence: 1 } }, { session })
      await db
        .collection('weddings')
        .updateOne({ _id: wedding._id }, { $inc: { eventWriteFence: 1 } }, { session })
      const previous = await db
        .collection('events')
        .findOne({ _id: objectId, weddingId: wedding._id }, { session })
      if (eventId && !previous) throw new EventError('Event not found.', 404)
      if (!eventId && previous)
        throw new EventError('This event was already saved. Refresh the events list.', 409)
      if (previous && b['version'] !== previous['version'])
        throw new EventError(
          'This event changed since you opened it. Close this panel and refresh before editing.',
          409,
        )
      if (previous?.['state'] === 'CANCELLED')
        throw new EventError('Cancelled events are read-only.', 409)
      const state = b['state'] as EventState
      if (
        !['DRAFT', 'PUBLISHED', 'CANCELLED'].includes(state) ||
        (!previous && state === 'CANCELLED') ||
        (previous?.['state'] === 'PUBLISHED' && state === 'DRAFT')
      )
        throw new EventError('Invalid event status change.')
      const data =
        state === 'CANCELLED'
          ? {}
          : validateEvent(body, wedding['timeZone'] || 'Asia/Kolkata', state)
      const now = new Date()
      if (previous) {
        await db.collection('events').updateOne(
          { _id: objectId, weddingId: wedding._id, version: previous['version'] },
          {
            $set: { ...data, state, updatedAt: now, updatedBy: member['userId'] },
            $inc: { version: 1 },
          },
          { session },
        )
      } else {
        if (
          (await db.collection('events').countDocuments({ weddingId: wedding._id }, { session })) >=
          25
        )
          throw new EventError('A wedding can have up to 25 events.', 409)
        const last = await db
          .collection('events')
          .find({ weddingId: wedding._id }, { session })
          .sort({ position: -1 })
          .limit(1)
          .next()
        await db.collection('events').insertOne(
          {
            _id: objectId,
            weddingId: wedding._id,
            ...data,
            state,
            position: (last?.['position'] ?? -1) + 1,
            version: 0,
            publicOnWeddingSite: false,
            buffet: { enabled: false, sections: [] },
            createdBy: member['userId'],
            updatedBy: member['userId'],
            createdAt: now,
            updatedAt: now,
          },
          { session },
        )
      }
      const saved = await db
        .collection('events')
        .findOne({ _id: objectId, weddingId: wedding._id }, { session })
      return serialize(saved!)
    })
    return result
  } finally {
    await session.endSession()
  }
}
