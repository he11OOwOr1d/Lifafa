import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { memberBody, memberError } from '@/lib/members/http'
import { updateMember } from '@/lib/members/mutations'
export const runtime = 'nodejs'
type Context = { params: Promise<{ memberId: string }> }
async function mutate(request: Request, context: Context, action: 'role' | 'remove') {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const body = await memberBody(request)
    const { memberId } = await context.params
    return NextResponse.json(
      await updateMember(
        session.user.id,
        memberId,
        action,
        body,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
    )
  } catch (error) {
    return memberError(error)
  }
}
export async function PATCH(request: Request, context: Context) {
  return mutate(request, context, 'role')
}
export async function DELETE(request: Request, context: Context) {
  return mutate(request, context, 'remove')
}
