// @vitest-environment node
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  load: vi.fn(),
  photos: vi.fn(),
  image: vi.fn(),
  init: vi.fn(),
  finish: vi.fn(),
  rate: vi.fn(),
  reap: vi.fn(),
  cleanup: vi.fn(),
}))
vi.mock('@/auth', () => ({ auth: mocks.auth }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: async () => ({ db: {} }) }))
vi.mock('@/lib/media/service', () => ({
  guestMedia: mocks.load,
  albumPhotos: mocks.photos,
  photoImage: mocks.image,
  mediaWorkspace: vi.fn(),
  albumLinks: vi.fn(),
  mutateMedia: vi.fn(),
}))
vi.mock('@/lib/media/uploads', () => ({ beginUpload: mocks.init, finishUpload: mocks.finish }))
vi.mock('@/lib/security', () => ({ consumeRateLimit: mocks.rate }))
vi.mock('@/lib/media/cleanup', () => ({ reapUploads: mocks.reap, drainCleanup: mocks.cleanup }))
import { POST as guest } from '@/app/api/media/guest/route'
import { GET as manager, POST as managerPost } from '@/app/api/v1/app/media/route'
import { GET as cron } from '@/app/api/cron/media/route'
function request(body: unknown, origin = 'http://localhost:3000') {
  return new Request('http://localhost:3000/api/media/guest', {
    method: 'POST',
    headers: { origin, authorization: `Bearer ${'a'.repeat(43)}` },
    body: JSON.stringify(body),
  })
}
beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth.mockResolvedValue(null)
  mocks.rate.mockResolvedValue(true)
  mocks.load.mockResolvedValue({ albums: [] })
  mocks.image.mockResolvedValue(new Uint8Array([1, 2]))
  mocks.reap.mockResolvedValue(0)
  mocks.cleanup.mockResolvedValue(0)
})
afterEach(() => vi.unstubAllEnvs())
describe('media HTTP boundary', () => {
  it('requires authentication for manager reads and writes', async () => {
    expect((await manager()).status).toBe(401)
    expect((await managerPost(request({ action: 'create' }))).status).toBe(401)
  })
  it('rejects cross-origin requests and invalid guest scope', async () => {
    expect(
      (await guest(request({ action: 'load', kind: 'view' }, 'https://other.invalid'))).status,
    ).toBe(403)
    expect((await guest(request({ action: 'load', kind: 'manager' }))).status).toBe(404)
    expect(mocks.load).not.toHaveBeenCalled()
  })
  it('marks both guest metadata and image delivery private and non-cacheable', async () => {
    const r = await guest(request({ action: 'load', kind: 'view' }))
    expect(r.status).toBe(200)
    expect(r.headers.get('cache-control')).toBe('no-store, private')
    expect(r.headers.get('referrer-policy')).toBe('no-referrer')
    const image = await guest(
      request({ action: 'image', kind: 'view', albumId: 'a', photoId: 'p', variant: 'display' }),
    )
    expect(image.headers.get('content-type')).toBe('image/webp')
    expect(image.headers.get('cache-control')).toBe('no-store, private')
    expect(image.headers.get('x-robots-tag')).toContain('noindex')
  })
  it('rate-limits uploads before calling the upload service', async () => {
    mocks.rate.mockResolvedValue(false)
    expect((await guest(request({ action: 'init', kind: 'upload' }))).status).toBe(429)
    expect(mocks.init).not.toHaveBeenCalled()
  })
  it('requires the maintenance secret before cleanup can run', async () => {
    vi.stubEnv('CRON_SECRET', 'test-cleanup-secret')
    expect((await cron(new Request('http://localhost:3000/api/cron/media'))).status).toBe(401)
    expect(mocks.cleanup).not.toHaveBeenCalled()
    expect(
      (
        await cron(
          new Request('http://localhost:3000/api/cron/media', {
            headers: { authorization: 'Bearer test-cleanup-secret' },
          }),
        )
      ).status,
    ).toBe(200)
    expect(mocks.cleanup).toHaveBeenCalledOnce()
  })
})
