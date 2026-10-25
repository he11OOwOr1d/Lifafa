// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ObjectId } from 'mongodb'
const mocks = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
import { listEvents, saveEvent } from '@/lib/events/service'
const uid = new ObjectId(),
  wid = new ObjectId(),
  mid = new ObjectId(),
  eid = new ObjectId()
const event = {
  _id: eid,
  weddingId: wid,
  name: 'Haldi',
  description: '',
  dressCode: '',
  date: '2027-02-14',
  startTime: '',
  startTimeTbc: true,
  endDate: '',
  endTime: '',
  venue: { name: '', address: '', landmark: '', mapUrl: '' },
  state: 'DRAFT',
  version: 0,
  position: 0,
}
let member: Record<string, unknown> | null,
  wedding: Record<string, unknown> | null,
  existing: typeof event | null
const writes = vi.fn(),
  insert = vi.fn(),
  count = vi.fn(),
  findEvent = vi.fn(),
  eventFind = vi.fn()
beforeEach(() => {
  vi.clearAllMocks()
  member = { _id: mid, userId: uid, weddingId: wid, role: 'ORGANISER' }
  wedding = { _id: wid, timeZone: 'Asia/Kolkata' }
  existing = null
  count.mockResolvedValue(0)
  findEvent.mockImplementation(async (filter) => {
    expect(filter.weddingId).toEqual(wid)
    return existing
  })
  eventFind.mockImplementation((filter) => {
    expect(filter.weddingId).toEqual(wid)
    return {
      sort: () => ({ limit: () => ({ next: async () => null, toArray: async () => [event] }) }),
    }
  })
  insert.mockImplementation(async (doc) => {
    existing = doc
    return { insertedId: doc._id }
  })
  const session = { withTransaction: async (fn: () => unknown) => fn(), endSession: vi.fn() }
  mocks.database.mockResolvedValue({
    client: { startSession: () => session },
    db: {
      collection: (name: string) =>
        name === 'weddingMemberships'
          ? { findOne: async () => member, updateOne: writes }
          : name === 'weddings'
            ? { findOne: async () => wedding, updateOne: writes }
            : {
                findOne: findEvent,
                find: eventFind,
                countDocuments: count,
                insertOne: insert,
                updateOne: writes,
              },
    },
  })
})
describe('event access and mutations', () => {
  it('requires active wedding membership for reads and writes', async () => {
    member = null
    await expect(listEvents(uid.toHexString())).rejects.toMatchObject({ status: 403 })
    await expect(
      saveEvent(uid.toHexString(), { id: eid.toHexString(), state: 'DRAFT', name: 'Haldi' }),
    ).rejects.toMatchObject({ status: 403 })
    expect(insert).not.toHaveBeenCalled()
  })
  it('rejects unavailable or archived wedding contexts', async () => {
    wedding = null
    await expect(listEvents(uid.toHexString())).rejects.toMatchObject({ status: 403 })
  })
  it('scopes reads to the wedding and serializes database values', async () => {
    expect((await listEvents(uid.toHexString()))[0]?.id).toBe(eid.toHexString())
  })
  it('allows Organisers to create draft events with audit attribution', async () => {
    const result = await saveEvent(uid.toHexString(), {
      id: eid.toHexString(),
      state: 'DRAFT',
      name: 'Haldi',
      startTimeTbc: true,
    })
    expect(result?.name).toBe('Haldi')
    expect(insert.mock.calls[0]?.[0]).toMatchObject({
      weddingId: wid,
      createdBy: uid,
      updatedBy: uid,
      state: 'DRAFT',
    })
  })
  it('does not expose or mutate another wedding’s event', async () => {
    await expect(
      saveEvent(uid.toHexString(), { state: 'PUBLISHED', version: 0 }, eid.toHexString()),
    ).rejects.toMatchObject({ status: 404 })
    expect(writes.mock.calls.filter((c) => c[0]?.weddingId)).toHaveLength(0)
  })
  it('rejects stale versions and edits to cancelled events', async () => {
    existing = event
    await expect(
      saveEvent(uid.toHexString(), { state: 'DRAFT', version: 1 }, eid.toHexString()),
    ).rejects.toMatchObject({ status: 409 })
    existing = { ...event, state: 'CANCELLED' }
    await expect(
      saveEvent(uid.toHexString(), { state: 'DRAFT', version: 0 }, eid.toHexString()),
    ).rejects.toMatchObject({ status: 409 })
  })
  it('enforces the wedding event limit', async () => {
    count.mockResolvedValue(25)
    await expect(
      saveEvent(uid.toHexString(), { id: eid.toHexString(), state: 'DRAFT', name: 'Haldi' }),
    ).rejects.toThrow('25 events')
    expect(insert).not.toHaveBeenCalled()
  })
  it('prevents repeated creation and unpublishing', async () => {
    existing = { ...event, state: 'PUBLISHED' }
    await expect(
      saveEvent(uid.toHexString(), { id: eid.toHexString(), state: 'DRAFT' }),
    ).rejects.toMatchObject({ status: 409 })
    await expect(
      saveEvent(uid.toHexString(), { state: 'DRAFT', version: 0 }, eid.toHexString()),
    ).rejects.toThrow('status change')
  })
})
