import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { budgetWorkspace, mutateBudget } from '@/lib/budget/service'
import { budgetBody, budgetError } from '@/lib/budget/http'
import { filterExpenses, BudgetError } from '@/lib/budget-validation'
export const runtime = 'nodejs'
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const data = await budgetWorkspace(session.user.id),
      p = new URL(request.url).searchParams,
      rows = filterExpenses(data.expenses, {
        search: p.get('search') || '',
        categoryId: p.get('categoryId') || '',
        status: p.get('status') || '',
        outstandingOnly: p.get('outstanding') === 'true',
      }),
      cursor = p.get('cursor'),
      start = cursor ? rows.findIndex((e) => e.id === cursor) + 1 : 0
    if (cursor && !start) throw new BudgetError('Invalid expense cursor.')
    const expenses = rows.slice(start, start + 50)
    return NextResponse.json({
      expenses,
      nextCursor: start + expenses.length < rows.length ? expenses.at(-1)?.id : null,
    })
  } catch (error) {
    return budgetError(error)
  }
}
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(
      await mutateBudget(
        session.user.id,
        await budgetBody(request),
        'save',
        undefined,
        null,
        request.headers.get('Idempotency-Key'),
      ),
      { status: 201 },
    )
  } catch (error) {
    return budgetError(error)
  }
}
