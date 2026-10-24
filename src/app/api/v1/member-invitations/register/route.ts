import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { registerInvitedMember } from '@/lib/members/service'
import { memberBody, memberError } from '@/lib/members/http'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const body = await memberBody(request)
    if ((await auth())?.user?.id) {
      return NextResponse.json(
        { error: 'Sign out before creating an invited account.' },
        { status: 409 },
      )
    }
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    return NextResponse.json(await registerInvitedMember(body, ip), {
      status: 201,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    return memberError(error)
  }
}
