import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { budgetWorkspace, mutateBudget } from '@/lib/budget/service'
import { budgetBody, budgetError } from '@/lib/budget/http'
import { BudgetError } from '@/lib/budget-validation'
export const runtime = 'nodejs'
type Context = { params: Promise<{ expenseId: string }> }
export async function GET(_request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { expenseId } = await context.params,
      data = await budgetWorkspace(session.user.id),
      expense = data.expenses.find((e) => e.id === expenseId)
    if (!expense) throw new BudgetError('Expense not found.', 404)
    return NextResponse.json({ expense })
  } catch (error) {
    return budgetError(error)
  }
}
async function mutate(request: Request, context: Context, action: 'save' | 'delete') {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { expenseId } = await context.params
    return NextResponse.json(
      await mutateBudget(
        session.user.id,
        await budgetBody(request),
        action,
        expenseId,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      ),
    )
  } catch (error) {
    return budgetError(error)
  }
}
export async function PATCH(request: Request, context: Context) {
  return mutate(request, context, 'save')
}
export async function DELETE(request: Request, context: Context) {
  return mutate(request, context, 'delete')
}
