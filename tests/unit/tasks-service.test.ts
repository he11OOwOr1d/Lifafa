// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { ObjectId, type Document } from 'mongodb'
const mocks = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
import { mutateTask, taskWorkspace } from '@/lib/tasks/service'
const uid = new ObjectId(),
  wid = new ObjectId(),
  mid = new ObjectId(),
  tid = new ObjectId(),
  eid = new ObjectId(),
  other = new ObjectId()
let member: Document | null,
  wedding: Document | null,
  existing: Document | null,
  assignee: Document | null,
  event: Document | null
const write = vi.fn(),
  insert = vi.fn(),
  remove = vi.fn(),
  count = vi.fn(),
  read = vi.fn()
const base = {
  _id: tid,
  weddingId: wid,
  title: 'Venue',
  description: '',
  category: '',
  eventId: null,
  assigneeUserId: null,
  dueDate: '',
  dueTime: '',
  dueAt: null,
  status: 'TODO',
  priority: 'MEDIUM',
  version: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
}
beforeEach(() => {
  vi.clearAllMocks()
  member = { _id: mid, userId: uid, weddingId: wid, role: 'ORGANISER' }
  wedding = { _id: wid, timeZone: 'Asia/Kolkata' }
  existing = null
  assignee = null
  event = null
  count.mockResolvedValue(0)
  read.mockImplementation(async (scope: Document) => {
    expect(scope['weddingId']).toEqual(wid)
    return existing
  })
  write.mockImplementation(async (_scope, update) => {
    if (existing) {
      Object.assign(existing, update.$set)
      existing['version'] += update.$inc?.version || 0
    }
    return { matchedCount: 1 }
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
          ? {
              findOne: async (scope: Document) => (scope['userId'].equals(uid) ? member : assignee),
              updateOne: vi.fn(),
            }
          : name === 'weddings'
            ? { findOne: async () => wedding, updateOne: vi.fn() }
            : name === 'events'
              ? {
                  findOne: async (scope: Document) => {
                    expect(scope['weddingId']).toEqual(wid)
                    return event
                  },
                }
              : {
                  findOne: read,
                  insertOne: insert,
                  updateOne: write,
                  deleteOne: remove,
                  countDocuments: count,
                },
    },
  })
})
describe('task mutation access and invariants', () => {
  it('requires active membership and a writable wedding', async () => {
    member = null
    await expect(
      mutateTask(uid.toHexString(), { id: tid.toHexString(), title: 'Venue' }),
    ).rejects.toMatchObject({ status: 403 })
    wedding = null
    member = { _id: mid, userId: uid, weddingId: wid }
    await expect(taskWorkspace(uid.toHexString())).rejects.toMatchObject({ status: 403 })
  })
  it('allows an Organiser to create an audited task', async () => {
    const result = await mutateTask(uid.toHexString(), { id: tid.toHexString(), title: 'Venue' })
    expect(result).toMatchObject({ task: { title: 'Venue', version: 0 } })
    expect(existing).toMatchObject({ weddingId: wid, createdBy: uid, updatedBy: uid })
  })
  it('rejects cross-wedding task IDs without writing task data', async () => {
    await expect(
      mutateTask(uid.toHexString(), { version: 0 }, tid.toHexString(), 'delete'),
    ).rejects.toMatchObject({ status: 404 })
    expect(remove).not.toHaveBeenCalled()
  })
  it('rejects inactive/foreign assignees and foreign/cancelled events', async () => {
    const input = { id: tid.toHexString(), title: 'Venue' }
    await expect(
      mutateTask(uid.toHexString(), { ...input, assigneeUserId: other.toHexString() }),
    ).rejects.toMatchObject({ field: 'assigneeUserId' })
    await expect(
      mutateTask(uid.toHexString(), { ...input, eventId: eid.toHexString() }),
    ).rejects.toMatchObject({ field: 'eventId' })
    event = { _id: eid, state: 'CANCELLED' }
    await expect(
      mutateTask(uid.toHexString(), { ...input, eventId: eid.toHexString() }),
    ).rejects.toMatchObject({ field: 'eventId' })
  })
  it('preserves an existing former assignee and cancelled event while editing notes', async () => {
    existing = { ...base, assigneeUserId: other, eventId: eid }
    event = { _id: eid, state: 'CANCELLED' }
    await mutateTask(
      uid.toHexString(),
      {
        title: 'Venue',
        description: 'Updated',
        assigneeUserId: other.toHexString(),
        eventId: eid.toHexString(),
        version: 0,
      },
      tid.toHexString(),
    )
    expect(existing?.['description']).toBe('Updated')
  })
  it('rejects stale edits and enforces task limits', async () => {
    existing = { ...base }
    await expect(
      mutateTask(uid.toHexString(), { title: 'Venue', version: 1 }, tid.toHexString()),
    ).rejects.toMatchObject({ status: 409 })
    existing = null
    count.mockResolvedValue(2000)
    await expect(
      mutateTask(uid.toHexString(), { id: tid.toHexString(), title: 'Venue' }),
    ).rejects.toThrow('2,000')
  })
  it('records completion once and clears it when reopening', async () => {
    existing = { ...base }
    await mutateTask(uid.toHexString(), { version: 0, status: 'DONE' }, tid.toHexString(), 'status')
    const completed = existing?.['completedAt']
    expect(completed).toBeInstanceOf(Date)
    await mutateTask(uid.toHexString(), { version: 1, status: 'DONE' }, tid.toHexString(), 'status')
    expect(existing?.['completedAt']).toEqual(completed)
    await mutateTask(uid.toHexString(), { version: 2, status: 'TODO' }, tid.toHexString(), 'status')
    expect(existing?.['completedAt']).toBeNull()
  })
  it('permanently deletes only the scoped version after confirmation', async () => {
    existing = { ...base }
    await mutateTask(uid.toHexString(), { version: 0 }, tid.toHexString(), 'delete')
    expect(remove.mock.calls[0]?.[0]).toEqual({ _id: tid, weddingId: wid, version: 0 })
  })
})
