import { createHash } from 'node:crypto'
import { ObjectId, type Db, type Document, type ClientSession } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import { EventError } from '@/lib/event-validation'
import { validateBuffet, type BuffetData } from '@/lib/buffet-validation'
async function context(db: Db, userId: string, eventId: string, session?: ClientSession) {
  if (!ObjectId.isValid(userId)) throw new EventError('Sign in required.', 401)
  if (!/^[a-f0-9]{24}$/i.test(eventId)) throw new EventError('Invalid event identifier.')
  const options = session ? { session } : {}
  const member = await db
    .collection('weddingMemberships')
    .findOne(
      { userId: new ObjectId(userId), status: 'ACTIVE', role: { $in: ['ADMIN', 'ORGANISER'] } },
      { ...options, sort: { occupiesActiveSlot: -1, createdAt: -1 } },
    )
  if (!member) throw new EventError('Active wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne(
      { _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE', 'ARCHIVED'] } },
      options,
    )
  if (!wedding || (wedding['lifecycle'] !== 'ARCHIVED' && member['occupiesActiveSlot'] !== true))
    throw new EventError('Wedding unavailable.', 403)
  const event = await db
    .collection('events')
    .findOne({ _id: new ObjectId(eventId), weddingId: wedding._id }, options)
  if (!event) throw new EventError('Event not found.', 404)
  return { member, wedding, event }
}
function serialize(event: Document, wedding: Document): BuffetData {
  return {
    event: {
      id: event['_id'].toHexString(),
      name: event['name'],
      state: event['state'],
      date: event['date'] || '',
      startTime: event['startTimeTbc'] ? 'Time to be confirmed' : event['startTime'] || '',
      venue: event['venue']?.name || '',
      version: event['version'] ?? 0,
    },
    timeZone: wedding['timeZone'] || 'Asia/Kolkata',
    readOnly: wedding['lifecycle'] === 'ARCHIVED' || event['state'] === 'CANCELLED',
    menu: {
      sections:
        event['buffet']?.enabled === true
          ? (event['buffet'].sections || []).map((s: Document) => ({
              id: s['_id'].toString(),
              title: s['title'],
              dishes: (s['dishes'] || []).map((d: Document) => ({
                id: d['_id'].toString(),
                name: d['name'],
              })),
            }))
          : [],
    },
  }
}
export async function buffetWorkspace(userId: string, eventId: string) {
  const { db } = await weddingDatabase(),
    { event, wedding } = await context(db, userId, eventId)
  return serialize(event, wedding)
}
export async function mutateBuffet(
  userId: string,
  eventId: string,
  action: 'save' | 'remove',
  body: unknown,
  ifMatch: string | null,
  key: string | null,
) {
  if (!key || !/^[a-f0-9-]{36}$/i.test(key))
    throw new EventError('A valid request key is required.')
  if (!ifMatch || !/^"\d+"$/.test(ifMatch) || !Number.isSafeInteger(Number(ifMatch.slice(1, -1))))
    throw new EventError('Reload the latest menu before saving.', 428)
  const version = Number(ifMatch.slice(1, -1)),
    menu = action === 'save' ? validateBuffet(body) : { sections: [] },
    fingerprint = createHash('sha256')
      .update(JSON.stringify({ eventId, action, version, menu }))
      .digest('hex')
  const { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding, event } = await context(db, userId, eventId, session)
      if (wedding['lifecycle'] === 'ARCHIVED' || event['state'] === 'CANCELLED')
        throw new EventError('Archived weddings and cancelled events are read-only.', 403)
      await db
        .collection('weddingMemberships')
        .updateOne({ _id: member._id }, { $inc: { buffetWriteFence: 1 } }, { session })
      await db
        .collection('weddings')
        .updateOne({ _id: wedding._id }, { $inc: { buffetWriteFence: 1 } }, { session })
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'buffetMutationReceipts',
        ),
        receiptId = `${wedding._id}:${userId}:${key}`,
        receipt = await receipts.findOne({ _id: receiptId }, { session })
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw new EventError('This request key was used for another change.', 409)
        return { ok: true }
      }
      if ((event['version'] ?? 0) !== version)
        throw new EventError(
          'Another organiser updated this event or menu. Load the latest menu before saving.',
          409,
        )
      const now = new Date()
      await db
        .collection('events')
        .updateOne(
          { _id: event._id, weddingId: wedding._id },
          {
            $set: {
              buffet: {
                enabled: action === 'save',
                sections: menu.sections.map((s, i) => ({
                  _id: new ObjectId(s.id),
                  title: s.title,
                  position: i,
                  dishes: s.dishes.map((d, j) => ({
                    _id: new ObjectId(d.id),
                    name: d.name,
                    position: j,
                  })),
                })),
              },
              updatedAt: now,
              updatedBy: member['userId'],
            },
            $inc: { version: 1 },
          },
          { session },
        )
      await receipts.insertOne({ _id: receiptId, fingerprint, createdAt: now }, { session })
      return { ok: true }
    })
  } finally {
    await session.endSession()
  }
}
