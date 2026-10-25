import { NextResponse } from 'next/server'
import { BudgetError } from '@/lib/budget-validation'
export async function budgetBody(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new BudgetError('Invalid request origin.', 403)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > 16384)
    throw new BudgetError('Request is too large.', 413)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new BudgetError('Invalid request.')
  }
}
export function budgetError(error: unknown) {
  return NextResponse.json(
    {
      error:
        error instanceof BudgetError
          ? error.message
          : 'Budget data is temporarily unavailable. Please try again.',
      field: error instanceof BudgetError ? error.field : undefined,
    },
    { status: error instanceof BudgetError ? error.status : 503 },
  )
}
