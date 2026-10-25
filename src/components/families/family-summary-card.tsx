import Link from 'next/link'
export function FamilySummaryCard({
  summary,
}: {
  summary: { active: number; archived: number; unassigned: number }
}) {
  return (
    <section id="families" className="card min-w-0 p-6 xl:col-span-7">
      <h2 className="display text-plum border-border border-b pb-3 text-xl">
        Families & households
      </h2>
      {summary.active || summary.archived ? (
        <>
          <dl className="mt-5 grid grid-cols-2 gap-4">
            <div className="bg-surface-low rounded-lg p-4">
              <dt className="text-ink-subtle text-xs">Active families</dt>
              <dd className="display text-plum mt-2 text-3xl">{summary.active}</dd>
            </div>
            <div className="bg-teal-soft rounded-lg p-4">
              <dt className="text-teal text-xs">Without events</dt>
              <dd className="display text-teal mt-2 text-3xl">{summary.unassigned}</dd>
            </div>
          </dl>
          <p className="text-ink-subtle mt-4 text-xs">
            Household records, not confirmed attendees.
          </p>
        </>
      ) : (
        <>
          <h3 className="display text-plum mt-5 text-2xl">
            Every celebration begins with your people
          </h3>
          <p className="text-ink-muted mt-3 text-sm">
            Add your first household or import your family contacts from CSV.
          </p>
        </>
      )}
      <Link className="btn-secondary mt-5 inline-flex" href="/app/families">
        {summary.active || summary.archived ? 'View families' : 'Add your first family'} →
      </Link>
    </section>
  )
}
