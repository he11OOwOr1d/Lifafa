// @vitest-environment node
import { describe, it, expect, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ auth: vi.fn(), workspace: vi.fn() }))
vi.mock('@/auth', () => ({ auth: mocks.auth }))
vi.mock('@/lib/families/service', () => ({ familyWorkspace: mocks.workspace }))
import { GET } from '@/app/api/v1/app/families/export/route'
describe('family export authorization', () => {
  it('rejects anonymous requests and Organisers', async () => {
    mocks.auth.mockResolvedValue(null)
    expect((await GET(new Request('https://lifafa.test/api/v1/app/families/export'))).status).toBe(
      401,
    )
    mocks.auth.mockResolvedValue({ user: { id: 'actor' } })
    mocks.workspace.mockResolvedValue({ role: 'ORGANISER', families: [], events: [] })
    expect((await GET(new Request('https://lifafa.test/api/v1/app/families/export'))).status).toBe(
      403,
    )
  })
  it('exports only selected families without private notes', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 'actor' } })
    mocks.workspace.mockResolvedValue({
      role: 'ADMIN',
      families: [
        {
          familyName: 'A',
          contactName: 'Neha',
          phone: '+919876543210',
          email: '',
          tags: [],
          eventIds: [],
          state: 'ACTIVE',
          notes: 'PRIVATE',
        },
        {
          familyName: 'B',
          contactName: 'Raj',
          phone: '+12025550101',
          email: '',
          tags: [],
          eventIds: [],
          state: 'ARCHIVED',
          notes: 'PRIVATE',
        },
      ],
      events: [],
    })
    const response = await GET(
      new Request('https://lifafa.test/api/v1/app/families/export?scope=active'),
    )
    expect(response.status).toBe(200)
    const csv = await response.text()
    expect(csv).toContain('Neha')
    expect(csv).not.toContain('Raj')
    expect(csv).not.toContain('PRIVATE')
    expect(response.headers.get('Cache-Control')).toBe('no-store')
  })
})
