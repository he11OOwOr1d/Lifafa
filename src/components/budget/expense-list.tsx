'use client'
import { formatINR, projectedAmount, expenseStatuses, type Expense } from '@/lib/budget-validation'
import { eventDateLabel } from '@/lib/event-validation'
export function ExpenseBadge({ expense }: { expense: Expense }) {
  return (
    <span
      className={`inline-block rounded-full px-2 py-1 text-[10px] font-semibold ${expense.status === 'PAID' || expense.status === 'PARTIALLY_PAID' ? 'bg-teal-soft text-teal' : 'bg-surface-low text-ink-muted'}`}
    >
      {expenseStatuses[expense.status]}
    </span>
  )
}
export function ExpenseList({
  expenses,
  busy,
  onDetails,
  onEdit,
}: {
  expenses: Expense[]
  busy: boolean
  onDetails: (e: Expense) => void
  onEdit: (e: Expense) => void
}) {
  function actions(e: Expense) {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          disabled={busy}
          className="text-plum min-h-11 px-1 text-xs underline"
          aria-label={`View ${e.description}`}
          onClick={() => onDetails(e)}
        >
          View
        </button>
        <button
          disabled={busy}
          className="text-plum min-h-11 px-1 text-xs underline"
          aria-label={`Edit ${e.description}`}
          onClick={() => onEdit(e)}
        >
          Edit
        </button>
      </div>
    )
  }
  return (
    <>
      <div className="hidden overflow-x-auto rounded-xl border border-[#e5dfd5] bg-white xl:block">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Recorded wedding expenses in INR</caption>
          <thead className="bg-surface-low text-ink-muted text-[10px] uppercase">
            <tr>
              {[
                'Description & category',
                'Vendor/payee',
                'Estimated',
                'Actual/final',
                'Paid',
                'Outstanding',
                'Due date',
                'Status',
                'Actions',
              ].map((h) => (
                <th scope="col" key={h} className="px-3 py-4">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {expenses.map((e) => (
              <tr key={e.id} className="border-border border-t align-top">
                <th scope="row" className="max-w-52 px-3 py-5 font-normal">
                  <p className="text-ink font-semibold break-words">{e.description}</p>
                  <p className="text-ink-subtle mt-2 break-words">{e.category}</p>
                </th>
                <td className="max-w-36 px-3 py-5 break-words">{e.vendorName || 'Not entered'}</td>
                <td className="px-3 py-5 tabular-nums">{formatINR(e.estimatedAmountPaise)}</td>
                <td className="px-3 py-5 font-semibold tabular-nums">
                  {formatINR(e.actualAmountPaise)}
                </td>
                <td className="text-teal px-3 py-5 tabular-nums">{formatINR(e.paidAmountPaise)}</td>
                <td className="px-3 py-5 tabular-nums">
                  {e.actualAmountPaise === null && e.estimatedAmountPaise === null
                    ? 'Not known'
                    : formatINR(projectedAmount(e) - e.paidAmountPaise)}
                </td>
                <td className="px-3 py-5">
                  {e.dueDate ? eventDateLabel(e.dueDate) : 'No due date'}
                </td>
                <td className="px-3 py-5">
                  <ExpenseBadge expense={e} />
                </td>
                <td className="px-3 py-3">{actions(e)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-4 xl:hidden">
        {expenses.map((e) => (
          <article key={e.id} className="card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-ink text-sm font-semibold break-words">{e.description}</h3>
                <p className="text-ink-muted mt-2 text-xs break-words">
                  {e.category} · {e.vendorName || 'Vendor not entered'}
                </p>
              </div>
              <ExpenseBadge expense={e} />
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-4 text-xs">
              {[
                ['Estimated', formatINR(e.estimatedAmountPaise)],
                ['Actual/final', formatINR(e.actualAmountPaise)],
                ['Paid', formatINR(e.paidAmountPaise)],
                [
                  'Outstanding',
                  e.actualAmountPaise === null && e.estimatedAmountPaise === null
                    ? 'Not known'
                    : formatINR(projectedAmount(e) - e.paidAmountPaise),
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-ink-subtle">{label}</dt>
                  <dd className="mt-1 font-semibold break-words">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-ink-muted mt-4 text-xs">
              {e.dueDate ? `Due ${eventDateLabel(e.dueDate)}` : 'No due date'}
            </p>
            <div className="mt-2">{actions(e)}</div>
          </article>
        ))}
      </div>
    </>
  )
}
