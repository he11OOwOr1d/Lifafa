import { createHash } from 'node:crypto'
import { ObjectId, type Db, type Document, type ClientSession } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import { InvitationError } from '@/lib/invitation-validation'
import { invitationTokenHash } from '@/lib/invitations/tokens'
import {
  validateDeadline,
  validateResponses,
  type RsvpResponse,
  type RsvpSettings,
  type GuestRsvp,
  type ManagerRsvp,
} from '@/lib/rsvp-validation'
function settings(w: Document): RsvpSettings {
  return {
    deadline: w['rsvp']?.deadlineDate ?? w['rsvp']?.deadlineAt?.toISOString().slice(0, 10) ?? '',
    closed: w['rsvp']?.state !== 'OPEN' || w['lifecycle'] === 'ARCHIVED',
    version: w['rsvp']?.version ?? 0,
    timeZone: w['timeZone'] || 'Asia/Kolkata',
  }
}
async function manager(db: Db, userId: string, session?: ClientSession) {
  if (!ObjectId.isValid(userId)) throw new InvitationError('Sign in required.', 401)
  const member = await db
    .collection('weddingMemberships')
    .findOne(
      { userId: new ObjectId(userId), status: 'ACTIVE', role: { $in: ['ADMIN', 'ORGANISER'] } },
      { ...(session ? { session } : {}), sort: { occupiesActiveSlot: -1, createdAt: -1 } },
    )
  if (!member) throw new InvitationError('Active wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne(
      { _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE', 'ARCHIVED'] } },
      { ...(session ? { session } : {}) },
    )
  if (!wedding || (wedding['lifecycle'] !== 'ARCHIVED' && member['occupiesActiveSlot'] !== true))
    throw new InvitationError('Wedding unavailable.', 403)
  return { member, wedding }
}
async function guest(db: Db, token: string, session?: ClientSession) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token))
    throw new InvitationError('Invitation currently unavailable.', 404)
  const cap = await db.collection('capabilityTokens').findOne(
    {
      tokenHash: invitationTokenHash(token),
      type: 'FAMILY_INVITATION',
      resourceType: 'FAMILY',
      state: 'ACTIVE',
    },
    { ...(session ? { session } : {}) },
  )
  if (!cap || (cap['expiresAt'] && cap['expiresAt'] <= new Date()))
    throw new InvitationError('Invitation currently unavailable.', 404)
  const wedding = await db.collection('weddings').findOne(
    {
      _id: cap['weddingId'],
      invitationPublished: true,
      lifecycle: { $in: ['ACTIVE', 'ARCHIVED'] },
    },
    { ...(session ? { session } : {}) },
  )
  const family = await db
    .collection('families')
    .findOne(
      { _id: cap['resourceId'], weddingId: cap['weddingId'], state: 'ACTIVE' },
      { ...(session ? { session } : {}) },
    )
  if (!wedding || !family) throw new InvitationError('Invitation currently unavailable.', 404)
  return { cap, wedding, family }
}
async function rows(db: Db, weddingId: ObjectId, familyId?: ObjectId, session?: ClientSession) {
  return db
    .collection('familyEventRsvps')
    .find({ weddingId, ...(familyId ? { familyId } : {}) }, { ...(session ? { session } : {}) })
    .limit(25000)
    .toArray()
}
function responseDto(
  row: Document,
  event: Document,
  people: Map<string, string>,
  guestView = false,
): RsvpResponse {
  return {
    eventId: event['_id'].toHexString(),
    eventName: event['name'],
    eventState: event['state'],
    date: event['date'] || '',
    startTime: event['startTimeTbc'] ? 'Time to be confirmed' : event['startTime'] || '',
    venue: event['venue']?.name || '',
    response: row['response'],
    adults: row['adults'] || 0,
    children: row['children'] || 0,
    message: row['message'] || '',
    version: row['version'] ?? 0,
    source: guestView ? '' : row['source'] || '',
    updatedAt: row['respondedAt']?.toISOString() || null,
    updatedBy: guestView
      ? ''
      : row['updatedBy']
        ? people.get(row['updatedBy'].toString()) || 'Wedding manager'
        : row['source'] === 'ONLINE'
          ? 'Family via private link'
          : '',
    needsReview:
      !guestView && row['largeCount']?.flagged === true && !row['largeCount']?.reviewedAt,
  }
}
export async function guestRsvp(token: string): Promise<GuestRsvp> {
  const { db } = await weddingDatabase(),
    { wedding, family } = await guest(db, token)
  const assignments = await rows(db, wedding._id, family._id)
  const events = await db
    .collection('events')
    .find({
      weddingId: wedding._id,
      _id: { $in: assignments.map((a) => a['eventId']) },
      state: 'PUBLISHED',
    })
    .sort({ position: 1 })
    .limit(25)
    .toArray()
  if (!events.length) throw new InvitationError('Invitation currently unavailable.', 404)
  return {
    settings: settings(wedding),
    responses: events.map((e) =>
      responseDto(
        assignments.find((a) => a['eventId'].equals(e._id))!,
        e,
        new Map(),
        true,
      ),
    ),
  }
}
export async function rsvpWorkspace(userId: string): Promise<ManagerRsvp> {
  const { db } = await weddingDatabase(),
    { member, wedding } = await manager(db, userId)
  const [families, assignments, events, members] = await Promise.all([
    db
      .collection('families')
      .find({ weddingId: wedding._id })
      .sort({ normalizedDisplayName: 1 })
      .limit(1000)
      .toArray(),
    rows(db, wedding._id),
    db
      .collection('events')
      .find({ weddingId: wedding._id })
      .sort({ position: 1 })
      .limit(25)
      .toArray(),
    db.collection('weddingMemberships').find({ weddingId: wedding._id }).limit(100).toArray(),
  ])
  const users = await db
      .collection('users')
      .find({ _id: { $in: members.map((m) => m['userId']) } }, { projection: { name: 1 } })
      .limit(100)
      .toArray(),
    people = new Map(users.map((u) => [u._id.toHexString(), u['name'] || 'Wedding manager']))
  const eventMap = new Map(events.map((e) => [e._id.toHexString(), e]))
  const familyRows = new Map<string, Document[]>()
  for (const row of assignments) {
    const key = row['familyId'].toHexString()
    const list = familyRows.get(key) || []
    list.push(row)
    familyRows.set(key, list)
  }
  return {
    settings: settings(wedding),
    role: member['role'],
    readOnly: wedding['lifecycle'] === 'ARCHIVED',
    events: events.map((e) => ({ id: e._id.toHexString(), name: e['name'], state: e['state'] })),
    families: families.map((f) => ({
      id: f._id.toHexString(),
      name: f['displayName'],
      contact: f['contactName'],
      phone: f['phoneE164'],
      notes: f['notes'] || '',
      state: f['state'],
      responses: (familyRows.get(f._id.toHexString()) || [])
        .filter((a) => eventMap.has(a['eventId'].toHexString()))
        .map((a) => responseDto(a, eventMap.get(a['eventId'].toHexString())!, people)),
    })),
  }
}
// All writes touch shared wedding/family records so closure, link rotation, archive,
// assignment changes and event cancellation serialize with submissions.
export async function mutateRsvp(
  actor: { userId: string } | { token: string },
  body: unknown,
  key: string | null,
  ifMatch: string | null,
) {
  if (!key || !/^[a-f0-9-]{36}$/i.test(key))
    throw new InvitationError('A valid request key is required.')
  const b = (body || {}) as Record<string, unknown>,
    action = b['action'] || 'respond',
    online = 'token' in actor
  if (
    !['respond', 'review', 'settings'].includes(action as string) ||
    (online && action !== 'respond')
  )
    throw new InvitationError('Invalid action.')
  const input = action === 'respond' ? validateResponses(body) : null
  if (
    !online &&
    action !== 'settings' &&
    (typeof b['familyId'] !== 'string' || !/^[a-f0-9]{24}$/i.test(b['familyId']))
  )
    throw new InvitationError('Choose a valid family.')
  const source = online ? 'ONLINE' : b['source']
  if (action === 'respond' && !['ONLINE', 'PHONE', 'WHATSAPP', 'MANUAL'].includes(source as string))
    throw new InvitationError('Choose Phone, WhatsApp, or Manual as the response source.')
  if (!online && source === 'ONLINE')
    throw new InvitationError('Online is reserved for guest submissions.')
  const deadline = action === 'settings' ? validateDeadline(b['deadline']) : ''
  if (
    action === 'settings' &&
    (typeof b['closed'] !== 'boolean' || !ifMatch || !/^"\d+"$/.test(ifMatch))
  )
    throw new InvitationError('Reload RSVP settings before saving.', 428)
  if (
    action === 'review' &&
    (typeof b['eventId'] !== 'string' ||
      !/^[a-f0-9]{24}$/i.test(b['eventId']) ||
      !Number.isSafeInteger(b['version']))
  )
    throw new InvitationError('Choose a valid response to review.')
  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ action, input, body: b, ifMatch }))
    .digest('hex')
  const { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const m = !online ? await manager(db, actor.userId, session) : null,
        g = online ? await guest(db, actor.token, session) : null,
        wedding = m?.wedding || g!.wedding
      if (wedding['lifecycle'] === 'ARCHIVED')
        throw new InvitationError('This wedding is archived and read-only.', 403)
      if (g && settings(wedding).closed)
        throw new InvitationError(
          'RSVP responses are currently closed. Please contact the hosts if your plans change.',
          409,
        )
      const family =
        action === 'settings'
          ? null
          : g?.family ||
            (await db.collection('families').findOne(
              {
                _id: new ObjectId(b['familyId'] as string),
                weddingId: wedding._id,
                state: 'ACTIVE',
              },
              { session },
            ))
      if (action !== 'settings' && !family) throw new InvitationError('Family unavailable.', 404)
      if (m)
        await db
          .collection('weddingMemberships')
          .updateOne({ _id: m.member._id }, { $inc: { rsvpWriteFence: 1 } }, { session })
      await db
        .collection('weddings')
        .updateOne({ _id: wedding._id }, { $inc: { rsvpWriteFence: 1 } }, { session })
      if (family)
        await db
          .collection('families')
          .updateOne({ _id: family._id }, { $inc: { rsvpWriteFence: 1 } }, { session })
      if (g)
        await db
          .collection('capabilityTokens')
          .updateOne({ _id: g.cap._id }, { $inc: { rsvpWriteFence: 1 } }, { session })
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'rsvpMutationReceipts',
        ),
        receiptId = `${wedding._id}:${online ? `guest:${family!._id}` : actor.userId}:${key}`,
        receipt = await receipts.findOne({ _id: receiptId }, { session })
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw new InvitationError('This request key was used for another change.', 409)
        return { ok: true }
      }
      const now = new Date()
      if (action === 'settings') {
        if (Number(ifMatch!.slice(1, -1)) !== (wedding['rsvp']?.version ?? 0))
          throw new InvitationError('RSVP settings changed. Reload the latest settings.', 409)
        if (b['closed'] !== (wedding['rsvp']?.state !== 'OPEN') && m!.member['role'] !== 'ADMIN')
          throw new InvitationError('Only Admins can close or reopen guest RSVP.', 403)
        await db.collection('weddings').updateOne(
          { _id: wedding._id },
          {
            $set: {
              'rsvp.deadlineDate': deadline,
              'rsvp.state': b['closed'] ? 'CLOSED' : 'OPEN',
              'rsvp.updatedAt': now,
              'rsvp.updatedBy': m!.member['userId'],
              ...(b['closed'] !== (wedding['rsvp']?.state !== 'OPEN')
                ? {
                    'rsvp.closedAt': b['closed'] ? now : null,
                    'rsvp.closedBy': b['closed'] ? m!.member['userId'] : null,
                  }
                : {}),
            },
            $inc: { 'rsvp.version': 1 },
          },
          { session },
        )
      } else {
        const assignments = await rows(db, wedding._id, family!._id, session)
        const entries =
          action === 'review'
            ? [{ eventId: b['eventId'] as string, version: b['version'] as number }]
            : input!
        for (const entry of entries) {
          const row = assignments.find(
            (a) => a['eventId'].toHexString() === entry.eventId.toLowerCase(),
          )
          if (!row)
            throw new InvitationError(
              'This event is no longer assigned to the family. Reload the latest response.',
              409,
            )
          const event = await db
            .collection('events')
            .findOne({ _id: row['eventId'], weddingId: wedding._id }, { session })
          if (
            !event ||
            event['state'] === 'CANCELLED' ||
            (online && event['state'] !== 'PUBLISHED')
          )
            throw new InvitationError(
              'This event is unavailable for responses. Reload the invitation.',
              409,
            )
          if ((row['version'] ?? 0) !== entry.version)
            throw new InvitationError(
              'This response was modified elsewhere. Load the latest counts before editing again.',
              409,
            )
          await db
            .collection('events')
            .updateOne({ _id: event._id }, { $inc: { rsvpWriteFence: 1 } }, { session })
          if (action === 'review') {
            if (!row['largeCount']?.flagged)
              throw new InvitationError('This response does not need large-count review.', 409)
            await db.collection('familyEventRsvps').updateOne(
              { _id: row._id },
              {
                $set: {
                  'largeCount.reviewedAt': now,
                  'largeCount.reviewedBy': m!.member['userId'],
                },
                $inc: { version: 1 },
              },
              { session },
            )
          } else {
            const value = input!.find((r) => r.eventId === entry.eventId)!
            if (
              row['response'] === 'ATTENDING' &&
              value.response === 'DECLINED' &&
              !value.confirmDecline
            )
              throw new InvitationError(
                'Confirm that declining sets this event’s guest counts to zero.',
                422,
              )
            await db.collection('familyEventRsvps').updateOne(
              { _id: row._id },
              {
                $set: {
                  response: value.response,
                  adults: value.adults,
                  children: value.children,
                  message: value.message,
                  source,
                  updatedBy: online ? null : m!.member['userId'],
                  respondedAt: now,
                  updatedAt: now,
                  largeCount: {
                    flagged: value.adults + value.children >= 15,
                    threshold: 15,
                    reviewedAt: null,
                    reviewedBy: null,
                  },
                },
                $inc: { version: 1 },
              },
              { session },
            )
          }
        }
      }
      await receipts.insertOne({ _id: receiptId, fingerprint, createdAt: now }, { session })
      return { ok: true }
    })
  } finally {
    await session.endSession()
  }
}
