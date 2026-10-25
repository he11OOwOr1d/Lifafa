import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { familyLink, mutateFamilyLink } from '@/lib/invitations/service'
import { invitationBody, invitationError, invitationHeaders } from '@/lib/invitations/http'
export const runtime = 'nodejs'
type Context = { params: Promise<{ familyId: string }> }
export async function GET(_request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { familyId } = await context.params
    return NextResponse.json(await familyLink(session.user.id, familyId), {
      headers: invitationHeaders,
    })
  } catch (error) {
    return invitationError(error)
  }
}
export async function POST(request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { familyId } = await context.params,
      b = (await invitationBody(request)) as Record<string, unknown>
    return NextResponse.json(
      await mutateFamilyLink(
        session.user.id,
        familyId,
        b?.['action'],
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
      { headers: invitationHeaders },
    )
  } catch (error) {
    return invitationError(error)
  }
}
