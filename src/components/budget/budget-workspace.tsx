'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { BudgetDialog } from './budget-dialog'
import { BudgetFigures } from './budget-totals'
import { ExpenseForm, blankExpense } from './expense-form'
import { ExpenseList, ExpenseBadge } from './expense-list'
import {
  BudgetError,
  parseRupees,
  rupeesInput,
  formatINR,
  projectedAmount,
  expenseStatuses,
  filterExpenses,
  emptyExpenseFilters,
  type ExpenseInput,
  type Expense,
  type BudgetData,
} from '@/lib/budget-validation'
import { eventDateLabel } from '@/lib/event-validation'
export function BudgetWorkspace({ data }: { data: BudgetData }) {
  const router = useRouter(),
    [panel, setPanel] = useState<'budget' | 'create' | 'edit' | 'details' | 'delete' | null>(null),
    [selected, setSelected] = useState<Expense | null>(null)
  const [budgetInput, setBudgetInput] = useState(''),
    [createId, setCreateId] = useState(''),
    [requestKey, setRequestKey] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [field, setField] = useState(''),
    [notice, setNotice] = useState(''),
    [filters, setFilters] = useState(emptyExpenseFilters),
    [limit, setLimit] = useState(30)
  useEffect(() => {
    if (error) document.getElementById('budget-error')?.scrollIntoView?.({ block: 'center' })
  }, [error])
  function open(kind: NonNullable<typeof panel>, expense?: Expense) {
    setPanel(kind)
    setSelected(expense ?? null)
    setError('')
    setField('')
    setRequestKey(crypto.randomUUID())
    if (kind === 'budget') setBudgetInput(rupeesInput(data.budget))
    if (kind === 'create')
      setCreateId(
        Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join(''),
      )
  }
  function close() {
    if (!busy) {
      setPanel(null)
      setError('')
    }
  }
  async function save(
    action: 'budget' | 'save' | 'delete',
    input: ExpenseInput | { estimatedBudgetPaise: number } = { ...blankExpense },
  ) {
    if (busy) return
    setBusy(true)
    setError('')
    setField('')
    try {
      const response = await fetch(
        action === 'budget'
          ? '/api/v1/app/budget'
          : `/api/v1/app/expenses${selected ? `/${selected.id}` : ''}`,
        {
          method:
            action === 'delete' ? 'DELETE' : action === 'budget' || selected ? 'PATCH' : 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': requestKey,
            ...(action === 'budget' || selected
              ? { 'If-Match': `"${action === 'budget' ? data.version : selected!.version}"` }
              : {}),
          },
          body: JSON.stringify({ ...input, id: createId }),
        },
      )
      const result = await response.json()
      if (!response.ok) {
        setError(result.error || 'Unable to save this change.')
        setField(result.field || '')
        if (response.status === 409 || response.status === 404) router.refresh()
        return
      }
      setPanel(null)
      setNotice(
        action === 'delete'
          ? 'Expense deleted. Totals updated; no real-world payment was reversed.'
          : action === 'budget'
            ? 'Wedding budget saved.'
            : 'Expense saved. No money was transferred.',
      )
      router.refresh()
    } catch {
      setError('Unable to connect. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  function saveTarget(e: React.FormEvent) {
    e.preventDefault()
    try {
      void save('budget', {
        estimatedBudgetPaise: parseRupees(budgetInput, 'estimatedBudgetPaise')!,
      })
    } catch (err) {
      setError(err instanceof BudgetError ? err.message : 'Enter a valid budget.')
      setField('estimatedBudgetPaise')
    }
  }
  const filtered = filterExpenses(data.expenses, filters),
    visible = filtered.slice(0, limit),
    hasFilters = Object.values(filters).some(Boolean)
  return (
    <div>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
            Budget & commitments · INR
          </p>
          <h1 className="display text-plum max-w-2xl text-4xl sm:text-5xl">
            A little clarity for every celebration
          </h1>
          <p className="text-ink-muted mt-3 text-sm">
            Plan your spending and keep every commitment in view.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button disabled={busy} className="btn-secondary" onClick={() => open('budget')}>
            {data.budget === null ? 'Set wedding budget' : 'Edit wedding budget'}
          </button>
          <button disabled={busy} className="btn-primary" onClick={() => open('create')}>
            ＋ Add expense
          </button>
        </div>
      </div>
      <p className="text-ink-subtle mb-6 text-xs">
        A shared wedding-wide budget in INR. Recording payments here does not transfer money.
      </p>
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-5 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      <BudgetFigures totals={data.totals} />
      {!data.expenses.length ? (
        <section className="card mt-7 px-5 py-16 text-center">
          <span
            aria-hidden="true"
            className="bg-plum-soft text-plum mx-auto mb-6 flex size-16 items-center justify-center rounded-xl text-3xl"
          >
            ₹
          </span>
          <h2 className="display text-plum text-3xl">
            Give your celebration a little financial clarity
          </h2>
          <p className="text-ink-muted mx-auto mt-4 max-w-lg text-sm leading-relaxed">
            {data.budget === null
              ? 'Set a shared spending target, then record the expenses that bring your wedding together.'
              : 'Your wedding budget is set. Add your first expense to start tracking commitments and payments.'}
          </p>
          <button disabled={busy} className="btn-primary mt-7" onClick={() => open('create')}>
            ＋ Add first expense
          </button>
        </section>
      ) : (
        <>
          <section
            className="card my-7 grid items-end gap-4 p-4 sm:p-5 lg:grid-cols-4"
            aria-label="Expense filters"
          >
            <label className="event-label">
              Search expenses
              <input
                type="search"
                className="event-input"
                placeholder="Description or vendor"
                value={filters.search}
                onChange={(e) => {
                  setFilters({ ...filters, search: e.target.value })
                  setLimit(30)
                }}
              />
            </label>
            <label className="event-label">
              Category filter
              <select
                className="event-input"
                value={filters.categoryId}
                onChange={(e) => {
                  setFilters({ ...filters, categoryId: e.target.value })
                  setLimit(30)
                }}
              >
                <option value="">All categories</option>
                {data.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="event-label">
              Payment status filter
              <select
                className="event-input"
                value={filters.status}
                onChange={(e) => {
                  setFilters({ ...filters, status: e.target.value })
                  setLimit(30)
                }}
              >
                <option value="">All statuses</option>
                {Object.entries(expenseStatuses).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="btn-secondary text-xs"
              aria-pressed={filters.outstandingOnly}
              onClick={() => {
                setFilters({ ...filters, outstandingOnly: !filters.outstandingOnly })
                setLimit(30)
              }}
            >
              Outstanding payments
            </button>
            {hasFilters && (
              <div className="flex flex-wrap items-center gap-3 lg:col-span-4">
                <p className="text-ink-muted text-xs">
                  Active filters:{' '}
                  {[
                    filters.search ? `Search: ${filters.search}` : '',
                    data.categories.find((c) => c.id === filters.categoryId)?.name,
                    expenseStatuses[filters.status as keyof typeof expenseStatuses],
                    filters.outstandingOnly ? 'Outstanding payments' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <button
                  className="text-plum min-h-11 text-xs font-semibold underline"
                  onClick={() => {
                    setFilters(emptyExpenseFilters)
                    setLimit(30)
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="display text-plum text-2xl">Recorded expenses</h2>
            <p className="text-ink-subtle text-xs">
              Showing {visible.length} of {filtered.length} · Newest first
            </p>
          </div>
          {!visible.length ? (
            <div className="card p-10 text-center">
              <h3 className="display text-plum text-2xl">No matching expenses</h3>
              <button
                className="btn-secondary mt-5"
                onClick={() => setFilters(emptyExpenseFilters)}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <ExpenseList
              expenses={visible}
              busy={busy}
              onDetails={(e) => open('details', e)}
              onEdit={(e) => open('edit', e)}
            />
          )}{' '}
          {filtered.length > limit && (
            <button className="btn-secondary mt-5" onClick={() => setLimit(limit + 30)}>
              Show more expenses
            </button>
          )}
        </>
      )}
      {panel && (
        <BudgetDialog
          title={
            panel === 'budget'
              ? data.budget === null
                ? 'Set wedding budget'
                : 'Edit wedding budget'
              : panel === 'create'
                ? 'Add expense'
                : panel === 'edit'
                  ? 'Edit expense'
                  : panel === 'delete'
                    ? 'Delete this expense?'
                    : selected?.description || 'Expense details'
          }
          drawer={panel === 'create' || panel === 'edit'}
          busy={busy}
          onClose={close}
        >
          {error && (
            <p
              id="budget-error"
              role="alert"
              className="mx-5 mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {panel === 'budget' ? (
            <form onSubmit={saveTarget}>
              <div className="space-y-5 p-5 sm:p-7">
                <p className="text-ink-muted text-sm">
                  Your shared spending target for the whole wedding.
                </p>
                <label className="event-label">
                  Wedding budget (INR)
                  <input
                    className="event-input"
                    type="text"
                    inputMode="decimal"
                    value={budgetInput}
                    required
                    disabled={busy}
                    aria-invalid={field === 'estimatedBudgetPaise'}
                    onChange={(e) => setBudgetInput(e.target.value)}
                  />
                </label>
                <p className="text-ink-subtle text-xs">
                  Enter a non-negative amount. ₹0 is a valid budget.
                </p>
              </div>
              <div className="event-actions">
                <button disabled={busy} className="btn-secondary" type="button" onClick={close}>
                  Cancel
                </button>
                <button disabled={busy} className="btn-primary" type="submit">
                  {busy ? 'Saving…' : 'Save budget'}
                </button>
              </div>
            </form>
          ) : panel === 'create' || panel === 'edit' ? (
            <ExpenseForm
              key={`${panel}-${selected?.id || createId}`}
              initial={selected ?? blankExpense}
              categories={data.categories}
              busy={busy}
              editing={panel === 'edit'}
              field={field}
              onSave={(input) => void save('save', input)}
              onClose={close}
              onError={(message, name) => {
                setError(message)
                setField(name)
              }}
            />
          ) : panel === 'details' && selected ? (
            <>
              <div className="space-y-5 p-5 sm:p-7">
                <ExpenseBadge expense={selected} />
                <dl className="grid gap-5 text-sm sm:grid-cols-2">
                  {[
                    ['Category', selected.category],
                    ['Vendor/payee', selected.vendorName || 'Not entered'],
                    ['Estimated amount', formatINR(selected.estimatedAmountPaise)],
                    ['Actual/final amount', formatINR(selected.actualAmountPaise)],
                    ['Amount paid', formatINR(selected.paidAmountPaise)],
                    [
                      'Outstanding',
                      selected.actualAmountPaise === null && selected.estimatedAmountPaise === null
                        ? 'Not known'
                        : formatINR(projectedAmount(selected) - selected.paidAmountPaise),
                    ],
                    [
                      'Payment due date',
                      selected.dueDate ? eventDateLabel(selected.dueDate) : 'No due date',
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-ink-subtle text-xs uppercase">{label}</dt>
                      <dd className="mt-2 font-semibold break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div>
                  <h3 className="display text-plum text-xl">Notes</h3>
                  <p className="text-ink-muted mt-3 text-sm break-words whitespace-pre-wrap">
                    {selected.notes || 'No notes added yet.'}
                  </p>
                </div>
                <p className="text-ink-subtle text-xs">
                  Recorded payments are made outside Lifafa.
                </p>
              </div>
              <div className="event-actions">
                <button
                  disabled={busy}
                  className="min-h-11 px-3 text-sm text-red-800 underline"
                  onClick={() => open('delete', selected)}
                >
                  Delete expense
                </button>
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Done
                </button>
                <button
                  disabled={busy}
                  className="btn-primary"
                  onClick={() => open('edit', selected)}
                >
                  Edit expense
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4 p-5 sm:p-7">
                <p className="text-ink-muted text-sm leading-relaxed">
                  Deleting “{selected?.description}” permanently removes its recorded amounts from
                  the wedding totals.
                </p>
                <p className="text-ink-subtle text-xs">
                  This does not reverse any real-world payment. Deletion cannot be undone.
                </p>
              </div>
              <div className="event-actions">
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Keep expense
                </button>
                <button
                  disabled={busy}
                  className="min-h-11 rounded-lg bg-red-800 px-5 text-sm font-semibold text-white"
                  onClick={() => void save('delete')}
                >
                  {busy ? 'Deleting…' : 'Delete expense'}
                </button>
              </div>
            </>
          )}
        </BudgetDialog>
      )}
    </div>
  )
}
