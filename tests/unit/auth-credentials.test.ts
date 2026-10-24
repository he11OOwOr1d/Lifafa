import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ObjectId } from 'mongodb'

const mocks = vi.hoisted(() => ({
  configuration: null as null | Record<string, unknown>,
  collection: { findOne: vi.fn() },
  database: { collection: vi.fn() },
  rateLimit: vi.fn(),
  verifyPassword: vi.fn(),
  getUsersCollection: vi.fn(),
}))

vi.mock('next-auth', () => ({
  default: (configuration: Record<string, unknown>) => {
    mocks.configuration = configuration
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }
  },
}))
vi.mock('next-auth/providers/credentials', () => ({
  default: (provider: Record<string, unknown>) => provider,
}))
vi.mock('@/lib/mongodb', () => ({ default: Promise.resolve({ db: () => mocks.database }) }))
vi.mock('@/lib/users', () => ({ getUsersCollection: mocks.getUsersCollection }))
vi.mock('@/lib/security', () => ({
  consumeRateLimit: mocks.rateLimit,
  verifyPassword: mocks.verifyPassword,
}))

import '@/auth'

const authorize = () => {
  const providers = mocks.configuration?.['providers'] as {
    authorize: (...args: never[]) => unknown
  }[]
  return providers[0]!.authorize as unknown as (
    credentials: Record<string, unknown>,
    request: { headers: Headers },
  ) => Promise<unknown>
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.collection.findOne.mockResolvedValue({
    _id: new ObjectId(),
    email: 'Legacy.User@example.com',
    emailCanonical: 'legacy.user@example.com',
    passwordHash: 'stored-hash',
    name: 'Legacy User',
  })
  mocks.database.collection.mockReturnValue({})
  mocks.getUsersCollection.mockResolvedValue(mocks.collection)
  mocks.rateLimit.mockResolvedValue(true)
  mocks.verifyPassword.mockResolvedValue(true)
})

describe('credential sign-in', () => {
  it('uses the canonicalized user collection for existing accounts', async () => {
    const result = await authorize()(
      { email: '  LEGACY.User@Example.com ', password: 'correct-password' },
      { headers: new Headers({ 'x-forwarded-for': '192.0.2.10, 10.0.0.1' }) },
    )

    expect(mocks.getUsersCollection).toHaveBeenCalledOnce()
    expect(mocks.collection.findOne).toHaveBeenCalledWith({
      emailCanonical: 'legacy.user@example.com',
    })
    expect(result).toMatchObject({ email: 'Legacy.User@example.com', name: 'Legacy User' })
  })

  it('rejects an incorrect password and does not create or alter an account', async () => {
    mocks.verifyPassword.mockResolvedValue(false)
    expect(
      await authorize()(
        { email: 'legacy.user@example.com', password: 'wrong-password' },
        { headers: new Headers() },
      ),
    ).toBeNull()
    expect(mocks.collection.findOne).toHaveBeenCalledOnce()
  })

  it.each([
    [{ email: '', password: 'some-password' }],
    [{ email: 'user@example.com', password: '' }],
    [{ email: 'user@example.com', password: 'x'.repeat(129) }],
  ])(
    'rejects malformed or oversized credentials before database access: %j',
    async (credentials) => {
      expect(await authorize()(credentials, { headers: new Headers() })).toBeNull()
      expect(mocks.getUsersCollection).not.toHaveBeenCalled()
      expect(mocks.rateLimit).not.toHaveBeenCalled()
    },
  )
})
