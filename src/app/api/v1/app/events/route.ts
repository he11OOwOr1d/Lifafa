import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { listEvents, saveEvent } from '@/lib/events/service'
import { eventBody, eventError } from '@/lib/events/http'
export const runtime = 'nodejs'
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json({ events: await listEvents(session.user.id) })
  } catch (error) {
    return eventError(error)
  }
}
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(
      { event: await saveEvent(session.user.id, await eventBody(request)) },
      { status: 201 },
    )
  } catch (error) {
    return eventError(error)
  }
}
