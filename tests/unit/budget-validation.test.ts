import { describe, it, expect } from 'vitest'
import {
  parseRupees,
  rupeesInput,
  validateExpense,
  budgetTotals,
  filterExpenses,
  emptyExpenseFilters,
  formatINR,
  MAX_AMOUNT_PAISE,
  type ExpenseInput,
  type Expense,
} from '@/lib/budget-validation'
const base: ExpenseInput = {
  description: 'Venue booking',
  category: 'Venue',
  vendorName: 'Rajmahal Palace',
  estimatedAmountPaise: null,
  actualAmountPaise: null,
  paidAmountPaise: 0,
  dueDate: '',
  status: 'PLANNED',
  notes: '',
}
describe('budget amounts and rules', () => {
  it('converts decimal INR exactly and rejects fractions of a paise, exponent notation and negatives', () => {
    expect(parseRupees('0.10', 'amount')).toBe(10)
    expect(parseRupees('125000.29', 'amount')).toBe(12500029)
    expect(rupeesInput(12500029)).toBe('125000.29')
    for (const value of ['-1', '1.001', '1e3', 'Infinity', '12,000', ''])
      expect(() => parseRupees(value, 'amount')).toThrow()
    expect(parseRupees('', 'amount', true)).toBeNull()
    expect(parseRupees('0', 'amount', true)).toBe(0)
  })
  it('accepts only bounded integer paise in API amounts', () => {
    for (const value of [1.1, -1, NaN, Infinity, MAX_AMOUNT_PAISE + 1, '100'])
      expect(() => validateExpense({ ...base, estimatedAmountPaise: value })).toThrow()
    expect(validateExpense({ ...base, actualAmountPaise: 0 }).actualAmountPaise).toBe(0)
  })
  it('requires description, category, valid dates, and payment status', () => {
    for (const input of [
      { description: '' },
      { category: '' },
      { status: 'UNKNOWN' },
      { dueDate: '2027-02-30' },
    ])
      expect(() => validateExpense({ ...base, ...input })).toThrow()
    expect(validateExpense({ ...base, category: '  Venue  &   decor ' }).category).toBe(
      'Venue & decor',
    )
  })
  it('enforces actual amounts for payments and status consistency', () => {
    for (const input of [
      { paidAmountPaise: 10 },
      { actualAmountPaise: 100, paidAmountPaise: 101, status: 'PAID' },
      { actualAmountPaise: 100, paidAmountPaise: 0, status: 'PARTIALLY_PAID' },
      { actualAmountPaise: 100, paidAmountPaise: 100, status: 'PARTIALLY_PAID' },
      { actualAmountPaise: 100, paidAmountPaise: 50, status: 'PAID' },
      { actualAmountPaise: 100, paidAmountPaise: 10, status: 'BOOKED' },
    ])
      expect(() => validateExpense({ ...base, ...input })).toThrow()
    expect(
      validateExpense({
        ...base,
        actualAmountPaise: 100,
        paidAmountPaise: 20,
        status: 'PARTIALLY_PAID',
      }).paidAmountPaise,
    ).toBe(20)
    expect(
      validateExpense({ ...base, actualAmountPaise: 100, paidAmountPaise: 100, status: 'PAID' })
        .status,
    ).toBe('PAID')
  })
  it('uses actual over estimates including zero and keeps exact totals', () => {
    const rows = [
      { ...base, estimatedAmountPaise: 100, actualAmountPaise: 0 },
      { ...base, estimatedAmountPaise: 10 },
      { ...base, actualAmountPaise: 20, paidAmountPaise: 10, status: 'PARTIALLY_PAID' as const },
      base,
    ]
    expect(budgetTotals(25, rows)).toEqual({
      budget: 25,
      projected: 30,
      paid: 10,
      outstanding: 20,
      remaining: -5,
      unpriced: 1,
      expenseCount: 4,
    })
    expect(budgetTotals(null, []).remaining).toBeNull()
    expect(budgetTotals(0, []).remaining).toBe(0)
  })
  it('keeps missing amounts distinct from zero and filters outstanding/search/status', () => {
    expect(formatINR(null)).toBe('Not entered')
    expect(formatINR(0)).toBe('₹0')
    expect(formatINR(12500029)).toBe('₹1,25,000.29')
    const rows = [
      { ...base, id: 'a', categoryId: 'v', estimatedAmountPaise: 100 },
      {
        ...base,
        id: 'b',
        categoryId: 'v',
        actualAmountPaise: 100,
        paidAmountPaise: 100,
        status: 'PAID',
      },
    ] as Expense[]
    expect(
      filterExpenses(rows, { ...emptyExpenseFilters, search: 'rajmahal', outstandingOnly: true }),
    ).toHaveLength(1)
    expect(filterExpenses(rows, { ...emptyExpenseFilters, status: 'PAID' })).toHaveLength(1)
  })
  it('keeps the maximum bounded ledger total within safe integer arithmetic', () => {
    const rows = Array.from({ length: 2000 }, () => ({
      ...base,
      estimatedAmountPaise: MAX_AMOUNT_PAISE,
    }))
    expect(Number.isSafeInteger(budgetTotals(0, rows).projected)).toBe(true)
  })
})
