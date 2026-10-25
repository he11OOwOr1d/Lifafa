import { NextResponse } from 'next/server'
import { guestRsvp, mutateRsvp } from '@/lib/rsvp/service'
import {
  invitationBody,
  invitationError,
  invitationHeaders,
  sameOrigin,
} from '@/lib/invitations/http'
import { InvitationError } from '@/lib/invitation-validation'
import { consumeRateLimit } from '@/lib/security'
import { weddingDatabase } from '@/lib/weddings'
export const runtime = 'nodejs'
export async function POST(request: Request) {
  try {
    sameOrigin(request)
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '') || ''
    if (!/^[A-Za-z0-9_-]{43}$/.test(token))
      throw new InvitationError('Invitation currently unavailable.', 404)
    const { db } = await weddingDatabase(),
      ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    if (!(await consumeRateLimit(db, 'guest-rsvp', ip, 120, 60000)))
      throw new InvitationError('Please wait a moment and try again.', 429)
    const body = (await invitationBody(request)) as Record<string, unknown>
    return NextResponse.json(
      body['action'] === 'load'
        ? await guestRsvp(token)
        : await mutateRsvp({ token }, body, request.headers.get('Idempotency-Key'), null),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
