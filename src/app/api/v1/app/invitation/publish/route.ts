import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { mutateInvitation } from '@/lib/invitations/service'
import { invitationBody, invitationError, invitationHeaders } from '@/lib/invitations/http'
export const runtime = 'nodejs'
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(
      await mutateInvitation(
        session.user.id,
        'publish',
        await invitationBody(request),
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
