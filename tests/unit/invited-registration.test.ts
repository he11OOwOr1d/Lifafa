import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ObjectId } from 'mongodb'

const mocks = vi.hoisted(() => ({
  collection: vi.fn(),
  withTransaction: vi.fn(),
  endSession: vi.fn(),
  startSession: vi.fn(),
  rateLimit: vi.fn(),
  passwordHash: vi.fn(),
}))
vi.mock('@/lib/mongodb', () => ({ default: Promise.resolve({}) }))
vi.mock('@/lib/weddings', () => ({
  weddingDatabase: async () => ({
    db: { collection: mocks.collection },
    client: { startSession: mocks.startSession },
  }),
}))
vi.mock('@/lib/users', () => ({ getUsersCollection: vi.fn().mockResolvedValue({}) }))
vi.mock('@/lib/email', () => ({ createEmailSender: vi.fn() }))
vi.mock('@/lib/security', () => ({
  hashValue: (value: string) => `hashed:${value}`,
  hashPassword: mocks.passwordHash,
  consumeRateLimit: mocks.rateLimit,
}))
import { registerInvitedMember, previewInvitation } from '@/lib/members/service'

const weddingId = new ObjectId()
const inviterId = new ObjectId()
const userId = new ObjectId()
const token = 'a'.repeat(64)
let currentUser: Record<string, unknown> | null
let existingAccount: boolean
let expired: boolean
let inviterActive: boolean
let role: string
let activeWedding: boolean
let tables: Record<
  string,
  {
    findOne: ReturnType<typeof vi.fn>
    insertOne: ReturnType<typeof vi.fn>
    updateOne: ReturnType<typeof vi.fn>
    createIndex: ReturnType<typeof vi.fn>
  }
>
const session = { withTransaction: mocks.withTransaction, endSession: mocks.endSession }

beforeEach(() => {
  vi.clearAllMocks()
  currentUser = null
  existingAccount = false
  expired = false
  inviterActive = true
  activeWedding = false
  role = 'ORGANISER'
  tables = {}
  for (const name of ['users', 'weddings', 'weddingMemberships', 'memberInvitations']) {
    tables[name] = {
      findOne: vi.fn(),
      insertOne: vi.fn(),
      updateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
      createIndex: vi.fn().mockResolvedValue('index'),
    }
  }
  mocks.collection.mockImplementation((name: string) => tables[name])
  mocks.startSession.mockReturnValue(session)
  mocks.withTransaction.mockImplementation(async (callback: () => Promise<unknown>) => callback())
  mocks.rateLimit.mockResolvedValue(true)
  mocks.passwordHash.mockResolvedValue('hashed-password')
  tables['memberInvitations']!.findOne.mockImplementation(async (filter) => {
    expect(filter.tokenHash).toBe(`hashed:${token}`)
    expect(filter.state).toBe('PENDING')
    expect(filter.expiresAt.$gt).toBeInstanceOf(Date)
    return expired
      ? null
      : { _id: new ObjectId(), email: 'guest@example.com', role, weddingId, invitedBy: inviterId }
  })
  tables['weddings']!.findOne.mockResolvedValue({ _id: weddingId, title: 'Priya & Arjun' })
  tables['weddingMemberships']!.findOne.mockImplementation(async (filter) =>
    filter.role === 'ADMIN'
      ? inviterActive
        ? { role: 'ADMIN' }
        : null
      : activeWedding
        ? { role: 'ORGANISER' }
        : null,
  )
  tables['users']!.findOne.mockImplementation(async (filter) => {
    if (filter._id?.equals(inviterId)) return { name: 'Priya', email: 'host@example.com' }
    if (filter.emailCanonical) return existingAccount ? { _id: userId } : null
    return currentUser
  })
  tables['users']!.insertOne.mockImplementation(async (record) => {
    currentUser = { _id: userId, ...record }
    return { insertedId: userId }
  })
})

const input = () => ({
  token,
  name: '  Nikhil  ',
  password: 'a-long-password',
  email: 'attacker@example.com',
  role: 'ADMIN',
})

describe('invitation account creation', () => {
  it('uses the invited email and role, and creates all records within the same transaction', async () => {
    await expect(registerInvitedMember(input(), 'test-ip')).resolves.toEqual({
      ok: true,
      email: 'guest@example.com',
    })
    expect(tables['users']!.insertOne).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Nikhil',
        emailCanonical: 'guest@example.com',
        passwordHash: 'hashed-password',
        emailVerified: expect.any(Date),
      }),
      { session },
    )
    expect(tables['weddingMemberships']!.updateOne).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        $set: expect.objectContaining({ role: 'ORGANISER', occupiesActiveSlot: true }),
      }),
      { upsert: true, session },
    )
    expect(tables['memberInvitations']!.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'PENDING' }),
      expect.objectContaining({
        $set: expect.objectContaining({ state: 'ACCEPTED', acceptedBy: userId }),
      }),
      { session },
    )
    expect(mocks.withTransaction).toHaveBeenCalledOnce()
    expect(mocks.endSession).toHaveBeenCalledOnce()
  })
  it('does not overwrite an existing account or its password', async () => {
    existingAccount = true
    await expect(registerInvitedMember(input(), 'test-ip')).rejects.toMatchObject({ status: 409 })
    expect(tables['users']!.insertOne).not.toHaveBeenCalled()
    expect(tables['users']!.updateOne).not.toHaveBeenCalled()
  })
  it('rejects expired or consumed invitations before creating an account', async () => {
    expired = true
    await expect(registerInvitedMember(input(), 'test-ip')).rejects.toMatchObject({ status: 410 })
    expect(tables['users']!.insertOne).not.toHaveBeenCalled()
  })
  it('revalidates the invitation inside the transaction', async () => {
    mocks.withTransaction.mockImplementation(async (callback: () => Promise<unknown>) => {
      expired = true
      return callback()
    })
    await expect(registerInvitedMember(input(), 'test-ip')).rejects.toMatchObject({ status: 410 })
    expect(tables['users']!.insertOne).not.toHaveBeenCalled()
    expect(mocks.endSession).toHaveBeenCalledOnce()
  })
  it('rejects an invitation whose inviter no longer has Admin access', async () => {
    inviterActive = false
    await expect(registerInvitedMember(input(), 'test-ip')).rejects.toMatchObject({ status: 410 })
    expect(tables['users']!.insertOne).not.toHaveBeenCalled()
  })
  it('does not grant membership if the account already occupies an active wedding slot', async () => {
    activeWedding = true
    await expect(registerInvitedMember(input(), 'test-ip')).rejects.toMatchObject({ status: 409 })
    expect(tables['weddingMemberships']!.updateOne).not.toHaveBeenCalled()
    expect(tables['memberInvitations']!.updateOne).not.toHaveBeenCalled()
  })
  it('rate limits signup before hashing or creating users', async () => {
    mocks.rateLimit.mockResolvedValue(false)
    await expect(registerInvitedMember(input(), 'test-ip')).rejects.toMatchObject({ status: 429 })
    expect(mocks.passwordHash).not.toHaveBeenCalled()
  })
  it('returns invitation context without accepting the link', async () => {
    await expect(previewInvitation({ token }, 'test-ip')).resolves.toEqual({
      email: 'guest@example.com',
      role: 'ORGANISER',
      weddingTitle: 'Priya & Arjun',
      invitedBy: 'Priya',
      existingAccount: false,
    })
    expect(tables['memberInvitations']!.updateOne).not.toHaveBeenCalled()
  })
})
