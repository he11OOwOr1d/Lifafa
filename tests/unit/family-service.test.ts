// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { ObjectId, type Document } from 'mongodb'
const mocks = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
import { mutateFamily, commitFamilyImport } from '@/lib/families/service'
const uid = new ObjectId(),
  wid = new ObjectId(),
  mid = new ObjectId(),
  fid = new ObjectId(),
  eid = new ObjectId(),
  iid = new ObjectId(),
  key = '00000000-0000-4000-8000-000000000001'
let member: Document | null,
  wedding: Document | null,
  previous: Document | null,
  receipt: Document | null,
  events: Document[],
  assignments: Document[],
  matches: Document[],
  preview: Document | null
const insert = vi.fn(),
  write = vi.fn(),
  count = vi.fn(),
  assignmentInsert = vi.fn(),
  assignmentDelete = vi.fn(),
  bulkInsert = vi.fn(),
  importWrite = vi.fn()
const input = {
  id: fid.toHexString(),
  familyName: 'The Sharma Family',
  contactName: 'Neha',
  phone: '+919876543210',
  eventIds: [],
}
beforeEach(() => {
  vi.clearAllMocks()
  member = { _id: mid, userId: uid, weddingId: wid, role: 'ORGANISER' }
  wedding = { _id: wid }
  previous = null
  receipt = null
  events = []
  assignments = []
  matches = []
  preview = null
  count.mockResolvedValue(0)
  const cursor = (rows: Document[]) => ({
    limit: () => ({ toArray: async () => rows }),
    toArray: async () => rows,
  })
  const session = { withTransaction: async (fn: () => unknown) => fn(), endSession: vi.fn() }
  mocks.database.mockResolvedValue({
    client: { startSession: () => session },
    db: {
      collection: (name: string) =>
        name === 'weddingMemberships'
          ? { findOne: async () => member, updateOne: vi.fn() }
          : name === 'weddings'
            ? { findOne: async () => wedding, updateOne: vi.fn() }
            : name === 'familyMutationReceipts'
              ? {
                  findOne: async () => receipt,
                  insertOne: async (doc: Document) => {
                    receipt = doc
                  },
                }
              : name === 'events'
                ? {
                    find: (scope: Document) => {
                      expect(scope['weddingId']).toEqual(wid)
                      return cursor(events)
                    },
                  }
                : name === 'familyEventRsvps'
                  ? {
                      find: () => cursor(assignments),
                      insertMany: assignmentInsert,
                      deleteMany: assignmentDelete,
                    }
                  : name === 'familyImports'
                    ? {
                        findOne: async (scope: Document) => {
                          expect(scope['weddingId']).toEqual(wid)
                          expect(scope['userId']).toEqual(uid)
                          return preview
                        },
                        updateOne: importWrite,
                      }
                    : {
                        findOne: async (scope: Document) => {
                          expect(scope['weddingId']).toEqual(wid)
                          return previous
                        },
                        find: () => cursor(matches),
                        insertOne: insert,
                        updateOne: write,
                        insertMany: bulkInsert,
                        countDocuments: count,
                      },
    },
  })
})
describe('family mutation boundaries', () => {
  it('requires active membership and a writable wedding', async () => {
    member = null
    await expect(
      mutateFamily(uid.toHexString(), input, undefined, 'save', null, key),
    ).rejects.toMatchObject({ status: 403 })
    member = { _id: mid, userId: uid, weddingId: wid }
    wedding = null
    await expect(
      mutateFamily(uid.toHexString(), input, undefined, 'save', null, key),
    ).rejects.toMatchObject({ status: 403 })
  })
  it('allows audited Organiser saves without recording any attendance', async () => {
    await mutateFamily(uid.toHexString(), input, undefined, 'save', null, key)
    expect(insert.mock.calls[0]?.[0]).toMatchObject({
      weddingId: wid,
      displayName: input.familyName,
      createdBy: uid,
      invitationState: 'NOT_SENT',
    })
    expect(assignmentInsert).not.toHaveBeenCalled()
  })
  it('warns on duplicates and saves separately only after explicit confirmation', async () => {
    matches = [
      { _id: new ObjectId(), displayName: 'Existing', contactName: 'Neha', phoneE164: input.phone },
    ]
    await expect(
      mutateFamily(uid.toHexString(), input, undefined, 'save', null, key),
    ).rejects.toMatchObject({ status: 409, duplicates: [{ familyName: 'Existing' }] })
    expect(insert).not.toHaveBeenCalled()
    await mutateFamily(
      uid.toHexString(),
      { ...input, allowDuplicate: true },
      undefined,
      'save',
      null,
      key,
    )
    expect(insert).toHaveBeenCalledTimes(1)
  })
  it('validates event ownership and cancelled-event assignments', async () => {
    await expect(
      mutateFamily(
        uid.toHexString(),
        { ...input, eventIds: [eid.toHexString()] },
        undefined,
        'save',
        null,
        key,
      ),
    ).rejects.toMatchObject({ field: 'eventIds' })
    events = [{ _id: eid, state: 'CANCELLED' }]
    await expect(
      mutateFamily(
        uid.toHexString(),
        { ...input, eventIds: [eid.toHexString()] },
        undefined,
        'save',
        null,
        key,
      ),
    ).rejects.toMatchObject({ field: 'eventIds' })
  })
  it('creates draft-event assignments with zero counts and awaiting response', async () => {
    events = [{ _id: eid, state: 'DRAFT' }]
    await mutateFamily(
      uid.toHexString(),
      { ...input, eventIds: [eid.toHexString()] },
      undefined,
      'save',
      null,
      key,
    )
    expect(assignmentInsert.mock.calls[0]?.[0][0]).toMatchObject({
      weddingId: wid,
      familyId: fid,
      eventId: eid,
      response: 'AWAITING',
      adults: 0,
      children: 0,
    })
  })
  it('preserves assignments on archive and rejects stale/foreign IDs', async () => {
    await expect(
      mutateFamily(
        uid.toHexString(),
        { state: 'ARCHIVED' },
        fid.toHexString(),
        'state',
        '"0"',
        key,
      ),
    ).rejects.toMatchObject({ status: 404 })
    previous = { _id: fid, version: 1 }
    await expect(
      mutateFamily(uid.toHexString(), input, fid.toHexString(), 'save', '"0"', key),
    ).rejects.toMatchObject({ status: 409 })
    previous = { _id: fid, version: 0 }
    await mutateFamily(
      uid.toHexString(),
      { state: 'ARCHIVED' },
      fid.toHexString(),
      'state',
      '"0"',
      key,
    )
    expect(assignmentDelete).not.toHaveBeenCalled()
    expect(write.mock.calls[0]?.[1].$set.state).toBe('ARCHIVED')
  })
  it('replays an identical mutation without a second insert', async () => {
    await mutateFamily(uid.toHexString(), input, undefined, 'save', null, key)
    await mutateFamily(uid.toHexString(), input, undefined, 'save', null, key)
    expect(insert).toHaveBeenCalledTimes(1)
  })
  it('enforces the 1,000-family limit', async () => {
    count.mockResolvedValue(1000)
    await expect(
      mutateFamily(uid.toHexString(), input, undefined, 'save', null, key),
    ).rejects.toThrow('1,000')
  })
  it('preserves RSVP history when an event is removed', async () => {
    previous = { _id: fid, version: 0, state: 'ACTIVE', phoneE164: input.phone }
    assignments = [{ _id: new ObjectId(), eventId: eid, response: 'ATTENDING' }]
    await expect(
      mutateFamily(uid.toHexString(), input, fid.toHexString(), 'save', '"0"', key),
    ).rejects.toThrow('RSVP history')
  })
})
describe('CSV commit safety', () => {
  it('rechecks duplicates at commit and reports row failures without overwriting', async () => {
    preview = {
      _id: iid,
      expiresAt: new Date(Date.now() + 60000),
      state: 'PREVIEW',
      rows: [
        { row: 2, input: { ...input, email: '', tags: [], notes: '' }, warnings: [], errors: [] },
      ],
    }
    matches = [
      { _id: new ObjectId(), displayName: 'Existing', contactName: 'Neha', phoneE164: input.phone },
    ]
    const result = await commitFamilyImport(uid.toHexString(), iid.toHexString(), {
      rows: [2],
      duplicateRows: [],
    })
    expect(result).toMatchObject({ imported: 0, failed: 1, skipped: 0 })
    expect(bulkInsert).not.toHaveBeenCalled()
    // A new upload produces a fresh preview after reviewing the failed row.
    preview = { ...preview!, _id: new ObjectId(), state: 'PREVIEW' }
    const confirmed = await commitFamilyImport(uid.toHexString(), iid.toHexString(), {
      rows: [2],
      duplicateRows: [2],
    })
    expect(confirmed.imported).toBe(1)
  })
  it('returns stored results on retry and rejects expired previews', async () => {
    preview = {
      _id: iid,
      expiresAt: new Date(Date.now() + 60000),
      state: 'COMPLETED',
      result: { imported: 1, skipped: 0, failed: 0, details: [] },
    }
    expect(
      (await commitFamilyImport(uid.toHexString(), iid.toHexString(), { rows: [2] })).imported,
    ).toBe(1)
    expect(bulkInsert).not.toHaveBeenCalled()
    preview['expiresAt'] = new Date(0)
    await expect(
      commitFamilyImport(uid.toHexString(), iid.toHexString(), { rows: [2] }),
    ).rejects.toMatchObject({ status: 404 })
  })
})
