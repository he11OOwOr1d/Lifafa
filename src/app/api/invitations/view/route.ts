import { NextResponse } from 'next/server'
import { guestInvitation } from '@/lib/invitations/service'
import { sameOrigin, invitationHeaders, invitationError } from '@/lib/invitations/http'
import { consumeRateLimit } from '@/lib/security'
import { weddingDatabase } from '@/lib/weddings'
export const runtime = 'nodejs'
export async function POST(request: Request) {
  try {
    sameOrigin(request)
    const token = request.headers.get('authorization')?.replace(/^Bearer /, '') || ''
    if (!/^[A-Za-z0-9_-]{43}$/.test(token))
      return NextResponse.json({ available: false }, { headers: invitationHeaders })
    const { db } = await weddingDatabase(),
      ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
    if (!(await consumeRateLimit(db, 'guest-invitation', ip, 120, 60000)))
      return NextResponse.json(
        { error: 'Please wait a moment and try again.' },
        { status: 429, headers: invitationHeaders },
      )
    const invitation = await guestInvitation(token)
    return NextResponse.json(invitation ? { available: true, invitation } : { available: false }, {
      headers: invitationHeaders,
    })
  } catch (error) {
    return invitationError(error)
  }
}
