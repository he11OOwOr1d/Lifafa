import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { buffetWorkspace, mutateBuffet } from '@/lib/buffet/service'
import { EventError } from '@/lib/event-validation'
import { eventError } from '@/lib/events/http'
const headers = { 'Cache-Control': 'no-store, private' }
export const runtime = 'nodejs'
type Context = { params: Promise<{ eventId: string }> }
export async function GET(_request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers })
  try {
    return NextResponse.json(
      await buffetWorkspace(session.user.id, (await context.params).eventId),
      { headers },
    )
  } catch (e) {
    const result = eventError(e)
    result.headers.set('Cache-Control', 'no-store, private')
    return result
  }
}
async function mutation(request: Request, context: Context, action: 'save' | 'remove') {
  const session = await auth()
  if (!session?.user?.id)
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers })
  try {
    if (request.headers.get('origin') !== new URL(request.url).origin)
      throw new EventError('Invalid request origin.', 403)
    const text = await request.text()
    if (new TextEncoder().encode(text).length > 1048576)
      throw new EventError('Menu request is too large.', 413)
    let body: unknown = {}
    try {
      body = text ? JSON.parse(text) : {}
    } catch {
      throw new EventError('Invalid menu request.')
    }
    return NextResponse.json(
      await mutateBuffet(
        session.user.id,
        (await context.params).eventId,
        action,
        body,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
      { headers },
    )
  } catch (e) {
    const result = eventError(e)
    result.headers.set('Cache-Control', 'no-store, private')
    return result
  }
}
export async function PUT(request: Request, context: Context) {
  return mutation(request, context, 'save')
}
export async function DELETE(request: Request, context: Context) {
  return mutation(request, context, 'remove')
}
