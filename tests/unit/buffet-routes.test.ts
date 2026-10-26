// @vitest-environment node
import { beforeEach, describe, it, expect, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ auth: vi.fn(), read: vi.fn(), write: vi.fn() }))
vi.mock('@/auth', () => ({ auth: mocks.auth }))
vi.mock('@/lib/buffet/service', () => ({ buffetWorkspace: mocks.read, mutateBuffet: mocks.write }))
import { GET, PUT, DELETE } from '@/app/api/v1/app/events/[eventId]/buffet/route'
const id = '000000000000000000000001',
  ctx = { params: Promise.resolve({ eventId: id }) }
function request(method = 'PUT', body = '{}', origin = 'http://localhost:3000') {
  return new Request(`http://localhost:3000/api/v1/app/events/${id}/buffet`, {
    method,
    headers: {
      origin,
      'If-Match': '"3"',
      'Idempotency-Key': '00000000-0000-4000-8000-000000000001',
    },
    body,
  })
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth.mockResolvedValue({ user: { id: 'manager' } })
  mocks.read.mockResolvedValue({ menu: { sections: [] } })
  mocks.write.mockResolvedValue({ ok: true })
})
describe('buffet HTTP boundary', () => {
  it('requires sign-in for reading, saving and removal', async () => {
    mocks.auth.mockResolvedValue(null)
    expect((await GET(new Request('http://localhost:3000'), ctx)).status).toBe(401)
    expect((await PUT(request(), ctx)).status).toBe(401)
    expect((await DELETE(request('DELETE'), ctx)).status).toBe(401)
    expect(mocks.write).not.toHaveBeenCalled()
  })
  it('rejects cross-origin mutations and oversized requests', async () => {
    expect((await PUT(request('PUT', '{}', 'https://other.invalid'), ctx)).status).toBe(403)
    expect((await PUT(request('PUT', 'x'.repeat(1048577)), ctx)).status).toBe(413)
    expect(mocks.write).not.toHaveBeenCalled()
  })
  it('passes scoped versions and idempotency keys and disables caching', async () => {
    const r = await PUT(request(), ctx)
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store, private')
    expect(mocks.write).toHaveBeenCalledWith(
      'manager',
      id,
      'save',
      {},
      '"3"',
      '00000000-0000-4000-8000-000000000001',
    )
    expect(
      (await GET(new Request('http://localhost:3000'), ctx)).headers.get('cache-control'),
    ).toBe('no-store, private')
  })
})
