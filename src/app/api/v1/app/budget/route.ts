import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { budgetWorkspace, mutateBudget } from '@/lib/budget/service'
import { budgetBody, budgetError } from '@/lib/budget/http'
export const runtime = 'nodejs'
export async function GET() {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const data = await budgetWorkspace(session.user.id)
    return NextResponse.json({ estimatedBudgetPaise: data.budget, version: data.version })
  } catch (error) {
    return budgetError(error)
  }
}
export async function PATCH(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(
      await mutateBudget(
        session.user.id,
        await budgetBody(request),
        'budget',
        undefined,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
    )
  } catch (error) {
    return budgetError(error)
  }
}
