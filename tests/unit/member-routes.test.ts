import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  overview: vi.fn(),
  invite: vi.fn(),
  accept: vi.fn(),
  register: vi.fn(),
  preview: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/auth', () => ({ auth: mocks.auth }))
vi.mock('@/lib/members/service', () => ({
  memberOverview: mocks.overview,
  inviteMember: mocks.invite,
  acceptInvitation: mocks.accept,
  registerInvitedMember: mocks.register,
  previewInvitation: mocks.preview,
  MemberError: class MemberError extends Error {
    constructor(message: string, public status = 400) { super(message) }
  },
}))
vi.mock('@/lib/members/mutations', () => ({ updateMember: mocks.update }))

import { GET, POST as invitePost } from '@/app/api/v1/app/member-invitations/route'
import { POST as acceptPost } from '@/app/api/v1/member-invitations/accept/route'
import { POST as registerPost } from '@/app/api/v1/member-invitations/register/route'
import { POST as previewPost } from '@/app/api/v1/member-invitations/preview/route'
import { PATCH, DELETE } from '@/app/api/v1/app/members/[memberId]/route'

const url = 'https://lifafa.test/api'
const memberRequest = (body: string, origin = 'https://lifafa.test') =>
  new Request(url, { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body })

beforeEach(() => {
  vi.clearAllMocks()
  mocks.auth.mockResolvedValue(null)
  mocks.overview.mockResolvedValue({ role: 'ADMIN', members: [], invitations: [] })
  mocks.invite.mockResolvedValue({ ok: true })
  mocks.accept.mockResolvedValue({ ok: true })
  mocks.register.mockResolvedValue({ ok: true, email: 'guest@example.com' })
  mocks.preview.mockResolvedValue({ email: 'guest@example.com' })
  mocks.update.mockResolvedValue({ ok: true, self: false })
})

describe('member route authorization and request validation', () => {
  it('requires a session for roster, invite, accept and member mutation routes', async () => {
    expect((await GET()).status).toBe(401)
    expect((await invitePost(memberRequest('{}'))).status).toBe(401)
    expect((await acceptPost(memberRequest('{"token":"x"}'))).status).toBe(401)
    expect((await PATCH(memberRequest('{"role":"ADMIN"}'), { params: Promise.resolve({ memberId: '507f1f77bcf86cd799439011' }) })).status).toBe(401)
    expect((await DELETE(memberRequest('{}'), { params: Promise.resolve({ memberId: '507f1f77bcf86cd799439011' }) })).status).toBe(401)
    expect(mocks.overview).not.toHaveBeenCalled()
    expect(mocks.invite).not.toHaveBeenCalled()
    expect(mocks.accept).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('allows public invite preview but enforces same-origin and JSON bodies', async () => {
    expect((await previewPost(memberRequest('{"token":"' + 'a'.repeat(64) + '"}'))).status).toBe(200)
    expect((await previewPost(memberRequest('{}', 'https://attacker.test'))).status).toBe(403)
    expect((await previewPost(memberRequest('{'))).status).toBe(400)
    expect(mocks.preview).toHaveBeenCalledOnce()
  })

  it('rejects oversized member bodies before calling mutation services', async () => {
    mocks.auth.mockResolvedValue({ user: { id: '507f1f77bcf86cd799439011' } })
    const oversized = memberRequest(JSON.stringify({ data: 'x'.repeat(8193) }))
    expect((await invitePost(oversized)).status).toBe(413)
    expect(mocks.invite).not.toHaveBeenCalled()
  })

  it('requires same origin for authenticated member mutations', async () => {
    mocks.auth.mockResolvedValue({ user: { id: '507f1f77bcf86cd799439011' } })
    expect((await acceptPost(memberRequest('{"token":"' + 'a'.repeat(64) + '"}', 'https://attacker.test'))).status).toBe(403)
    expect((await PATCH(memberRequest('{"role":"ADMIN"}', 'https://attacker.test'), { params: Promise.resolve({ memberId: '507f1f77bcf86cd799439011' }) })).status).toBe(403)
    expect(mocks.accept).not.toHaveBeenCalled()
    expect(mocks.update).not.toHaveBeenCalled()
  })

  it('prevents a signed-in user from using the invited account creation endpoint', async () => {
    mocks.auth.mockResolvedValue({ user: { id: '507f1f77bcf86cd799439011' } })
    expect((await registerPost(memberRequest('{"token":"' + 'a'.repeat(64) + '","name":"Guest","password":"dummy-long-password"}'))).status).toBe(409)
    expect(mocks.register).not.toHaveBeenCalled()
  })

  it('passes the authenticated principal and concurrency headers to member mutation service', async () => {
    mocks.auth.mockResolvedValue({ user: { id: '507f1f77bcf86cd799439011' } })
    const req = new Request(url, { method: 'PATCH', headers: { origin: 'https://lifafa.test', 'content-type': 'application/json', 'If-Match': '"3"' }, body: '{"role":"ORGANISER"}' })
    expect((await PATCH(req, { params: Promise.resolve({ memberId: '507f1f77bcf86cd799439012' }) })).status).toBe(200)
    expect(mocks.update).toHaveBeenCalledWith('507f1f77bcf86cd799439011', '507f1f77bcf86cd799439012', 'role', { role: 'ORGANISER' }, '"3"', null)
  })
})
