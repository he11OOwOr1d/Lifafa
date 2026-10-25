'use client'
import type { Family, FamilyEvent } from '@/lib/family-validation'
export function FamilyEvents({ family, events }: { family: Family; events: FamilyEvent[] }) {
  return family.eventIds.length ? (
    <ul className="flex flex-wrap gap-1">
      {family.eventIds.map((id) => {
        const event = events.find((e) => e.id === id)
        return (
          <li
            key={id}
            className="bg-teal-soft text-teal rounded-md px-2 py-1 text-[10px] break-words"
          >
            {event?.name || 'Unavailable event'}
            {event?.state !== 'PUBLISHED'
              ? ` (${event?.state === 'DRAFT' ? 'Draft' : event?.state === 'CANCELLED' ? 'Cancelled' : 'Unavailable'})`
              : ''}
          </li>
        )
      })}
    </ul>
  ) : (
    <p className="text-ink-muted text-xs">Assign an event before sharing</p>
  )
}
export function FamilyList({
  families,
  events,
  busy,
  onDetails,
  onEdit,
}: {
  families: Family[]
  events: FamilyEvent[]
  busy: boolean
  onDetails: (f: Family) => void
  onEdit: (f: Family) => void
}) {
  function actions(f: Family) {
    return (
      <div className="flex flex-wrap gap-2">
        <button
          disabled={busy}
          className="text-plum min-h-11 px-1 text-xs underline"
          aria-label={`Details for ${f.familyName}`}
          onClick={() => onDetails(f)}
        >
          Details
        </button>
        {f.state === 'ACTIVE' && (
          <button
            disabled={busy}
            className="text-plum min-h-11 px-1 text-xs underline"
            aria-label={`Edit ${f.familyName}`}
            onClick={() => onEdit(f)}
          >
            Edit
          </button>
        )}
      </div>
    )
  }
  return (
    <>
      <div className="border-border hidden overflow-x-auto rounded-xl border bg-white xl:block">
        <table className="w-full text-left text-xs">
          <caption className="sr-only">Wedding family records</caption>
          <thead className="bg-surface-low text-ink-muted text-[10px] uppercase">
            <tr>
              {[
                'Family & contact',
                'Contact details',
                'Assigned events',
                'Tags',
                'Status',
                'Actions',
              ].map((h) => (
                <th key={h} scope="col" className="px-4 py-4">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {families.map((f) => (
              <tr key={f.id} className="border-border border-t align-top">
                <th scope="row" className="max-w-52 px-4 py-5 font-normal">
                  <p className="text-ink font-semibold break-words">{f.familyName}</p>
                  <p className="text-ink-subtle mt-2 break-words">{f.contactName}</p>
                </th>
                <td className="max-w-52 px-4 py-5">
                  <p className="break-words">{f.phone}</p>
                  <p className="text-ink-subtle mt-2 break-all">
                    {f.email || 'Email not provided'}
                  </p>
                </td>
                <td className="max-w-64 px-4 py-5">
                  <FamilyEvents family={f} events={events} />
                </td>
                <td className="max-w-40 px-4 py-5">
                  <p className="text-ink-muted break-words">{f.tags.join(' · ') || 'No tags'}</p>
                </td>
                <td className="px-4 py-5">{f.state === 'ACTIVE' ? 'Active' : 'Archived'}</td>
                <td className="px-4 py-3">{actions(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="space-y-4 xl:hidden">
        {families.map((f) => (
          <article key={f.id} className="card space-y-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="display text-plum text-2xl break-words">{f.familyName}</h3>
                <p className="text-ink-muted mt-2 text-sm break-words">{f.contactName}</p>
              </div>
              <span className="bg-surface-low shrink-0 rounded-full px-3 py-1 text-xs">
                {f.state === 'ACTIVE' ? 'Active' : 'Archived'}
              </span>
            </div>
            <p className="text-ink text-sm break-words">{f.phone}</p>
            <p className="text-ink-subtle text-xs break-all">{f.email || 'Email not provided'}</p>
            <FamilyEvents family={f} events={events} />
            {f.tags.length > 0 && (
              <p className="text-ink-muted text-xs break-words">{f.tags.join(' · ')}</p>
            )}
            {actions(f)}
          </article>
        ))}
      </div>
    </>
  )
}
