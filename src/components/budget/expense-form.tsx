'use client'
import { useState } from 'react'
import {
  expenseStatuses,
  starterCategories,
  parseRupees,
  rupeesInput,
  BudgetError,
  type ExpenseInput,
  type BudgetCategory,
} from '@/lib/budget-validation'
export const blankExpense: ExpenseInput = {
  description: '',
  category: '',
  vendorName: '',
  estimatedAmountPaise: null,
  actualAmountPaise: null,
  paidAmountPaise: 0,
  dueDate: '',
  status: 'PLANNED',
  notes: '',
}
export function ExpenseForm({
  initial,
  categories,
  busy,
  editing,
  field,
  onSave,
  onClose,
  onError,
}: {
  initial: ExpenseInput
  categories: BudgetCategory[]
  busy: boolean
  editing: boolean
  field: string
  onSave: (input: ExpenseInput) => void
  onClose: () => void
  onError: (message: string, field: string) => void
}) {
  const [input, setInput] = useState(initial),
    [amounts, setAmounts] = useState({
      estimatedAmountPaise: rupeesInput(initial.estimatedAmountPaise),
      actualAmountPaise: rupeesInput(initial.actualAmountPaise),
      paidAmountPaise: rupeesInput(initial.paidAmountPaise),
    })
  function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      onSave({
        ...input,
        estimatedAmountPaise: parseRupees(
          amounts.estimatedAmountPaise,
          'estimatedAmountPaise',
          true,
        ),
        actualAmountPaise: parseRupees(amounts.actualAmountPaise, 'actualAmountPaise', true),
        paidAmountPaise: parseRupees(amounts.paidAmountPaise, 'paidAmountPaise')!,
      })
    } catch (error) {
      onError(
        error instanceof BudgetError ? error.message : 'Enter valid amounts.',
        error instanceof BudgetError ? error.field || '' : '',
      )
    }
  }
  const categoryNames = Array.from(
    new Set([...starterCategories, ...categories.map((c) => c.name)]),
  )
  return (
    <form onSubmit={submit}>
      <fieldset disabled={busy} className="space-y-5 p-5 sm:p-7">
        <p className="bg-teal-soft text-teal rounded-lg p-4 text-xs leading-relaxed">
          Recording expenses and payments updates your wedding totals. It does not transfer money or
          notify vendors.
        </p>
        <label className="event-label">
          Description *
          <input
            className="event-input"
            value={input.description}
            required
            maxLength={200}
            aria-invalid={field === 'description'}
            onChange={(e) => setInput({ ...input, description: e.target.value })}
          />
        </label>
        <label className="event-label">
          Category *
          <input
            className="event-input"
            list="expense-categories"
            value={input.category}
            required
            maxLength={80}
            aria-invalid={field === 'category'}
            onChange={(e) => setInput({ ...input, category: e.target.value })}
          />
          <datalist id="expense-categories">
            {categoryNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <p className="text-ink-subtle text-xs">Choose a suggested category or enter your own.</p>
        <label className="event-label">
          Vendor/payee (optional)
          <input
            className="event-input"
            value={input.vendorName}
            maxLength={200}
            onChange={(e) => setInput({ ...input, vendorName: e.target.value })}
          />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          {(['estimatedAmountPaise', 'actualAmountPaise', 'paidAmountPaise'] as const).map(
            (key) => (
              <label key={key} className="event-label">
                {
                  {
                    estimatedAmountPaise: 'Estimated amount (INR)',
                    actualAmountPaise: 'Actual/final amount (INR)',
                    paidAmountPaise: 'Amount paid (INR)',
                  }[key]
                }
                <input
                  className="event-input"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  required={key === 'paidAmountPaise'}
                  value={amounts[key]}
                  aria-invalid={field === key}
                  aria-describedby={field === key ? 'budget-error' : undefined}
                  onChange={(e) => setAmounts({ ...amounts, [key]: e.target.value })}
                />
              </label>
            ),
          )}
        </div>
        <p className="text-ink-subtle text-xs leading-relaxed">
          Actual/final amounts replace estimates in projected totals. Leave optional amounts blank
          when unknown; ₹0 means a known zero amount.
        </p>
        <label className="event-label">
          Payment status
          <select
            className="event-input"
            value={input.status}
            aria-invalid={field === 'status'}
            onChange={(e) =>
              setInput({ ...input, status: e.target.value as ExpenseInput['status'] })
            }
          >
            {Object.entries(expenseStatuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-ink-subtle text-xs leading-relaxed">
          Planned and Booked have no payment recorded. Partially paid requires a payment below the
          actual/final amount. Paid requires the payment to equal it.
        </p>
        <label className="event-label">
          Payment due date (optional)
          <input
            className="event-input"
            type="date"
            value={input.dueDate}
            aria-invalid={field === 'dueDate'}
            onChange={(e) => setInput({ ...input, dueDate: e.target.value })}
          />
        </label>
        <label className="event-label">
          Notes (optional)
          <textarea
            className="event-input min-h-28"
            maxLength={3000}
            value={input.notes}
            onChange={(e) => setInput({ ...input, notes: e.target.value })}
          />
        </label>
      </fieldset>
      <div className="event-actions">
        <button disabled={busy} className="btn-secondary" type="button" onClick={onClose}>
          Cancel
        </button>
        <button disabled={busy} className="btn-primary" type="submit">
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}
        </button>
      </div>
    </form>
  )
}
