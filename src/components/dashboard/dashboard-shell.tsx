import type { WeddingSummary } from '@/lib/weddings'
import Link from 'next/link'
import { MemberPanel } from '@/components/members/member-panel'
import { BrandAtelier } from '@/components/ui/brand'
import { PinIcon } from '@/components/ui/icons'
import { DashboardOverview } from './dashboard-overview'

const navItems = [
  { label: 'Events', meta: '4 Rituals', urgent: false },
  { label: 'Tasks', meta: '1 overdue', urgent: true },
  { label: 'Budget', meta: '₹18 Lakh', urgent: false },
  { label: 'Families & RSVP', meta: '142 families', urgent: false },
  { label: 'Invitation', meta: 'Published', urgent: false },
  { label: 'Photos', meta: '284', urgent: false },
] as const

export function DashboardShell({
  wedding,
  email = '',
}: {
  wedding?: WeddingSummary | null
  email?: string
}) {
  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <a className="skip-link" href="#dashboard-content">
        Skip to dashboard
      </a>

      <header className="border-border bg-surface-white border-b lg:hidden">
        <div className="flex min-h-16 items-center justify-between px-4">
          <BrandAtelier />
          <span className="bg-plum-soft text-plum rounded-full px-3 py-1 text-xs font-semibold">
            Preview
          </span>
        </div>
      </header>

      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="border-border bg-surface-white hidden w-64 shrink-0 flex-col border-r lg:sticky lg:top-0 lg:flex lg:h-screen">
          <div className="border-border-light flex items-center justify-between border-b p-5">
            <BrandAtelier />
            <span aria-hidden="true" className="text-ink-subtle text-sm">
              «
            </span>
          </div>

          <div className="border-border-light border-b p-4">
            <div className="border-border bg-surface-low rounded-lg border p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                  Active Celebration
                </span>
                <span className="bg-teal-soft text-teal rounded px-1.5 py-0.5 text-[10px] font-semibold">
                  Active
                </span>
              </div>
              <p className="display text-plum text-sm font-semibold">
                {wedding ? `${wedding.brideName} & ${wedding.groomName}` : 'Wedding preview'}
              </p>
              <p className="text-ink-subtle mt-1 flex items-center gap-1 text-[11px]">
                <PinIcon />
                {wedding
                  ? [wedding.city, wedding.weddingDate || 'Date to be decided']
                      .filter(Boolean)
                      .join(' · ')
                  : 'Preview'}
              </p>
            </div>
          </div>

          <nav className="flex-1 p-4" aria-label="Wedding workspace">
            <ul className="space-y-1">
              <li>
                <Link
                  href="/app"
                  aria-current="page"
                  className="bg-plum flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold text-white"
                >
                  <span className="size-1.5 rounded-full bg-white/70" aria-hidden="true" />
                  Dashboard
                </Link>
              </li>
              {navItems.map((item) => (
                <li key={item.label}>
                  <span
                    aria-disabled="true"
                    className="text-ink-strong flex min-h-11 items-center justify-between gap-3 rounded-lg px-3 text-sm"
                  >
                    <span className="flex items-center gap-3">
                      <span className="bg-border-strong size-1.5 rounded-full" aria-hidden="true" />
                      {item.label}
                    </span>
                    <span
                      className={
                        item.urgent
                          ? 'bg-error-soft text-error rounded px-1.5 py-0.5 text-[10px] font-semibold'
                          : 'text-ink-subtle text-[11px]'
                      }
                    >
                      {item.meta}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </nav>

          <div className="border-border-light border-t p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2">
                <span className="bg-warning-soft text-warning flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold">
                  NS
                </span>
                <div className="min-w-0">
                  <p className="text-ink-strong truncate text-xs font-semibold">
                    {email || 'Account'}
                  </p>
                  <p className="text-ink-subtle text-[10px]">
                    {wedding?.role === 'ADMIN' ? 'Admin' : 'Manager'}
                  </p>
                </div>
              </div>
              <span aria-hidden="true" className="text-ink-subtle text-xs">
                ⌄
              </span>
            </div>
          </div>
        </aside>

        <main id="dashboard-content" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <MemberPanel />
          <DashboardOverview wedding={wedding ?? null} role={wedding?.role || 'ORGANISER'} />
        </main>
      </div>

      <nav
        aria-label="Mobile dashboard navigation"
        className="border-border sticky bottom-0 grid grid-cols-3 border-t bg-white p-2 lg:hidden"
      >
        <Link
          href="/app"
          aria-current="page"
          className="bg-plum flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold text-white"
        >
          Dashboard
        </Link>
        <span className="text-ink-subtle flex min-h-11 items-center justify-center text-xs">
          More pages
        </span>
        <Link
          href="/"
          className="text-ink-muted flex min-h-11 items-center justify-center text-sm font-semibold"
        >
          Exit preview
        </Link>
      </nav>
    </div>
  )
}
