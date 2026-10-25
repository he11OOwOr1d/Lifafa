import { formatINR, type BudgetTotals } from '@/lib/budget-validation'
export function BudgetFigures({
  totals,
  compact = false,
}: {
  totals: BudgetTotals
  compact?: boolean
}) {
  const over = totals.remaining !== null && totals.remaining < 0
  const items = [
    { label: 'Wedding budget', value: totals.budget, copy: 'Overall spending target' },
    {
      label: 'Projected spending',
      value: totals.projected,
      copy: 'Actual where entered, otherwise estimate',
    },
    { label: 'Paid', value: totals.paid, copy: 'Payments recorded outside Lifafa' },
    { label: 'Outstanding', value: totals.outstanding, copy: 'Projected spending minus paid' },
    {
      label: over ? 'Over budget' : 'Remaining budget',
      value: totals.remaining === null ? null : Math.abs(totals.remaining),
      copy: over ? 'Spending exceeds your target' : 'Budget minus projected spending',
    },
  ]
  return (
    <div>
      <dl
        className={
          compact ? 'mt-4 grid gap-3 sm:grid-cols-2' : 'grid gap-3 sm:grid-cols-2 xl:grid-cols-5'
        }
      >
        {items.map((item, i) => (
          <div
            key={item.label}
            className={`min-w-0 rounded-xl border p-4 ${i === 4 && over ? 'border-red-200 bg-red-50' : 'border-border bg-surface-white'}`}
          >
            <dt className="text-ink-muted text-[10px] font-semibold tracking-wide uppercase">
              {item.label}
            </dt>
            <dd
              className={`display mt-3 break-words ${compact ? 'text-xl' : 'text-2xl'} ${i === 4 && over ? 'text-red-800' : i === 2 || i === 4 ? 'text-teal' : 'text-plum'}`}
            >
              {formatINR(item.value, 'Not set')}
            </dd>
            {!compact && (
              <p className="text-ink-subtle mt-2 text-[11px] leading-relaxed">{item.copy}</p>
            )}
          </div>
        ))}
      </dl>
      {totals.unpriced > 0 && (
        <p className="text-ink-muted mt-3 text-xs">
          {totals.unpriced} {totals.unpriced === 1 ? 'expense has' : 'expenses have'} no estimate or
          actual amount. Totals include priced expenses only.
        </p>
      )}
    </div>
  )
}
