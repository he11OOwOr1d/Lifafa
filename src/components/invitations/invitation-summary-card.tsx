import Link from 'next/link'
import type { Readiness } from '@/lib/invitation-validation'
export function InvitationSummaryCard({
  summary,
}: {
  summary: { published: boolean; readiness: Readiness }
}) {
  return (
    <section id="invitation" className="card min-w-0 p-6 xl:col-span-7">
      <div className="border-border flex items-center justify-between gap-3 border-b pb-3">
        <h2 className="display text-plum text-xl">Invitation</h2>
        <span className="bg-teal-soft text-teal rounded-full px-3 py-1 text-xs">
          {summary.published ? 'Published' : 'Not published'}
        </span>
      </div>
      <h3 className="display text-plum mt-5 text-2xl">An invitation with your story</h3>
      <p className="text-ink-muted mt-3 text-sm leading-relaxed">
        {summary.published
          ? 'Your invitation is ready for private family sharing. Each family sees only its assigned published events.'
          : 'Save your invitation content, complete wedding details, and publish at least one event before sharing.'}
      </p>
      {!summary.published && (
        <ul className="text-ink-subtle mt-4 space-y-2 text-xs">
          <li>{summary.readiness.names ? '✓' : 'Required:'} Couple names</li>
          <li>{summary.readiness.dateCity ? '✓' : 'Required:'} Wedding date and city</li>
          <li>{summary.readiness.publishedEvents ? '✓' : 'Required:'} Published event</li>
        </ul>
      )}
      <div className="mt-5 flex flex-wrap gap-3">
        <Link className="btn-secondary inline-flex" href="/app/invitation">
          {summary.published ? 'Preview invitation' : 'Set up invitation'} →
        </Link>
        {summary.published && (
          <Link className="btn-primary inline-flex" href="/app/invitation#sharing">
            Share with a family
          </Link>
        )}
      </div>
    </section>
  )
}
