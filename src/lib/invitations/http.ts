import { NextResponse } from 'next/server'
import { InvitationError } from '@/lib/invitation-validation'
export const invitationHeaders = {
  'Cache-Control': 'no-store, private',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
}
export function sameOrigin(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new InvitationError('Invalid request origin.', 403)
}
export async function invitationBody(request: Request) {
  sameOrigin(request)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > 16384)
    throw new InvitationError('Request is too large.', 413)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new InvitationError('Invalid request.')
  }
}
export function invitationError(error: unknown) {
  return NextResponse.json(
    {
      error:
        error instanceof InvitationError
          ? error.message
          : 'Invitations are temporarily unavailable. Please try again.',
      field: error instanceof InvitationError ? error.field : undefined,
    },
    { status: error instanceof InvitationError ? error.status : 503, headers: invitationHeaders },
  )
}
