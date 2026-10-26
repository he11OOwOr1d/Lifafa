import { createHash } from 'node:crypto'
import { ObjectId, type Db, type ClientSession, type Document } from 'mongodb'
import { validateWedding } from '@/lib/wedding-validation'
import { guestBuffet } from '@/lib/buffet-validation'
import { weddingDatabase } from '@/lib/weddings'
import {
  defaultInvitation,
  validateInvitation,
  invitationReady,
  canPublish,
  InvitationError,
  type GuestInvitation,
  type GuestEvent,
  type InvitationWorkspaceData,
} from '@/lib/invitation-validation'
import {
  deriveInvitationToken,
  newTokenNonce,
  invitationTokenHash,
  tokenMatchesHash,
} from './tokens'
async function context(db: Db, userId: string, session?: ClientSession) {
  if (!ObjectId.isValid(userId)) throw new InvitationError('Sign in required.', 401)
  const options = session ? { session } : {},
    member = await db.collection('weddingMemberships').findOne(
      {
        userId: new ObjectId(userId),
        status: 'ACTIVE',
        occupiesActiveSlot: true,
        role: { $in: ['ADMIN', 'ORGANISER'] },
      },
      options,
    )
  if (!member) throw new InvitationError('Active wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne({ _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } }, options)
  if (!wedding) throw new InvitationError('This wedding is unavailable or read-only.', 403)
  return { member, wedding }
}
async function lock(db: Db, member: Document, wedding: Document, session: ClientSession) {
  await db
    .collection('weddingMemberships')
    .updateOne({ _id: member['_id'] }, { $inc: { invitationWriteFence: 1 } }, { session })
  await db
    .collection('weddings')
    .updateOne({ _id: wedding['_id'] }, { $inc: { invitationWriteFence: 1 } }, { session })
}
function guestEvent(e: Document): GuestEvent {
  const buffet = guestBuffet(e['buffet'])
  return {
    ...(buffet ? { buffet } : {}),
    name: e['name'],
    description: e['description'] || '',
    date: e['date'] || '',
    startTime: e['startTime'] || '',
    startTimeTbc: e['startTimeTbc'] === true,
    endDate: e['endDate'] || '',
    endTime: e['endTime'] || '',
    venue: {
      name: e['venue']?.name || '',
      address: e['venue']?.address || '',
      landmark: e['venue']?.landmark || '',
      mapUrl: e['venue']?.mapUrl || '',
    },
    dressCode: e['dressCode'] || '',
  }
}
function guestDto(w: Document, events: Document[], familyName = ''): GuestInvitation {
  return {
    heading: w['invitation']?.heading ?? defaultInvitation.heading,
    message: w['invitation']?.message ?? defaultInvitation.message,
    theme: w['invitation']?.theme ?? defaultInvitation.theme,
    contactName: w['invitation']?.contactName ?? '',
    contactPhone: w['invitation']?.contactPhone ?? '',
    brideName: w['couple']?.brideName || '',
    groomName: w['couple']?.groomName || '',
    date: w['startDate']?.toISOString().slice(0, 10) || '',
    city: w['primaryCity']?.displayName || '',
    timeZone: w['timeZone'] || 'Asia/Kolkata',
    familyName,
    events: events.map(guestEvent),
    cover: w['invitationCover'] || null,
  }
}
export async function invitationWorkspace(userId: string): Promise<InvitationWorkspaceData> {
  const { db } = await weddingDatabase(),
    { member, wedding } = await context(db, userId),
    [events, families, assignments, links] = await Promise.all([
      db
        .collection('events')
        .find({ weddingId: wedding._id })
        .sort({ position: 1 })
        .limit(25)
        .toArray(),
      db
        .collection('families')
        .find({ weddingId: wedding._id })
        .sort({ normalizedDisplayName: 1 })
        .limit(1000)
        .toArray(),
      db
        .collection('familyEventRsvps')
        .find({ weddingId: wedding._id }, { projection: { familyId: 1, eventId: 1 } })
        .limit(25000)
        .toArray(),
      db
        .collection('capabilityTokens')
        .find({ weddingId: wedding._id, type: 'FAMILY_INVITATION', state: 'ACTIVE' })
        .limit(1000)
        .toArray(),
    ])
  const published = events.filter((e) => e['state'] === 'PUBLISHED')
  return {
    input: wedding['invitation'] || defaultInvitation,
    cover: wedding['invitationCover'] || null,
    version: wedding['invitationVersion'] ?? 0,
    published: wedding['invitationPublished'] === true,
    role: member['role'],
    readiness: invitationReady(
      {
        couple: wedding['couple'],
        startDate: wedding['startDate'],
        primaryCity: wedding['primaryCity'],
      },
      published.length,
    ),
    general: guestDto(wedding, published),
    families: families.map((f) => {
      const ids = assignments
          .filter((a) => a['familyId'].equals(f._id))
          .map((a) => a['eventId'].toHexString()),
        link = links.find((l) => l['resourceId'].equals(f._id))
      return {
        id: f._id.toHexString(),
        name: f['displayName'],
        contactName: f['contactName'],
        state: f['state'],
        events: events
          .filter((e) => ids.includes(e._id.toHexString()))
          .map((e) => ({ name: e['name'], state: e['state'] })),
        linkState: link ? 'ACTIVE' : f['invitationLinkState'] || 'NOT_GENERATED',
        linkVersion: f['invitationLinkVersion'] ?? 0,
        markedSentAt: f['lastMarkedSentAt']?.toISOString() ?? null,
      }
    }),
  }
}
export async function previewInvitation(userId: string, familyId?: string) {
  const { db } = await weddingDatabase(),
    { wedding } = await context(db, userId)
  let familyName = '',
    ids: ObjectId[] | null = null
  if (familyId) {
    if (!ObjectId.isValid(familyId)) throw new InvitationError('Family not found.', 404)
    const family = await db
      .collection('families')
      .findOne({ _id: new ObjectId(familyId), weddingId: wedding._id })
    if (!family) throw new InvitationError('Family not found.', 404)
    familyName = family['displayName']
    ids = (
      await db
        .collection('familyEventRsvps')
        .find({ weddingId: wedding._id, familyId: family._id }, { projection: { eventId: 1 } })
        .limit(25)
        .toArray()
    ).map((a) => a['eventId'])
  }
  const events = await db
    .collection('events')
    .find({ weddingId: wedding._id, state: 'PUBLISHED', ...(ids ? { _id: { $in: ids } } : {}) })
    .sort({ position: 1 })
    .limit(25)
    .toArray()
  return guestDto(wedding, events, familyName)
}
function editVersion(header: string | null) {
  if (!header || !/^"\d+"$/.test(header))
    throw new InvitationError('Refresh before making this change.', 428)
  const version = Number(header.slice(1, -1))
  if (!Number.isSafeInteger(version)) throw new InvitationError('Invalid version.')
  return version
}
export async function mutateInvitation(
  userId: string,
  action: 'save' | 'publish' | 'cover' | 'profile',
  body: unknown,
  ifMatch: string | null,
  requestKey: string | null,
) {
  const version = editVersion(ifMatch)
  if (!requestKey || !/^[a-f0-9-]{36}$/i.test(requestKey))
    throw new InvitationError('A valid request key is required.')
  const weddingInput =
    action === 'profile'
      ? validateWedding({
          ...(body as Record<string, unknown>),
          title: 'Wedding',
          dateUndecided: false,
        })
      : null
  if (weddingInput && (!weddingInput.value || !weddingInput.value.city))
    throw new InvitationError(
      Object.values(weddingInput.errors)[0] || 'Add your wedding city and date.',
    )
  const input = action === 'save' ? validateInvitation(body) : null,
    cover = action === 'cover' ? (body as string | null) : null,
    fingerprint = createHash('sha256')
      .update(JSON.stringify({ action, version, input, cover, profile: weddingInput?.value }))
      .digest('hex'),
    { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session)
      if ((action === 'publish' || action === 'profile') && member['role'] !== 'ADMIN')
        throw new InvitationError(
          action === 'profile'
            ? 'Only Admins can edit wedding details.'
            : 'Only Admins can publish the invitation.',
          403,
        )
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'invitationMutationReceipts',
        ),
        receiptId = `${wedding._id}:${userId}:${requestKey}`,
        prior = await receipts.findOne({ _id: receiptId }, { session })
      if (prior) {
        if (prior.fingerprint !== fingerprint)
          throw new InvitationError('This request key was used for another change.', 409)
        return { ok: true }
      }
      await lock(db, member, wedding, session)
      if (version !== (wedding['invitationVersion'] ?? 0))
        throw new InvitationError('The invitation changed. Refresh before saving again.', 409)
      if (action === 'publish') {
        const count = await db
          .collection('events')
          .countDocuments({ weddingId: wedding._id, state: 'PUBLISHED' }, { session })
        if (
          !canPublish(
            invitationReady(
              {
                couple: wedding['couple'],
                startDate: wedding['startDate'],
                primaryCity: wedding['primaryCity'],
              },
              count,
            ),
          )
        )
          throw new InvitationError(
            'Save couple names, wedding date and city, and publish at least one event before publishing.',
            400,
          )
      }
      const values =
        action === 'save'
          ? { invitation: input }
          : action === 'cover'
            ? { invitationCover: cover }
            : action === 'profile'
              ? {
                  couple: {
                    brideName: weddingInput!.value!.brideName,
                    groomName: weddingInput!.value!.groomName,
                  },
                  startDate: new Date(weddingInput!.value!.weddingDate!),
                  primaryCity: { displayName: weddingInput!.value!.city },
                }
              : { invitationPublished: true, lifecycle: 'ACTIVE' }
      await db.collection('weddings').updateOne(
        { _id: wedding._id },
        {
          $set: {
            ...values,
            invitationUpdatedAt: new Date(),
            invitationUpdatedBy: member['userId'],
          },
          $inc: { invitationVersion: 1 },
        },
        { session },
      )
      await receipts.insertOne({ _id: receiptId, fingerprint, createdAt: new Date() }, { session })
      return { ok: true }
    })
  } finally {
    await session.endSession()
  }
}
export type FamilyLink = {
  state: string
  version: number
  urlToken: string | null
  keyChanged: boolean
  eligible: boolean
  reason: string
  markedSentAt: string | null
}
async function eligible(db: Db, wedding: Document, family: Document, session?: ClientSession) {
  if (wedding['invitationPublished'] !== true)
    return 'Publish the invitation before generating family links.'
  if (family['state'] !== 'ACTIVE') return 'Restore this family before sharing.'
  const options = session ? { session } : {},
    assignments = await db
      .collection('familyEventRsvps')
      .find({ weddingId: wedding['_id'], familyId: family['_id'] }, options)
      .limit(25)
      .toArray(),
    count = await db.collection('events').countDocuments(
      {
        weddingId: wedding['_id'],
        _id: { $in: assignments.map((a) => a['eventId']) },
        state: 'PUBLISHED',
      },
      options,
    )
  return count ? '' : 'Assign at least one published event to this family before sharing.'
}
export async function familyLink(userId: string, familyId: string): Promise<FamilyLink> {
  if (!ObjectId.isValid(familyId)) throw new InvitationError('Family not found.', 404)
  const { db } = await weddingDatabase(),
    { wedding } = await context(db, userId),
    family = await db
      .collection('families')
      .findOne({ _id: new ObjectId(familyId), weddingId: wedding._id })
  if (!family) throw new InvitationError('Family not found.', 404)
  const reason = await eligible(db, wedding, family),
    cap = await db.collection('capabilityTokens').findOne({
      weddingId: wedding._id,
      resourceId: family._id,
      resourceType: 'FAMILY',
      type: 'FAMILY_INVITATION',
      state: 'ACTIVE',
    })
  let token: string | null = null,
    keyChanged = false
  if (cap && !reason) {
    const derived = deriveInvitationToken(
      cap._id.toHexString(),
      cap['nonce'],
      wedding._id.toHexString(),
      family._id.toHexString(),
    )
    if (tokenMatchesHash(derived, cap['tokenHash'])) token = derived
    else keyChanged = true
  }
  return {
    state: cap ? 'ACTIVE' : family['invitationLinkState'] || 'NOT_GENERATED',
    version: family['invitationLinkVersion'] ?? 0,
    urlToken: token,
    keyChanged,
    eligible: !reason,
    reason,
    markedSentAt: family['lastMarkedSentAt']?.toISOString() ?? null,
  }
}
export async function mutateFamilyLink(
  userId: string,
  familyId: string,
  action: unknown,
  ifMatch: string | null,
  requestKey: string | null,
) {
  if (!/^[a-f0-9]{24}$/i.test(familyId)) throw new InvitationError('Family not found.', 404)
  if (!['generate', 'rotate', 'revoke', 'mark-sent'].includes(action as string))
    throw new InvitationError('Invalid invitation action.')
  const version = editVersion(ifMatch)
  if (!requestKey || !/^[a-f0-9-]{36}$/i.test(requestKey))
    throw new InvitationError('A valid request key is required.')
  const { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session),
        scope = { _id: new ObjectId(familyId), weddingId: wedding._id },
        family = await db.collection('families').findOne(scope, { session })
      if (!family) throw new InvitationError('Family not found.', 404)
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'invitationMutationReceipts',
        ),
        receiptId = `${wedding._id}:${userId}:${requestKey}`,
        fingerprint = createHash('sha256')
          .update(JSON.stringify({ familyId, action, version }))
          .digest('hex'),
        prior = await receipts.findOne({ _id: receiptId }, { session })
      if (prior) {
        if (prior.fingerprint !== fingerprint)
          throw new InvitationError('This request key was used for another change.', 409)
        return { ok: true }
      }
      await lock(db, member, wedding, session)
      await db
        .collection('families')
        .updateOne(scope, { $inc: { invitationWriteFence: 1 } }, { session })
      if (version !== (family['invitationLinkVersion'] ?? 0))
        throw new InvitationError('This link changed. Refresh before trying again.', 409)
      const capabilities = db.collection('capabilityTokens'),
        activeScope = {
          weddingId: wedding._id,
          resourceId: family._id,
          resourceType: 'FAMILY',
          type: 'FAMILY_INVITATION',
          state: 'ACTIVE',
        },
        old = await capabilities.findOne(activeScope, { session }),
        now = new Date()
      if (action !== 'revoke') {
        const reason = await eligible(db, wedding, family, session)
        if (reason) throw new InvitationError(reason, 409)
      }
      if (action === 'generate' && old)
        throw new InvitationError('This family already has an active link.', 409)
      if (['rotate', 'mark-sent'].includes(action as string) && !old)
        throw new InvitationError('Generate a private link first.', 409)
      if (action === 'mark-sent')
        await db.collection('families').updateOne(
          scope,
          {
            $set: {
              lastMarkedSentAt: now,
              invitationState: 'SENT',
              updatedBy: member['userId'],
              updatedAt: now,
            },
            $inc: { invitationLinkVersion: 1 },
          },
          { session },
        )
      else {
        await capabilities.updateMany(
          activeScope,
          {
            $set: {
              state: action === 'revoke' ? 'REVOKED' : 'ROTATED',
              revokedAt: now,
              revokedBy: member['userId'],
              updatedAt: now,
            },
          },
          { session },
        )
        if (action !== 'revoke') {
          const id = new ObjectId(),
            nonce = newTokenNonce(),
            token = deriveInvitationToken(
              id.toHexString(),
              nonce,
              wedding._id.toHexString(),
              family._id.toHexString(),
            )
          await capabilities.insertOne(
            {
              _id: id,
              weddingId: wedding._id,
              type: 'FAMILY_INVITATION',
              resourceType: 'FAMILY',
              resourceId: family._id,
              nonce,
              tokenHash: invitationTokenHash(token),
              tokenFingerprint: invitationTokenHash(token).slice(0, 12),
              state: 'ACTIVE',
              ...(old ? { rotatedFromId: old._id } : {}),
              createdBy: member['userId'],
              createdAt: now,
              updatedAt: now,
            },
            { session },
          )
        }
        await db.collection('families').updateOne(
          scope,
          {
            $set: {
              invitationLinkState: action === 'revoke' ? 'REVOKED' : 'ACTIVE',
              lastMarkedSentAt: null,
              invitationState: 'NOT_SENT',
              updatedAt: now,
              updatedBy: member['userId'],
            },
            $inc: { invitationLinkVersion: 1 },
          },
          { session },
        )
      }
      await receipts.insertOne({ _id: receiptId, fingerprint, createdAt: now }, { session })
      return { ok: true }
    })
  } finally {
    await session.endSession()
  }
}
export async function guestInvitation(token: string): Promise<GuestInvitation | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null
  const { db } = await weddingDatabase(),
    cap = await db.collection('capabilityTokens').findOne({
      tokenHash: invitationTokenHash(token),
      type: 'FAMILY_INVITATION',
      resourceType: 'FAMILY',
      state: 'ACTIVE',
    })
  if (!cap || (cap['expiresAt'] && cap['expiresAt'] < new Date())) return null
  const [wedding, family] = await Promise.all([
    db.collection('weddings').findOne({
      _id: cap['weddingId'],
      lifecycle: { $in: ['ACTIVE', 'ARCHIVED'] },
      invitationPublished: true,
    }),
    db
      .collection('families')
      .findOne({ _id: cap['resourceId'], weddingId: cap['weddingId'], state: 'ACTIVE' }),
  ])
  if (!wedding || !family) return null
  const assignments = await db
      .collection('familyEventRsvps')
      .find({ weddingId: wedding._id, familyId: family._id }, { projection: { eventId: 1 } })
      .limit(25)
      .toArray(),
    events = await db
      .collection('events')
      .find({
        weddingId: wedding._id,
        _id: { $in: assignments.map((a) => a['eventId']) },
        state: 'PUBLISHED',
      })
      .sort({ position: 1 })
      .limit(25)
      .toArray()
  if (!events.length) return null
  return guestDto(wedding, events, family['displayName'])
}
