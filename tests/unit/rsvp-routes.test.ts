// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  load: vi.fn(),
  mutate: vi.fn(),
  workspace: vi.fn(),
  rate: vi.fn(),
}))
vi.mock('@/auth', () => ({ auth: mocks.auth }))
vi.mock('@/lib/rsvp/service', () => ({
  guestRsvp: mocks.load,
  mutateRsvp: mocks.mutate,
  rsvpWorkspace: mocks.workspace,
}))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: async () => ({ db: {} }) }))
vi.mock('@/lib/security', () => ({ consumeRateLimit: mocks.rate }))
import { POST as guestPost } from '@/app/api/invitations/rsvp/route'
import { GET as managerGet, POST as managerPost } from '@/app/api/v1/app/rsvp/route'
const token = 'a'.repeat(43)
function request(body: unknown, headers: Record<string, string> = {}) {
  return new Request('http://localhost:3000/api/invitations/rsvp', {
    method: 'POST',
    headers: {
      origin: 'http://localhost:3000',
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      ...headers,
    },
    body: JSON.stringify(body),
  })
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth.mockResolvedValue(null)
  mocks.rate.mockResolvedValue(true)
  mocks.load.mockResolvedValue({ settings: { closed: false }, responses: [] })
})
describe('RSVP HTTP boundary', () => {
  it('loads accountless via bearer header and marks the DTO private and uncacheable', async () => {
    const r = await guestPost(request({ action: 'load' }))
    expect(r.status).toBe(200)
    expect(mocks.load).toHaveBeenCalledWith(token)
    expect(r.headers.get('cache-control')).toBe('no-store, private')
    expect(r.headers.get('referrer-policy')).toBe('no-referrer')
    expect(r.headers.get('x-robots-tag')).toContain('noindex')
  })
  it('rejects cross-origin submissions before accessing the database service', async () => {
    const r = await guestPost(
      request({ action: 'respond' }, { origin: 'https://another-site.invalid' }),
    )
    expect(r.status).toBe(403)
    expect(mocks.mutate).not.toHaveBeenCalled()
    expect(mocks.rate).not.toHaveBeenCalled()
  })
  it('rejects malformed bearers and rate-limits requests', async () => {
    expect(
      (await guestPost(request({ action: 'load' }, { authorization: 'Bearer invalid' }))).status,
    ).toBe(404)
    mocks.rate.mockResolvedValue(false)
    expect((await guestPost(request({ action: 'load' }))).status).toBe(429)
    expect(mocks.load).not.toHaveBeenCalled()
  })
  it('requires authentication for both manager reads and writes', async () => {
    expect((await managerGet()).status).toBe(401)
    expect((await managerPost(request({ action: 'settings' }))).status).toBe(401)
    expect(mocks.workspace).not.toHaveBeenCalled()
    expect(mocks.mutate).not.toHaveBeenCalled()
  })
})
