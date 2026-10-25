// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { ObjectId, type Document } from 'mongodb'
const mocks = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
import { mutateBudget } from '@/lib/budget/service'
const uid = new ObjectId(),
  wid = new ObjectId(),
  mid = new ObjectId(),
  eid = new ObjectId(),
  cid = new ObjectId(),
  key = '00000000-0000-4000-8000-000000000001'
let member: Document | null,
  wedding: Document | null,
  previous: Document | null,
  receipt: Document | null
const expenseWrite = vi.fn(),
  expenseInsert = vi.fn(),
  expenseDelete = vi.fn(),
  weddingWrite = vi.fn(),
  categoryInsert = vi.fn(),
  count = vi.fn()
const input = {
  id: eid.toHexString(),
  description: 'Venue booking',
  category: 'Venue',
  actualAmountPaise: 10000,
  paidAmountPaise: 5000,
  status: 'PARTIALLY_PAID',
}
beforeEach(() => {
  vi.clearAllMocks()
  member = { _id: mid, userId: uid, weddingId: wid, role: 'ORGANISER' }
  wedding = { _id: wid }
  previous = null
  receipt = null
  count.mockResolvedValue(0)
  const session = { withTransaction: async (fn: () => unknown) => fn(), endSession: vi.fn() }
  mocks.database.mockResolvedValue({
    client: { startSession: () => session },
    db: {
      collection: (name: string) =>
        name === 'weddingMemberships'
          ? { findOne: async () => member, updateOne: vi.fn() }
          : name === 'weddings'
            ? { findOne: async () => wedding, updateOne: weddingWrite }
            : name === 'budgetMutationReceipts'
              ? {
                  findOne: async () => receipt,
                  insertOne: async (doc: Document) => {
                    receipt = doc
                  },
                }
              : name === 'budgetCategories'
                ? {
                    findOne: async (scope: Document) => {
                      expect(scope['weddingId']).toEqual(wid)
                      return { _id: cid }
                    },
                    countDocuments: count,
                    insertOne: categoryInsert,
                  }
                : {
                    findOne: async (scope: Document) => {
                      expect(scope['weddingId']).toEqual(wid)
                      return previous
                    },
                    updateOne: expenseWrite,
                    insertOne: expenseInsert,
                    deleteOne: expenseDelete,
                    countDocuments: count,
                  },
    },
  })
})
describe('budget mutation boundaries', () => {
  it('requires active membership and a writable wedding', async () => {
    member = null
    await expect(
      mutateBudget(uid.toHexString(), input, 'save', undefined, null, key),
    ).rejects.toMatchObject({ status: 403 })
    member = { _id: mid, userId: uid, weddingId: wid }
    wedding = null
    await expect(
      mutateBudget(uid.toHexString(), input, 'save', undefined, null, key),
    ).rejects.toMatchObject({ status: 403 })
  })
  it('allows Organisers to create scoped, audited expenses in paise', async () => {
    await mutateBudget(uid.toHexString(), input, 'save', undefined, null, key)
    expect(expenseInsert.mock.calls[0]?.[0]).toMatchObject({
      weddingId: wid,
      categoryId: cid,
      actualAmountPaise: 10000,
      paidAmountPaise: 5000,
      createdBy: uid,
    })
    expect(expenseInsert.mock.calls[0]?.[0].eventId).toBeUndefined()
  })
  it('rejects missing request keys and missing edit versions', async () => {
    await expect(
      mutateBudget(uid.toHexString(), input, 'save', undefined, null, null),
    ).rejects.toThrow('request key')
    await expect(
      mutateBudget(uid.toHexString(), input, 'save', eid.toHexString(), null, key),
    ).rejects.toMatchObject({ status: 428 })
  })
  it('replays identical requests without another write and rejects request-key reuse', async () => {
    await mutateBudget(uid.toHexString(), input, 'save', undefined, null, key)
    await mutateBudget(uid.toHexString(), input, 'save', undefined, null, key)
    expect(expenseInsert).toHaveBeenCalledTimes(1)
    await expect(
      mutateBudget(
        uid.toHexString(),
        { ...input, description: 'Different' },
        'save',
        undefined,
        null,
        key,
      ),
    ).rejects.toMatchObject({ status: 409 })
  })
  it('does not mutate foreign or stale expense IDs', async () => {
    await expect(
      mutateBudget(uid.toHexString(), {}, 'delete', eid.toHexString(), '"0"', key),
    ).rejects.toMatchObject({ status: 404 })
    previous = { _id: eid, version: 1 }
    await expect(
      mutateBudget(uid.toHexString(), input, 'save', eid.toHexString(), '"0"', key),
    ).rejects.toMatchObject({ status: 409 })
    expect(expenseWrite).not.toHaveBeenCalled()
    expect(expenseDelete).not.toHaveBeenCalled()
  })
  it('saves zero wedding budgets and rejects stale budget edits', async () => {
    await mutateBudget(
      uid.toHexString(),
      { estimatedBudgetPaise: 0 },
      'budget',
      undefined,
      '"0"',
      key,
    )
    expect(weddingWrite.mock.calls.at(-1)?.[1].$set.estimatedBudgetPaise).toBe(0)
    receipt = null
    wedding = { _id: wid, budgetVersion: 1 }
    await expect(
      mutateBudget(
        uid.toHexString(),
        { estimatedBudgetPaise: 100 },
        'budget',
        undefined,
        '"0"',
        key,
      ),
    ).rejects.toMatchObject({ status: 409 })
  })
  it('deletes only within the active wedding and replays deletion safely', async () => {
    previous = { _id: eid, version: 0 }
    await mutateBudget(uid.toHexString(), {}, 'delete', eid.toHexString(), '"0"', key)
    previous = null
    await mutateBudget(uid.toHexString(), {}, 'delete', eid.toHexString(), '"0"', key)
    expect(expenseDelete).toHaveBeenCalledTimes(1)
    expect(expenseDelete.mock.calls[0]?.[0]).toEqual({ _id: eid, weddingId: wid })
  })
  it('enforces the per-wedding expense limit', async () => {
    count.mockResolvedValue(2000)
    await expect(
      mutateBudget(uid.toHexString(), input, 'save', undefined, null, key),
    ).rejects.toThrow('2,000')
    expect(expenseInsert).not.toHaveBeenCalled()
  })
})
