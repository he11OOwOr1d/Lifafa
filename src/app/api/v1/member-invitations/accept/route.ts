import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { acceptInvitation } from '@/lib/members/service'
import { memberBody, memberError } from '@/lib/members/http'
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(await acceptInvitation(session.user.id, await memberBody(request)))
  } catch (error) {
    return memberError(error)
  }
}
