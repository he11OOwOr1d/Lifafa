import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { normalizeCover } from '@/lib/invitations/cover'
import { mutateInvitation } from '@/lib/invitations/service'
import {
  sameOrigin,
  invitationBody,
  invitationError,
  invitationHeaders,
} from '@/lib/invitations/http'
import { InvitationError } from '@/lib/invitation-validation'
export const runtime = 'nodejs'
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    sameOrigin(request)
    const length = Number(request.headers.get('content-length') || 0)
    if (length > 2200000) throw new InvitationError('Choose an image up to 2 MB.', 413)
    const form = await request.formData(),
      file = form.get('cover')
    if (!(file instanceof File)) throw new InvitationError('Choose a cover image.')
    const cover = await normalizeCover(Buffer.from(await file.arrayBuffer()))
    return NextResponse.json(
      await mutateInvitation(
        session.user.id,
        'cover',
        cover,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
export async function DELETE(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    await invitationBody(request)
    return NextResponse.json(
      await mutateInvitation(
        session.user.id,
        'cover',
        null,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
