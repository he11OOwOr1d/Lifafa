import Link from 'next/link'
import { BudgetFigures } from './budget-totals'
import type { BudgetTotals } from '@/lib/budget-validation'
export function BudgetSummaryCard({ totals }: { totals: BudgetTotals }) {
  return (
    <section id="budget" className="card min-w-0 p-6 xl:col-span-5">
      <h2 className="display text-plum border-border border-b pb-3 text-xl">Budget</h2>
      {totals.budget === null && !totals.expenseCount ? (
        <>
          <h3 className="display text-plum mt-5 text-2xl">
            Give your celebration financial clarity
          </h3>
          <p className="text-ink-muted mt-3 text-sm">
            Set a shared spending target and record your wedding expenses.
          </p>
        </>
      ) : (
        <BudgetFigures totals={totals} compact />
      )}
      <Link className="btn-secondary mt-5 inline-flex" href="/app/budget">
        {totals.budget === null && !totals.expenseCount ? 'Set up budget' : 'View budget'} →
      </Link>
    </section>
  )
}
