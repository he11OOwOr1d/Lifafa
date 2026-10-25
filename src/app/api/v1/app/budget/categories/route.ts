import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { budgetWorkspace } from '@/lib/budget/service'
import { budgetError } from '@/lib/budget/http'
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json({ categories: (await budgetWorkspace(session.user.id)).categories })
  } catch (error) {
    return budgetError(error)
  }
}
