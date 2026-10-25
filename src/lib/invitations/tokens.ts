import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import { InvitationError } from '@/lib/invitation-validation'
export function invitationTokenHash(token: string) {
  return createHash('sha256').update(token).digest('hex')
}
export function deriveInvitationToken(
  id: string,
  nonce: string,
  weddingId: string,
  familyId: string,
) {
  const secret =
    process.env['INVITATION_TOKEN_SECRET'] ||
    process.env['AUTH_SECRET'] ||
    process.env['NEXTAUTH_SECRET']
  if (!secret || secret.length < 32)
    throw new InvitationError('Invitation security configuration is unavailable.', 503)
  return createHmac('sha256', secret)
    .update(`lifafa:family-invitation:v1:${id}:${nonce}:${weddingId}:${familyId}`)
    .digest('base64url')
}
export function newTokenNonce() {
  return randomBytes(32).toString('hex')
}
export function tokenMatchesHash(token: string, hash: string) {
  if (!/^[a-f0-9]{64}$/.test(hash)) return false
  return timingSafeEqual(Buffer.from(invitationTokenHash(token), 'hex'), Buffer.from(hash, 'hex'))
}
