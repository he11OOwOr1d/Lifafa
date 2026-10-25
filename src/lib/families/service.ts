import { createHash } from 'node:crypto'
import { ObjectId, type Db, type ClientSession, type Document } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import {
  FamilyError,
  validateFamily,
  contactMatches,
  type Family,
  type FamilyData,
  type FamilyInput,
  type FamilyMatch,
} from '@/lib/family-validation'
import { previewCsv, type ImportRow } from './csv'
async function context(db: Db, userId: string, session?: ClientSession) {
  if (!ObjectId.isValid(userId)) throw new FamilyError('Sign in required.', 401)
  const options = session ? { session } : {}
  const member = await db.collection('weddingMemberships').findOne(
    {
      userId: new ObjectId(userId),
      status: 'ACTIVE',
      occupiesActiveSlot: true,
      role: { $in: ['ADMIN', 'ORGANISER'] },
    },
    options,
  )
  if (!member) throw new FamilyError('Active wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne({ _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } }, options)
  if (!wedding) throw new FamilyError('This wedding is unavailable or read-only.', 403)
  return { member, wedding }
}
async function lock(db: Db, member: Document, wedding: Document, session: ClientSession) {
  await db
    .collection('weddingMemberships')
    .updateOne({ _id: member['_id'] }, { $inc: { familyWriteFence: 1 } }, { session })
  await db
    .collection('weddings')
    .updateOne({ _id: wedding['_id'] }, { $inc: { familyWriteFence: 1 } }, { session })
}
function match(row: Document): FamilyMatch {
  return {
    id: row['_id'].toHexString(),
    familyName: row['displayName'],
    contactName: row['contactName'],
    phone: row['phoneE164'],
    email: row['emailCanonical'] || '',
  }
}
function serialize(row: Document, eventIds: string[]): Family {
  return {
    ...match(row),
    tags: row['tags'] || [],
    notes: row['notes'] || '',
    eventIds,
    version: row['version'] ?? 0,
    state: row['state'],
    updatedAt: row['updatedAt'].toISOString(),
  }
}
function familyDoc(input: FamilyInput, userId: ObjectId, now: Date) {
  return {
    displayName: input.familyName,
    normalizedDisplayName: input.familyName.toLowerCase(),
    contactName: input.contactName,
    normalizedContactName: input.contactName.toLowerCase(),
    phoneDisplay: input.phone,
    phoneE164: input.phone,
    email: input.email,
    emailCanonical: input.email,
    tags: input.tags,
    notes: input.notes,
    updatedBy: userId,
    updatedAt: now,
  }
}
export async function familyWorkspace(userId: string): Promise<FamilyData> {
  const { db } = await weddingDatabase()
  const { member, wedding } = await context(db, userId)
  const [rows, assignments, events] = await Promise.all([
    db
      .collection('families')
      .find({ weddingId: wedding['_id'] })
      .sort({ updatedAt: -1, _id: -1 })
      .limit(1000)
      .toArray(),
    db
      .collection('familyEventRsvps')
      .find({ weddingId: wedding['_id'] }, { projection: { familyId: 1, eventId: 1 } })
      .limit(25000)
      .toArray(),
    db
      .collection('events')
      .find({ weddingId: wedding['_id'] }, { projection: { name: 1, state: 1 } })
      .limit(25)
      .toArray(),
  ])
  const links = new Map<string, string[]>()
  for (const a of assignments) {
    const key = a['familyId'].toHexString()
    links.set(key, [...(links.get(key) || []), a['eventId'].toHexString()])
  }
  return {
    families: rows.map((r) => serialize(r, links.get(r._id.toHexString()) || [])),
    events: events.map((e) => ({ id: e._id.toHexString(), name: e['name'], state: e['state'] })),
    role: member['role'],
  }
}
export async function mutateFamily(
  userId: string,
  body: unknown,
  familyId: string | undefined,
  action: 'save' | 'state',
  ifMatch: string | null,
  requestKey: string | null,
) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {},
    id = familyId ?? b['id']
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))
    throw new FamilyError('Invalid family identifier.')
  if (!requestKey || !/^[a-f0-9-]{36}$/i.test(requestKey))
    throw new FamilyError('A valid request key is required.')
  let version: number | undefined
  if (familyId) {
    if (!ifMatch || !/^"\d+"$/.test(ifMatch))
      throw new FamilyError('Refresh the families before making this change.', 428)
    version = Number(ifMatch.slice(1, -1))
    if (!Number.isSafeInteger(version)) throw new FamilyError('Invalid family version.')
  }
  const input = action === 'save' ? validateFamily(body) : null,
    state = b['state']
  if (action === 'state' && (!familyId || !['ACTIVE', 'ARCHIVED'].includes(state as string)))
    throw new FamilyError('Choose a valid family state.')
  const fingerprint = createHash('sha256')
    .update(
      JSON.stringify({
        id,
        action,
        version,
        input,
        state: action === 'state' ? state : null,
        allowDuplicate: b['allowDuplicate'] === true,
      }),
    )
    .digest('hex')
  const { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session)
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'familyMutationReceipts',
        ),
        receiptId = `${wedding['_id']}:${userId}:${requestKey}`,
        receipt = await receipts.findOne({ _id: receiptId }, { session })
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw new FamilyError('This request key was already used for another change.', 409)
        return { ok: true }
      }
      await lock(db, member, wedding, session)
      const families = db.collection('families'),
        scope = { _id: new ObjectId(id), weddingId: wedding['_id'] },
        previous = await families.findOne(scope, { session })
      if (familyId && !previous) throw new FamilyError('Family not found.', 404)
      if (!familyId && previous)
        throw new FamilyError('This family was already saved. Refresh the list.', 409)
      if (previous && version !== (previous['version'] ?? 0))
        throw new FamilyError(
          'This family changed. Close this panel and refresh before editing.',
          409,
        )
      const now = new Date()
      if (action === 'state')
        await families.updateOne(
          scope,
          { $set: { state, updatedAt: now, updatedBy: member['userId'] }, $inc: { version: 1 } },
          { session },
        )
      else {
        if (previous?.['state'] === 'ARCHIVED')
          throw new FamilyError('Restore this family before editing.', 409)
        const i = input!,
          changedContact =
            !previous ||
            previous['phoneE164'] !== i.phone ||
            (previous['emailCanonical'] || '') !== i.email
        if (changedContact && b['allowDuplicate'] !== true) {
          const alternatives = [
            { phoneE164: i.phone },
            ...(i.email ? [{ emailCanonical: i.email }] : []),
          ]
          const matches = await families
            .find(
              { weddingId: wedding['_id'], _id: { $ne: scope._id }, $or: alternatives },
              { session },
            )
            .limit(20)
            .toArray()
          if (matches.length)
            throw new FamilyError(
              'These contact details match existing families. Review before saving separately.',
              409,
              undefined,
              matches.map(match),
            )
        }
        const assignments = db.collection('familyEventRsvps'),
          existing = previous
            ? await assignments
                .find({ weddingId: wedding['_id'], familyId: scope._id }, { session })
                .toArray()
            : []
        if (i.eventIds.length) {
          const events = await db
            .collection('events')
            .find(
              { weddingId: wedding['_id'], _id: { $in: i.eventIds.map((v) => new ObjectId(v)) } },
              { session },
            )
            .toArray()
          if (
            events.length !== i.eventIds.length ||
            events.some(
              (e) =>
                e['state'] === 'CANCELLED' && !existing.some((a) => a['eventId'].equals(e._id)),
            )
          )
            throw new FamilyError(
              'Choose available events from this wedding. Cancelled events cannot be newly assigned.',
              400,
              'eventIds',
            )
        }
        const removed = existing.filter((a) => !i.eventIds.includes(a['eventId'].toHexString()))
        if (removed.some((a) => a['response'] !== 'AWAITING'))
          throw new FamilyError('An event with RSVP history cannot be unassigned.', 409)
        const data = familyDoc(i, member['userId'], now)
        if (previous)
          await families.updateOne(scope, { $set: data, $inc: { version: 1 } }, { session })
        else {
          if ((await families.countDocuments({ weddingId: wedding['_id'] }, { session })) >= 1000)
            throw new FamilyError('A wedding can have up to 1,000 family records.', 409)
          await families.insertOne(
            {
              ...scope,
              ...data,
              state: 'ACTIVE',
              invitationState: 'NOT_SENT',
              version: 0,
              createdAt: now,
              createdBy: member['userId'],
            },
            { session },
          )
        }
        if (removed.length)
          await assignments.deleteMany(
            {
              weddingId: wedding['_id'],
              familyId: scope._id,
              _id: { $in: removed.map((a) => a._id) },
            },
            { session },
          )
        const added = i.eventIds.filter(
          (v) => !existing.some((a) => a['eventId'].toHexString() === v),
        )
        if (added.length)
          await assignments.insertMany(
            added.map((eventId) => ({
              weddingId: wedding['_id'],
              familyId: scope._id,
              eventId: new ObjectId(eventId),
              response: 'AWAITING',
              adults: 0,
              children: 0,
              version: 0,
              largeCount: { flagged: false, threshold: 15 },
              createdAt: now,
              updatedAt: now,
            })),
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
export type FamilyImportPreview = { id: string; rows: ImportRow[]; expiresAt: string }
export type ImportResult = {
  imported: number
  skipped: number
  failed: number
  details: { row: number; state: 'IMPORTED' | 'SKIPPED' | 'FAILED'; message: string }[]
}
export async function createFamilyImport(
  userId: string,
  csv: unknown,
): Promise<FamilyImportPreview> {
  if (typeof csv !== 'string') throw new FamilyError('Select a CSV file.')
  const rows = previewCsv(csv),
    { db } = await weddingDatabase(),
    { wedding } = await context(db, userId),
    existing = (
      await db.collection('families').find({ weddingId: wedding['_id'] }).limit(1000).toArray()
    ).map(match)
  for (const row of rows)
    if (row.input) {
      const matches = contactMatches(row.input, existing)
      if (matches.length)
        row.warnings.push(
          `Matches existing: ${matches
            .slice(0, 4)
            .map((m) => m.familyName)
            .join(', ')}.`,
        )
    }
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000),
    result = await db.collection('familyImports').insertOne({
      weddingId: wedding['_id'],
      userId: new ObjectId(userId),
      rows,
      state: 'PREVIEW',
      expiresAt,
      createdAt: new Date(),
    })
  return { id: result.insertedId.toHexString(), rows, expiresAt: expiresAt.toISOString() }
}
export async function commitFamilyImport(
  userId: string,
  importId: string,
  body: unknown,
): Promise<ImportResult> {
  if (!/^[a-f0-9]{24}$/i.test(importId)) throw new FamilyError('Import not found.', 404)
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {},
    selected = b['rows'],
    allow = b['duplicateRows'] ?? []
  if (
    !Array.isArray(selected) ||
    selected.length > 1000 ||
    selected.some((n) => !Number.isInteger(n)) ||
    new Set(selected).size !== selected.length ||
    !Array.isArray(allow) ||
    allow.length > 1000 ||
    allow.some((n) => !Number.isInteger(n))
  )
    throw new FamilyError('Choose valid CSV rows.')
  const { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session)
      await lock(db, member, wedding, session)
      const imports = db.collection('familyImports'),
        preview = await imports.findOne(
          { _id: new ObjectId(importId), weddingId: wedding['_id'], userId: member['userId'] },
          { session },
        )
      if (!preview || preview['expiresAt'] < new Date())
        throw new FamilyError('This import expired or is unavailable. Upload the CSV again.', 404)
      if (preview['state'] === 'COMPLETED') return preview['result'] as ImportResult
      const rows = preview['rows'] as ImportRow[]
      if (selected.some((n) => !rows.some((r) => r.row === n)))
        throw new FamilyError('Invalid CSV row selection.')
      const families = db.collection('families'),
        existing = (
          await families.find({ weddingId: wedding['_id'] }, { session }).limit(1000).toArray()
        ).map(match),
        documents: Document[] = [],
        details: ImportResult['details'] = [],
        now = new Date()
      for (const row of rows) {
        if (!selected.includes(row.row)) {
          details.push({
            row: row.row,
            state: 'SKIPPED',
            message: row.errors.join(' ') || 'Excluded from import.',
          })
          continue
        }
        if (!row.input) {
          details.push({
            row: row.row,
            state: 'FAILED',
            message: row.errors.join(' ') || 'Invalid row.',
          })
          continue
        }
        const input = validateFamily(row.input),
          duplicate = row.warnings.length > 0 || contactMatches(input, existing).length > 0
        if (duplicate && !allow.includes(row.row)) {
          details.push({
            row: row.row,
            state: 'FAILED',
            message:
              'Possible duplicate. Explicit confirmation is required; upload this row again to review.',
          })
          continue
        }
        if (existing.length >= 1000) {
          details.push({ row: row.row, state: 'FAILED', message: 'Wedding family limit reached.' })
          continue
        }
        const id = new ObjectId()
        documents.push({
          _id: id,
          weddingId: wedding['_id'],
          ...familyDoc(input, member['userId'], now),
          state: 'ACTIVE',
          invitationState: 'NOT_SENT',
          version: 0,
          createdAt: now,
          createdBy: member['userId'],
        })
        existing.push({
          id: id.toHexString(),
          familyName: input.familyName,
          contactName: input.contactName,
          phone: input.phone,
          email: input.email,
        })
        details.push({
          row: row.row,
          state: 'IMPORTED',
          message: 'Family created. Assign events before sharing.',
        })
      }
      if (documents.length) await families.insertMany(documents, { session })
      const result: ImportResult = {
        imported: details.filter((d) => d.state === 'IMPORTED').length,
        skipped: details.filter((d) => d.state === 'SKIPPED').length,
        failed: details.filter((d) => d.state === 'FAILED').length,
        details,
      }
      await imports.updateOne(
        { _id: preview._id },
        { $set: { state: 'COMPLETED', result, committedAt: now } },
        { session },
      )
      return result
    })
  } finally {
    await session.endSession()
  }
}
