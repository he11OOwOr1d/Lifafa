export const expenseStatuses = {
  PLANNED: 'Planned',
  BOOKED: 'Booked',
  PARTIALLY_PAID: 'Partially paid',
  PAID: 'Paid',
} as const
export const starterCategories = [
  'Venue',
  'Catering',
  'Decor',
  'Outfits',
  'Photography',
  'Travel',
  'Gifts',
  'Other',
]
export type ExpenseStatus = keyof typeof expenseStatuses
export type ExpenseInput = {
  description: string
  category: string
  vendorName: string
  estimatedAmountPaise: number | null
  actualAmountPaise: number | null
  paidAmountPaise: number
  dueDate: string
  status: ExpenseStatus
  notes: string
}
export type Expense = ExpenseInput & {
  id: string
  categoryId: string
  version: number
  createdAt: string
  updatedAt: string
}
export type BudgetCategory = { id: string; name: string }
export type BudgetTotals = {
  budget: number | null
  projected: number
  paid: number
  outstanding: number
  remaining: number | null
  unpriced: number
  expenseCount: number
}
export type BudgetData = {
  budget: number | null
  version: number
  expenses: Expense[]
  categories: BudgetCategory[]
  totals: BudgetTotals
}
export class BudgetError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field?: string,
  ) {
    super(message)
  }
}
// At most 2,000 expenses; even their maximum combined value stays a safe integer.
export const MAX_AMOUNT_PAISE = 1_000_000_000_000
export function moneyPaise(value: unknown, field: string, optional = false): number | null {
  if (value === null || value === undefined) {
    if (optional) return null
    throw new BudgetError('Enter an amount.', 400, field)
  }
  if (
    typeof value !== 'number' ||
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_AMOUNT_PAISE
  )
    throw new BudgetError(
      'Enter a non-negative amount within the supported limit, using whole paise.',
      400,
      field,
    )
  return value
}
export function parseRupees(text: string, field: string, optional = false): number | null {
  const value = text.trim()
  if (!value && optional) return null
  if (!/^\d+(\.\d{1,2})?$/.test(value))
    throw new BudgetError(
      'Enter a non-negative INR amount with at most two decimal places.',
      400,
      field,
    )
  const [whole, fraction = ''] = value.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  return moneyPaise(paise, field, optional)
}
export function rupeesInput(value: number | null) {
  if (value === null) return ''
  return `${Math.floor(value / 100)}${value % 100 ? `.${String(value % 100).padStart(2, '0')}` : ''}`
}
export function formatINR(value: number | null, empty = 'Not entered') {
  return value === null
    ? empty
    : new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        minimumFractionDigits: value % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      }).format(value / 100)
}
export function validateExpense(body: unknown) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  function text(key: string, max: number) {
    const value = b[key] ?? ''
    if (typeof value !== 'string' || value.length > max)
      throw new BudgetError(`Enter ${key} using at most ${max} characters.`, 400, key)
    return value.trim()
  }
  const input: ExpenseInput = {
    description: text('description', 200),
    category: text('category', 80).replace(/\s+/g, ' '),
    vendorName: text('vendorName', 200),
    estimatedAmountPaise: moneyPaise(b['estimatedAmountPaise'], 'estimatedAmountPaise', true),
    actualAmountPaise: moneyPaise(b['actualAmountPaise'], 'actualAmountPaise', true),
    paidAmountPaise: moneyPaise(b['paidAmountPaise'] ?? 0, 'paidAmountPaise')!,
    dueDate: text('dueDate', 10),
    status: b['status'] as ExpenseStatus,
    notes: text('notes', 3000),
  }
  if (!input.description) throw new BudgetError('Describe this expense.', 400, 'description')
  if (!input.category) throw new BudgetError('Choose or enter a category.', 400, 'category')
  if (!Object.hasOwn(expenseStatuses, input.status))
    throw new BudgetError('Choose a valid payment status.', 400, 'status')
  if (input.dueDate) {
    const d = new Date(`${input.dueDate}T12:00:00Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(input.dueDate) ||
      !Number.isFinite(d.getTime()) ||
      d.toISOString().slice(0, 10) !== input.dueDate ||
      input.dueDate < '1900-01-01' ||
      input.dueDate > '2199-12-31'
    )
      throw new BudgetError('Enter a valid payment due date.', 400, 'dueDate')
  }
  const actual = input.actualAmountPaise,
    paid = input.paidAmountPaise
  if (paid > 0 && actual === null)
    throw new BudgetError(
      'Enter the actual/final amount before recording a payment.',
      400,
      'actualAmountPaise',
    )
  if (actual !== null && paid > actual)
    throw new BudgetError(
      'Amount paid cannot exceed the actual/final amount.',
      400,
      'paidAmountPaise',
    )
  if (input.status === 'PARTIALLY_PAID' && (actual === null || paid <= 0 || paid >= actual))
    throw new BudgetError('Partially paid requires 0 < paid < actual/final amount.', 400, 'status')
  if (input.status === 'PAID' && (actual === null || paid !== actual))
    throw new BudgetError(
      'Paid requires the paid amount to equal the actual/final amount.',
      400,
      'status',
    )
  if (['PLANNED', 'BOOKED'].includes(input.status) && paid !== 0)
    throw new BudgetError('Choose Partially paid or Paid when recording a payment.', 400, 'status')
  return input
}
export function projectedAmount(expense: ExpenseInput) {
  return expense.actualAmountPaise ?? expense.estimatedAmountPaise ?? 0
}
export function budgetTotals(budget: number | null, expenses: ExpenseInput[]): BudgetTotals {
  let projected = 0,
    paid = 0,
    unpriced = 0
  for (const expense of expenses) {
    projected += projectedAmount(expense)
    paid += expense.paidAmountPaise
    if (expense.actualAmountPaise === null && expense.estimatedAmountPaise === null) unpriced++
  }
  return {
    budget,
    projected,
    paid,
    outstanding: projected - paid,
    remaining: budget === null ? null : budget - projected,
    unpriced,
    expenseCount: expenses.length,
  }
}
export type ExpenseFilters = {
  search: string
  categoryId: string
  status: string
  outstandingOnly: boolean
}
export const emptyExpenseFilters: ExpenseFilters = {
  search: '',
  categoryId: '',
  status: '',
  outstandingOnly: false,
}
export function filterExpenses(expenses: Expense[], filters: ExpenseFilters) {
  const search = filters.search.trim().toLowerCase()
  return expenses.filter(
    (e) =>
      (!search ||
        e.description.toLowerCase().includes(search) ||
        e.vendorName.toLowerCase().includes(search)) &&
      (!filters.categoryId || e.categoryId === filters.categoryId) &&
      (!filters.status || e.status === filters.status) &&
      (!filters.outstandingOnly || projectedAmount(e) > e.paidAmountPaise),
  )
}
