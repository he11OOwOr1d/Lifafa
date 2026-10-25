import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { BudgetWorkspace } from '@/components/budget/budget-workspace'
import { budgetTotals, type BudgetData, type Expense } from '@/lib/budget-validation'
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh }) }))
const expense: Expense = {
  id: '012345678901234567890123',
  description: 'Venue booking',
  category: 'Venue',
  categoryId: 'c',
  vendorName: 'Rajmahal',
  estimatedAmountPaise: 20000,
  actualAmountPaise: 10000,
  paidAmountPaise: 5000,
  status: 'PARTIALLY_PAID',
  dueDate: '',
  notes: '',
  version: 0,
  createdAt: '2026-10-01T00:00Z',
  updatedAt: '2026-10-01T00:00Z',
}
const empty: BudgetData = {
  budget: null,
  version: 0,
  expenses: [],
  categories: [],
  totals: budgetTotals(null, []),
}
beforeEach(() => {
  vi.clearAllMocks()
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute('open')
  }
})
describe('Budget workspace', () => {
  it('distinguishes an unset budget from zero and saves zero with request/version headers', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<BudgetWorkspace data={empty} />)
    expect(screen.getAllByText('Not set')).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Set wedding budget' }))
    await userEvent.type(screen.getByLabelText('Wedding budget (INR)'), '0')
    await userEvent.click(screen.getByRole('button', { name: 'Save budget' }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0]?.[1].headers['If-Match']).toBe('"0"')
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body)).toMatchObject({ estimatedBudgetPaise: 0 })
  })
  it('sends integer paise from INR form entries', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    vi.stubGlobal('fetch', fetchMock)
    render(<BudgetWorkspace data={empty} />)
    await userEvent.click(screen.getByRole('button', { name: /Add first expense/ }))
    await userEvent.type(screen.getByLabelText('Description *'), 'Flowers')
    await userEvent.type(screen.getByLabelText('Category *'), 'Decor')
    await userEvent.type(screen.getByLabelText('Estimated amount (INR)'), '1250.29')
    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body).estimatedAmountPaise).toBe(125029)
  })
  it('filters expenses and requires explicit deletion confirmation', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ok: true }) })
    vi.stubGlobal('fetch', fetchMock)
    const data = {
      ...empty,
      expenses: [expense],
      categories: [{ id: 'c', name: 'Venue' }],
      totals: budgetTotals(null, [expense]),
    }
    render(<BudgetWorkspace data={data} />)
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search expenses' }), 'no match')
    expect(screen.getByRole('heading', { name: 'No matching expenses' })).toBeInTheDocument()
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!)
    await userEvent.click(screen.getAllByRole('button', { name: 'View Venue booking' })[0]!)
    await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Delete expense' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0]?.[1].method).toBe('DELETE')
  })
})
