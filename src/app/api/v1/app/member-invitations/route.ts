import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { inviteMember, memberOverview } from '@/lib/members/service'
import { memberBody, memberError } from '@/lib/members/http'
export const runtime = 'nodejs'
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(await memberOverview(session.user.id), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    return memberError(error)
  }
}
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const body = await memberBody(request)
    const bodyRequestKey =
      body &&
      typeof body === 'object' &&
      'requestKey' in body &&
      typeof body.requestKey === 'string'
        ? body.requestKey
        : ''
    const requestKey = (request.headers.get('Idempotency-Key') || bodyRequestKey).trim()
    return NextResponse.json(
      await inviteMember(
        session.user.id,
        body,
        process.env['APP_BASE_URL'] || new URL(request.url).origin,
        requestKey,
      ),
      { status: 201 },
    )
  } catch (error) {
    return memberError(error)
  }
}
