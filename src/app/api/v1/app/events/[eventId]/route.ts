import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { saveEvent } from '@/lib/events/service'
import { eventBody, eventError } from '@/lib/events/http'
export const runtime = 'nodejs'
export async function PATCH(request: Request, context: { params: Promise<{ eventId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { eventId } = await context.params
    return NextResponse.json({
      event: await saveEvent(session.user.id, await eventBody(request), eventId),
    })
  } catch (error) {
    return eventError(error)
  }
}
