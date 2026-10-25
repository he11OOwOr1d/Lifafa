import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { invitationWorkspace, previewInvitation, mutateInvitation } from '@/lib/invitations/service'
import { invitationBody, invitationError, invitationHeaders } from '@/lib/invitations/http'
export const runtime = 'nodejs'
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const p = new URL(request.url).searchParams
    return NextResponse.json(
      p.has('preview')
        ? { preview: await previewInvitation(session.user.id, p.get('familyId') || undefined) }
        : await invitationWorkspace(session.user.id),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
export async function PATCH(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(
      await mutateInvitation(
        session.user.id,
        'save',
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
