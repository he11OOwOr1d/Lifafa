// @vitest-environment node
import { afterEach, describe, it, expect, vi } from 'vitest'
import {
  deriveInvitationToken,
  newTokenNonce,
  invitationTokenHash,
  tokenMatchesHash,
} from '@/lib/invitations/tokens'
afterEach(() => vi.unstubAllEnvs())
describe('family invitation tokens', () => {
  it('derives stable, opaque, purpose/resource-specific bearer tokens without storing them', () => {
    vi.stubEnv('INVITATION_TOKEN_SECRET', 'secret'.repeat(12))
    const nonce = newTokenNonce(),
      token = deriveInvitationToken('cap', nonce, 'wedding', 'family')
    expect(nonce).toMatch(/^[a-f0-9]{64}$/)
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(deriveInvitationToken('cap', nonce, 'wedding', 'family')).toBe(token)
    expect(deriveInvitationToken('cap', nonce, 'wedding', 'other')).not.toBe(token)
    expect(tokenMatchesHash(token, invitationTokenHash(token))).toBe(true)
    expect(tokenMatchesHash('wrong', invitationTokenHash(token))).toBe(false)
  })
  it('requires a strong configured secret', () => {
    vi.stubEnv('INVITATION_TOKEN_SECRET', 'short')
    expect(() => deriveInvitationToken('a', 'b', 'c', 'd')).toThrow('configuration')
  })
})
