import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ObjectId } from 'mongodb'

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  rateLimit: vi.fn(),
  emailSender: vi.fn(),
  withTransaction: vi.fn(),
  endSession: vi.fn(),
  startSession: vi.fn(),
}))

vi.mock('@/lib/weddings', () => ({
  weddingDatabase: async () => ({
    db: { collection: mocks.collection },
    client: { startSession: mocks.startSession },
  }),
}))
vi.mock('@/lib/security', () => ({
  consumeRateLimit: mocks.rateLimit,
  hashValue: (value: string) => `hash:${value}`,
  hashPassword: vi.fn(),
}))
vi.mock('@/lib/email', () => ({ createEmailSender: () => mocks.emailSender }))
vi.mock('@/lib/users', () => ({ getUsersCollection: vi.fn() }))

import { inviteMember, memberOverview } from '@/lib/members/service'
import { updateMember } from '@/lib/members/mutations'

const weddingId = new ObjectId()
const adminId = new ObjectId()
const organiserId = new ObjectId()
const targetId = new ObjectId()
const inviteId = new ObjectId()
const session = { withTransaction: mocks.withTransaction, endSession: mocks.endSession }
type MockTable = Record<
  | 'findOne'
  | 'find'
  | 'aggregate'
  | 'insertOne'
  | 'updateOne'
  | 'updateMany'
  | 'countDocuments'
  | 'createIndex',
  ReturnType<typeof vi.fn>
>
let tables: Record<string, MockTable>
let actorRole: string
let targetRole: string
let activeAdminCount: number
let targetVersion: number
let targetExists: boolean
let invitation: Record<string, unknown> | null

function setupTables() {
  tables = {}
  for (const name of [
    'weddings',
    'weddingMemberships',
    'users',
    'memberInvitations',
    'memberMutationReceipts',
  ]) {
    tables[name] = {
      findOne: vi.fn(),
      find: vi.fn(),
      aggregate: vi.fn(),
      insertOne: vi.fn().mockResolvedValue({ insertedId: inviteId }),
      updateOne: vi.fn().mockResolvedValue({ matchedCount: 1, modifiedCount: 1 }),
      updateMany: vi.fn().mockResolvedValue({ modifiedCount: 0 }),
      countDocuments: vi.fn(),
      createIndex: vi.fn().mockResolvedValue('index'),
    }
  }
  mocks.collection.mockImplementation((name: string) => tables[name])
  mocks.startSession.mockReturnValue(session)
  mocks.withTransaction.mockImplementation(async (callback: () => Promise<unknown>) => callback())
  mocks.rateLimit.mockResolvedValue(true)
  mocks.emailSender.mockResolvedValue(undefined)

  tables['weddingMemberships']!.findOne.mockImplementation(async (filter) => {
    if (filter.userId?.equals?.(adminId))
      return {
        _id: adminId,
        userId: adminId,
        weddingId,
        role: actorRole,
        status: 'ACTIVE',
        occupiesActiveSlot: true,
      }
    if (filter.userId?.equals?.(organiserId))
      return {
        _id: organiserId,
        userId: organiserId,
        weddingId,
        role: 'ORGANISER',
        status: 'ACTIVE',
        occupiesActiveSlot: true,
      }
    if (filter._id?.equals?.(targetId) && targetExists)
      return {
        _id: targetId,
        userId: targetId,
        weddingId,
        role: targetRole,
        status: 'ACTIVE',
        version: targetVersion,
      }
    if (filter.role === 'ADMIN') return { role: 'ADMIN' }
    return null
  })
  tables['weddingMemberships']!.aggregate.mockReturnValue({
    toArray: vi.fn().mockResolvedValue([]),
  })
  tables['weddingMemberships']!.countDocuments.mockImplementation(async () => activeAdminCount)
  tables['weddings']!.findOne.mockResolvedValue({ _id: weddingId, title: 'Test Wedding' })
  tables['weddings']!.updateOne.mockResolvedValue({ matchedCount: 1 })
  tables['memberInvitations']!.findOne.mockImplementation(async (filter) => {
    if (filter.weddingId && filter.requestKey) return invitation
    return null
  })
  tables['memberInvitations']!.find.mockReturnValue({
    sort: () => ({ limit: () => ({ toArray: async () => [] }) }),
  })
  tables['memberMutationReceipts']!.findOne.mockResolvedValue(null)
  tables['memberMutationReceipts']!.insertOne.mockResolvedValue({})
}

beforeEach(() => {
  vi.clearAllMocks()
  actorRole = 'ADMIN'
  targetRole = 'ORGANISER'
  activeAdminCount = 2
  targetVersion = 3
  targetExists = true
  invitation = null
  setupTables()
})

describe('wedding member access', () => {
  it('returns a roster only for an active membership in an available wedding', async () => {
    tables['weddingMemberships']!.findOne.mockResolvedValueOnce(null)
    await expect(memberOverview(adminId.toHexString())).rejects.toMatchObject({ status: 403 })

    tables['weddingMemberships']!.findOne.mockResolvedValueOnce({
      weddingId,
      role: 'ADMIN',
      _id: adminId,
    })
    tables['weddings']!.findOne.mockResolvedValueOnce(null)
    await expect(memberOverview(adminId.toHexString())).rejects.toMatchObject({ status: 403 })
  })

  it('rejects invitation attempts from Organisers and requires a valid request key', async () => {
    actorRole = 'ORGANISER'
    await expect(
      inviteMember(
        organiserId.toHexString(),
        { email: 'guest@example.com', role: 'ADMIN' },
        'https://example.test',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 403 })
    expect(mocks.emailSender).not.toHaveBeenCalled()

    await expect(
      inviteMember(
        adminId.toHexString(),
        { email: 'guest@example.com', role: 'ADMIN' },
        'https://example.test',
        'bad-key',
      ),
    ).rejects.toMatchObject({ status: 400 })
  })

  it.each([
    [{ email: 'not-an-email', role: 'ADMIN' }],
    [{ email: 'guest@example.com', role: 'ROOT' }],
    [{ email: `${'a'.repeat(250)}@example.com`, role: 'ADMIN' }],
  ])('rejects invalid invite payload %j without sending mail', async (body) => {
    await expect(
      inviteMember(
        adminId.toHexString(),
        body,
        'https://example.test',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 400 })
    expect(mocks.emailSender).not.toHaveBeenCalled()
  })

  it('normalizes email, sends an invite and marks it pending', async () => {
    await expect(
      inviteMember(
        adminId.toHexString(),
        { email: ' Guest@Example.com ', role: 'ORGANISER' },
        'https://example.test',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).resolves.toEqual({ ok: true })
    expect(tables['memberInvitations']!.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'guest@example.com',
        role: 'ORGANISER',
        state: 'SENDING',
        tokenHash: expect.any(String),
      }),
    )
    expect(mocks.emailSender).toHaveBeenCalledOnce()
    expect(tables['memberInvitations']!.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'SENDING' }),
      expect.objectContaining({ $set: expect.objectContaining({ state: 'PENDING' }) }),
    )
  })

  it('rate limits invitations and handles reused idempotency keys safely', async () => {
    mocks.rateLimit.mockResolvedValueOnce(false)
    await expect(
      inviteMember(
        adminId.toHexString(),
        { email: 'guest@example.com', role: 'ADMIN' },
        'https://example.test',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 429 })
    expect(mocks.emailSender).not.toHaveBeenCalled()

    invitation = { email: 'guest@example.com', role: 'ADMIN', state: 'PENDING' }
    await expect(
      inviteMember(
        adminId.toHexString(),
        { email: 'guest@example.com', role: 'ADMIN' },
        'https://example.test',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).resolves.toEqual({ ok: true })
    invitation = { email: 'other@example.com', role: 'ADMIN', state: 'PENDING' }
    await expect(
      inviteMember(
        adminId.toHexString(),
        { email: 'guest@example.com', role: 'ADMIN' },
        'https://example.test',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 409 })
  })

  it('rejects removal and role mutation with missing or stale versions and invalid IDs', async () => {
    await expect(
      updateMember(
        adminId.toHexString(),
        'bad-id',
        'remove',
        {},
        '"3"',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 404 })
    await expect(
      updateMember(
        adminId.toHexString(),
        targetId.toHexString(),
        'remove',
        {},
        null,
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 428 })
    await expect(
      updateMember(
        adminId.toHexString(),
        targetId.toHexString(),
        'role',
        { role: 'ROOT' },
        '"3"',
        null,
      ),
    ).rejects.toMatchObject({ status: 400 })

    targetVersion = 4
    await expect(
      updateMember(
        adminId.toHexString(),
        targetId.toHexString(),
        'role',
        { role: 'ADMIN' },
        '"3"',
        null,
      ),
    ).rejects.toMatchObject({ status: 412 })
  })

  it('blocks Organisers from changing member roles', async () => {
    actorRole = 'ORGANISER'
    await expect(
      updateMember(
        organiserId.toHexString(),
        targetId.toHexString(),
        'role',
        { role: 'ADMIN' },
        '"3"',
        null,
      ),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('preserves the final Admin and removes a member idempotently', async () => {
    targetRole = 'ADMIN'
    activeAdminCount = 1
    await expect(
      updateMember(
        adminId.toHexString(),
        targetId.toHexString(),
        'remove',
        {},
        '"3"',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 409 })

    targetRole = 'ORGANISER'
    await expect(
      updateMember(
        adminId.toHexString(),
        targetId.toHexString(),
        'remove',
        {},
        '"3"',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).resolves.toEqual({ ok: true, self: false })
    expect(tables['weddingMemberships']!.updateOne).toHaveBeenCalledWith(
      { _id: targetId },
      expect.objectContaining({
        $set: expect.objectContaining({ status: 'REMOVED', occupiesActiveSlot: false }),
        $inc: { version: 1 },
      }),
      { session },
    )
    expect(tables['memberMutationReceipts']!.insertOne).toHaveBeenCalledOnce()
    expect(mocks.endSession).toHaveBeenCalled()
  })

  it('rejects a removal request key reused for a different member change', async () => {
    tables['memberMutationReceipts']!.findOne.mockResolvedValueOnce({
      fingerprint: 'different-change',
    })
    await expect(
      updateMember(
        adminId.toHexString(),
        targetId.toHexString(),
        'remove',
        {},
        '"3"',
        '123e4567-e89b-12d3-a456-426614174000',
      ),
    ).rejects.toMatchObject({ status: 409 })
  })
})
