'use client'

import type { WeddingSummary } from '@/lib/weddings'

import { useState } from 'react'

export type DashboardState =
  'active' | 'empty' | 'archived' | 'deletion' | 'stale' | 'partial-error'
export type DashboardRole = 'ADMIN' | 'ORGANISER'

const attentionItems = [
  {
    title: '6 families have not received an invitation',
    detail: 'Includes Chacha Ji & Sharma cousins',
    action: 'Send now',
    tone: 'neutral' as const,
  },
  {
    title: '3 large family responses need review',
    detail: 'Verma Family indicated 9 adults (allotted 6)',
    action: 'Review responses',
    tone: 'warning' as const,
  },
  {
    title: 'Reception venue is marked “To be confirmed”',
    detail: 'Rambagh Palace contract signature pending',
    action: 'Review',
    tone: 'neutral' as const,
  },
]

const rsvpRows = [
  ['Haldi Celebration', '84', '76', '4', '4', '182 (160A · 22C)'],
  ['Sangeet & Musical Evening', '142', '112', '9', '21', '301 (268A · 33C)'],
] as const

const team = [
  ['PS', 'Priya Sharma', 'Reviewed Sangeet catering', 'Admin'],
  ['AM', 'Arjun Mehta', 'Updated photography token', 'Admin'],
  ['NS', 'Neha Sharma', 'Added 4 family household RSVPs', 'Organiser'],
] as const

export function DashboardOverview({
  wedding,
  state = 'active',
  role = 'ADMIN',
}: {
  wedding?: WeddingSummary | null
  state?: DashboardState
  role?: DashboardRole
}) {
  const [largeText, setLargeText] = useState(false)
  return (
    <div className={largeText ? 'text-[1.08rem]' : ''}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-ink-subtle mb-1 flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="text-plum font-semibold">{wedding?.title || 'Wedding preview'}</span>
            <span aria-hidden="true">·</span>
            <span>{wedding?.city || 'City to be decided'}</span>
            <span aria-hidden="true">·</span>
            <span>{wedding?.weddingDate || 'Date to be decided'}</span>
          </p>
          <h1 className="display text-plum text-3xl sm:text-4xl">
            Welcome to your wedding workspace.
          </h1>
          <p className="text-ink-muted mt-1 text-sm">
            Here’s what needs attention for{' '}
            <span className="text-ink font-semibold">{wedding?.title || 'your wedding'}</span>.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary text-sm"
          aria-pressed={largeText}
          onClick={() => setLargeText((value) => !value)}
        >
          Aa <span>{largeText ? 'Regular text' : 'Larger text'}</span>
        </button>
      </div>

      <div className="border-border bg-surface-low/80 mb-6 flex flex-wrap items-center gap-5 rounded-lg border p-3.5">
        <div className="border-border border-r pr-5">
          <p className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
            Countdown
          </p>
          <p className="mt-0.5 flex items-baseline gap-1">
            <span className="display text-plum text-2xl font-semibold">128</span>
            <span className="text-ink-subtle text-xs">days to go</span>
          </p>
        </div>
        <div className="border-border border-r pr-5">
          <p className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
            Families Invited
          </p>
          <p className="mt-0.5 flex items-baseline gap-1">
            <span className="display text-ink text-2xl font-semibold">142</span>
            <span className="text-sage text-xs font-semibold">112 Confirmed</span>
          </p>
        </div>
        <div>
          <p className="text-error text-[10px] font-semibold tracking-wider uppercase">
            Lifafa Seal
          </p>
          <p className="text-plum mt-0.5 flex items-center gap-1.5 text-xs font-semibold">
            <span className="bg-plum inline-flex size-5 items-center justify-center rounded-full text-[10px] font-bold text-white">
              ₹1
            </span>
            Shagun Secured
          </p>
        </div>
      </div>

      <PreviewNotice />

      {state === 'archived' && (
        <Banner
          tone="teal"
          title="This wedding is archived."
          copy="Planning and RSVP changes are closed. Invitations and published albums remain available as view-only memories."
        />
      )}
      {state === 'deletion' && (
        <Banner
          tone="warning"
          title="Notice: This wedding is scheduled for deletion on 18 March 2027."
          copy="Only wedding Admins can cancel deletion or alter lifecycle settings."
        />
      )}
      {state === 'stale' && (
        <Banner
          tone="error"
          title="Sync Conflict: This information changed after you opened it."
          copy="Review the latest version before saving again."
        />
      )}

      {state === 'empty' ? (
        <EmptyDashboard />
      ) : (
        <DashboardGrid role={role} partialError={state === 'partial-error'} />
      )}
    </div>
  )
}

function PreviewNotice() {
  return (
    <div className="border-teal/20 bg-teal-soft text-teal mb-6 rounded-lg border px-4 py-3 text-sm">
      <strong>Design preview.</strong> This dashboard uses fixture data and is not connected to
      authentication or wedding records.
    </div>
  )
}

function Banner({
  title,
  copy,
  tone,
}: {
  title: string
  copy: string
  tone: 'teal' | 'error' | 'warning'
}) {
  const styles =
    tone === 'error'
      ? 'border-error/20 bg-error-soft text-error'
      : tone === 'warning'
        ? 'border-error/20 bg-error-soft text-error'
        : 'border-teal/20 bg-teal-soft text-teal'
  return (
    <div role="status" className={`mb-6 rounded-lg border px-4 py-3 text-sm ${styles}`}>
      <strong>{title}</strong> <span>{copy}</span>
    </div>
  )
}

function DashboardGrid({ role, partialError }: { role: DashboardRole; partialError: boolean }) {
  return (
    <div className="grid gap-5 xl:grid-cols-12">
      <section className="card p-6 xl:col-span-7">
        <div className="border-border flex items-center justify-between border-b pb-4">
          <span className="text-plum flex items-center gap-2 text-xs font-semibold tracking-wider uppercase">
            <span className="bg-plum size-2.5 animate-pulse rounded-full" />
            Primary Upcoming Ritual
          </span>
          <span className="text-sage border-sage/30 bg-sage-soft rounded border px-2 py-0.5 text-[11px] font-semibold">
            Published to Guests
          </span>
        </div>
        <div className="mt-5 flex items-start justify-between gap-4">
          <div>
            <span className="text-error text-xs font-medium tracking-wide uppercase">
              Ceremony 02 of 04
            </span>
            <h2 className="display text-plum mt-0.5 text-3xl font-medium">
              Sangeet & Musical Evening
            </h2>
          </div>
          <div className="text-right">
            <span className="bg-surface-container text-plum inline-block rounded px-2.5 py-1 text-xs font-semibold">
              14 Feb 2027
            </span>
            <p className="text-ink-subtle mt-1 text-xs font-medium">7:00 PM onwards</p>
          </div>
        </div>
        <div className="border-border bg-surface-low mt-5 grid gap-3 rounded-lg border p-4 text-xs sm:grid-cols-2">
          <div>
            <span className="text-ink-subtle mb-0.5 block font-medium">Venue & Hall</span>
            <span className="text-ink font-semibold">Rajmahal Palace</span>
            <span className="text-ink-subtle block text-[11px]">Mansingh Ballroom</span>
          </div>
          <div>
            <span className="text-ink-subtle mb-0.5 block font-medium">Attire / Dress Code</span>
            <span className="text-ink font-semibold">Indo-Western Glitz</span>
            <span className="text-ink-subtle block text-[11px]">Jewel tones preferred</span>
          </div>
        </div>
      </section>

      <section className="card p-6 xl:col-span-5">
        <div className="border-border flex items-center justify-between border-b pb-3">
          <h2 className="display text-plum text-lg font-semibold">Needs Attention</h2>
          <span className="text-ink-subtle text-xs">5 key operational items</span>
        </div>
        <p className="text-ink-subtle mt-2 mb-3 text-xs">
          Actionable matters requiring decision by couples or organisers:
        </p>
        <div className="space-y-2.5">
          {attentionItems.map((item) => (
            <div
              key={item.title}
              className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-xs ${
                item.tone === 'warning'
                  ? 'border-error/30 bg-error-soft/50'
                  : 'border-border bg-surface-low'
              }`}
            >
              <div className="min-w-0">
                <p className="text-ink truncate font-semibold">{item.title}</p>
                <p className="text-ink-subtle text-[11px]">{item.detail}</p>
              </div>
              <span className="text-plum border-border shrink-0 rounded border bg-white px-2.5 py-1 font-semibold">
                {item.action}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-6 xl:col-span-7">
        <div className="border-border flex items-center justify-between border-b pb-3">
          <h2 className="display text-plum text-xl font-medium">Tasks Requiring Attention</h2>
          <span className="text-plum text-xs font-semibold">View all tasks (24)</span>
        </div>
        <div className="text-ink-subtle mt-3 mb-4 flex flex-wrap items-center gap-2 text-xs">
          <span className="bg-surface-container text-plum rounded-full px-2.5 py-1 font-semibold">
            Priority 5
          </span>
          <span className="rounded-full px-2.5 py-1">Assigned to Priya (3)</span>
          <span className="rounded-full px-2.5 py-1">Assigned to Organisers (2)</span>
        </div>
        <div className="border-error/40 bg-error-soft/20 flex items-start justify-between gap-3 rounded-lg border p-3.5 text-xs">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-ink font-semibold">Pay photographer advance (Token)</span>
              <span className="bg-error-soft text-error rounded px-1.5 py-0.5 text-[10px] font-bold">
                OVERDUE (2 days ago)
              </span>
            </div>
            <p className="text-ink-subtle mt-0.5 text-[11px]">
              Assignee: <strong className="text-ink">Arjun Mehta</strong> · Ritual: Vivah &
              Reception
            </p>
          </div>
          <span className="text-error shrink-0 text-[11px] font-medium">High Priority</span>
        </div>
      </section>

      <section className="card p-6 xl:col-span-5">
        <div className="border-border flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="display text-plum text-xl font-medium">Families & RSVP Progress</h2>
            <p className="text-ink-subtle mt-0.5 text-xs">
              Household response breakdown by ceremony
            </p>
          </div>
          <span className="text-plum text-xs font-semibold">Manage roster →</span>
        </div>
        {partialError ? (
          <div role="alert" className="border-error/30 bg-error-soft mt-4 rounded-lg border p-4">
            <h3 className="text-ink text-sm font-semibold">Could not synchronize RSVP totals</h3>
            <p className="text-ink-subtle mt-1 text-xs">
              A brief network disruption prevented fetching the latest household responses from
              Udaipur and Jaipur. Other dashboard features remain unaffected.
            </p>
            <p className="text-ink-subtle mt-3 text-xs">Showing cached data from 12 minutes ago</p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[540px] text-left text-xs">
              <thead>
                <tr className="border-border text-ink-subtle border-b text-[11px] tracking-wider uppercase">
                  <th className="py-2.5 pr-2 font-semibold whitespace-nowrap">Event / Ritual</th>
                  <th className="px-2 py-2.5 font-semibold">Invited</th>
                  <th className="text-sage px-2 py-2.5 font-semibold">Attending</th>
                  <th className="text-ink-subtle px-2 py-2.5 font-semibold">Declined</th>
                  <th className="text-error px-2 py-2.5 font-semibold">Awaiting</th>
                  <th className="py-2.5 pl-2 text-right font-semibold whitespace-nowrap">
                    Expected Heads
                  </th>
                </tr>
              </thead>
              <tbody className="border-border divide-y">
                {rsvpRows.map((row) => (
                  <tr key={row[0]}>
                    {row.map((cell, index) => (
                      <td
                        key={`${row[0]}-${index}`}
                        className={index === 0 ? 'text-ink py-2.5 pr-2 font-medium' : 'px-2 py-2.5'}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card p-6 xl:col-span-7">
        <div className="border-border flex items-center justify-between border-b pb-3">
          <h2 className="display text-plum text-lg font-medium">Wedding Budget</h2>
          <span className="text-plum text-xs font-semibold">View budget</span>
        </div>
        <div className="mt-4">
          <div className="flex items-baseline justify-between">
            <span className="text-ink-subtle text-xs">Estimated Total:</span>
            <span className="display text-ink text-xl font-semibold">₹18,00,000</span>
          </div>
          <div
            className="border-border bg-surface-container my-3 flex h-3 w-full overflow-hidden rounded-full border"
            title="₹7.25L Paid · ₹5.55L Outstanding · ₹5.20L Remaining"
          >
            <div className="bg-sage h-full" style={{ width: '40.2%' }} />
            <div className="bg-error h-full" style={{ width: '30.8%' }} />
            <div className="bg-border-strong h-full" style={{ width: '29%' }} />
          </div>
          <div className="space-y-1.5 text-xs">
            <BudgetRow label="Paid so far" value="₹7,25,000" dot="bg-sage" valueClass="text-sage" />
            <BudgetRow
              label="Committed (Outstanding)"
              value="₹5,55,000"
              dot="bg-error"
              valueClass="text-error"
            />
            <BudgetRow
              label="Total Committed"
              value="₹12,80,000"
              dot="bg-plum"
              valueClass="text-ink"
            />
            <BudgetRow label="Uncommitted Buffer" value="₹5,20,000" dot="bg-ink-subtle" />
          </div>
          <div className="border-border mt-4 border-t pt-3">
            <p className="text-ink-subtle mb-2 text-[11px] font-semibold tracking-wider uppercase">
              Upcoming Payments
            </p>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink">Photographer advance</span>
                <span className="text-error font-medium">₹85,000 · Due 18 Feb</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink">Venue 2nd instalment</span>
                <span className="text-ink-muted font-medium">₹2,50,000 · Due 25 Feb</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card p-6 xl:col-span-5">
        <div className="border-border flex items-center justify-between border-b pb-3">
          <h2 className="display text-plum text-lg font-medium">Photo Vault Activity</h2>
          <span className="text-plum text-xs font-semibold">View photos</span>
        </div>
        <div className="mt-4">
          <div className="flex items-baseline justify-between text-xs">
            <span className="text-ink font-medium">284 photos across 3 albums</span>
            <span className="text-ink-subtle">620 MB of 2 GB</span>
          </div>
          <div className="border-border bg-surface-container my-2 h-1.5 w-full overflow-hidden rounded-full border">
            <div className="bg-plum h-full w-[31%]" />
          </div>
          <div className="grid grid-cols-4 gap-2" aria-label="Recent ceremonial photo albums">
            {['Haldi', 'Decor', 'Attire', 'Family'].map((label) => (
              <div
                key={label}
                className="border-border bg-surface-low flex aspect-square items-center justify-center rounded-md border text-[10px] font-bold"
              >
                {label}
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="card p-6 xl:col-span-12">
        <div className="border-border flex flex-wrap items-start justify-between gap-4 border-b pb-3">
          <h2 className="display text-plum text-lg font-medium">Planning Team</h2>
          <span className="bg-surface-container text-ink-muted rounded-full px-3 py-1 text-xs font-bold">
            Your role: {role === 'ADMIN' ? 'Admin' : 'Manager'}
          </span>
        </div>
        <div className="mt-4 grid gap-2.5 text-xs sm:grid-cols-3">
          {team.map(([initials, name, note, memberRole]) => (
            <div
              key={name}
              className="border-border bg-surface-low flex items-center justify-between rounded-lg border p-2"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="bg-plum flex size-7 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold text-white">
                  {initials}
                </span>
                <div className="min-w-0">
                  <p className="text-ink truncate font-semibold">{name}</p>
                  <p className="text-ink-subtle text-[10px]">{note}</p>
                </div>
              </div>
              <span
                className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                  memberRole === 'Admin'
                    ? 'bg-surface-container text-plum'
                    : 'bg-sage-soft text-sage'
                }`}
              >
                {memberRole}
              </span>
            </div>
          ))}
        </div>
        {role === 'ORGANISER' && (
          <p className="text-ink-muted mt-4 text-sm">
            (Only wedding Admins can cancel deletion or alter lifecycle settings)
          </p>
        )}
      </section>
    </div>
  )
}

function BudgetRow({
  label,
  value,
  dot,
  valueClass = 'text-ink-subtle',
}: {
  label: string
  value: string
  dot: string
  valueClass?: string
}) {
  return (
    <div className="border-border flex items-center justify-between border-b py-1 last:border-0">
      <div className="flex items-center gap-1.5">
        <span className={`size-2 rounded-full ${dot}`} />
        <span className="text-ink-muted">{label}</span>
      </div>
      <span className={`font-semibold ${valueClass}`}>{value}</span>
    </div>
  )
}

function EmptyDashboard() {
  const steps = [
    ['Step 01 · Next', 'Add your first event', 'Start with the Vivah, Sangeet, or Haldi ceremony.'],
    [
      'Step 02',
      'Invite your partner or organiser',
      'Share duties with siblings or trusted planners.',
    ],
    ['Step 03', 'Add planning tasks', 'Track what needs to happen before each ritual.'],
  ] as const
  return (
    <section className="card mx-auto max-w-4xl p-8 text-center sm:p-12">
      <span className="text-error text-xs font-semibold tracking-wider uppercase">
        Welcome to Lifafa
      </span>
      <h2 className="display text-plum mt-1 mb-2 text-3xl font-medium">
        Let’s bring your wedding plan together.
      </h2>
      <p className="text-ink-muted mx-auto mb-8 max-w-lg text-sm">
        Take one thoughtful step at a time. Lifafa guides you through scheduling rituals, inviting
        elders, tracking cash blessings, and coordinating your families calmly.
      </p>
      <div className="mx-auto grid max-w-2xl gap-3.5 text-left sm:grid-cols-3">
        {steps.map(([label, title, copy], index) => (
          <div
            key={label}
            className={`rounded-xl border p-4 ${
              index === 0 ? 'border-plum bg-plum-soft/40' : 'border-border bg-surface-low'
            }`}
          >
            <span
              className={`text-[10px] font-bold uppercase ${
                index === 0 ? 'text-plum' : 'text-ink-subtle'
              }`}
            >
              {label}
            </span>
            <p className="text-ink mt-0.5 text-sm font-semibold">{title}</p>
            <p className="text-ink-subtle mt-1 text-xs">{copy}</p>
          </div>
        ))}
      </div>
    </section>
  )
}
