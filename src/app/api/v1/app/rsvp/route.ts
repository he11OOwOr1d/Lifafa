import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { rsvpWorkspace, mutateRsvp } from '@/lib/rsvp/service'
import { invitationBody, invitationError, invitationHeaders } from '@/lib/invitations/http'
export const runtime = 'nodejs'
export async function GET() {
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json(
      { error: 'Sign in required.' },
      { status: 401, headers: invitationHeaders },
    )
  try {
    return NextResponse.json(await rsvpWorkspace(session.user.id), { headers: invitationHeaders })
  } catch (error) {
    return invitationError(error)
  }
}
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json(
      { error: 'Sign in required.' },
      { status: 401, headers: invitationHeaders },
    )
  try {
    return NextResponse.json(
      await mutateRsvp(
        { userId: session.user.id },
        await invitationBody(request),
        request.headers.get('Idempotency-Key'),
        request.headers.get('If-Match'),
      ),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
