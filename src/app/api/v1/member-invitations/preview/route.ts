import { NextResponse } from 'next/server'
import { previewInvitation } from '@/lib/members/service'
import { memberBody, memberError } from '@/lib/members/http'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  try {
    const body = await memberBody(request)
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    return NextResponse.json(await previewInvitation(body, ip), {
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch (error) {
    return memberError(error)
  }
}
