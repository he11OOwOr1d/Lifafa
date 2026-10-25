import type { WeddingSummary } from '@/lib/weddings'
import Link from 'next/link'
import { signOut } from '@/auth'
import { BrandAtelier } from '@/components/ui/brand'
import { WeddingMembers } from '@/components/members/wedding-members'
import { weddingDateLabel, dashboardSections } from '@/lib/dashboard-summary'
import { DashboardOverview, type TeamMember } from './dashboard-overview'

export function DashboardShell({
  wedding,
  email,
  name,
  members,
  timing,
  children,
  activePage = 'dashboard',
  events = [],
  taskData,
  budgetTotals,
  familyCounts,
  invitationSummary,
}: {
  children?: React.ReactNode
  activePage?: 'dashboard' | 'events' | 'tasks' | 'budget' | 'families' | 'invitation'
  invitationSummary?: {
    published: boolean
    readiness: import('@/lib/invitation-validation').Readiness
  }
  familyCounts?: { active: number; archived: number; unassigned: number }
  budgetTotals?: import('@/lib/budget-validation').BudgetTotals
  taskData?: {
    tasks: import('@/lib/task-validation').WeddingTask[]
    members: import('@/lib/task-validation').TaskMember[]
    initialNow: string
  }
  events?: import('@/lib/event-validation').WeddingEvent[]
  wedding: WeddingSummary
  email: string
  name: string | null
  members: TeamMember[]
  timing: { value: string; label: string }
}) {
  const role = wedding.role === 'ADMIN' ? 'Admin' : 'Organiser'
  const initials = (name || email).slice(0, 2).toUpperCase()
  return (
    <div className="bg-surface flex min-h-screen flex-col">
      <a className="skip-link" href="#dashboard-content">
        Skip to dashboard
      </a>
      <div className="flex flex-1 flex-col lg:flex-row">
        <aside className="border-border bg-surface-white hidden w-64 shrink-0 flex-col border-r lg:sticky lg:top-0 lg:flex lg:h-dvh lg:overflow-y-auto">
          <div className="border-border-light border-b p-5">
            <BrandAtelier />
          </div>
          <div className="border-border-light border-b p-4">
            <div className="border-border bg-surface-low rounded-lg border p-3">
              <p className="text-ink-subtle text-[10px] font-semibold tracking-wider uppercase">
                Your celebration
              </p>
              <p className="display text-plum mt-2 text-lg break-words">
                {wedding.brideName} &amp; {wedding.groomName}
              </p>
              <p className="text-ink-muted mt-2 text-xs break-words">
                {wedding.city || 'City to be decided'}
              </p>
              <p className="text-ink-subtle mt-1 text-xs">
                {weddingDateLabel(wedding.weddingDate)}
              </p>
            </div>
          </div>
          <nav className="flex-1 space-y-1 p-4" aria-label="Wedding workspace">
            <Link
              href="/app"
              aria-current={activePage === 'dashboard' ? 'page' : undefined}
              className={`flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold ${activePage === 'dashboard' ? 'dashboard-nav-active bg-plum' : 'text-ink hover:bg-surface-low'}`}
            >
              Dashboard
            </Link>
            {dashboardSections.map((item) => (
              <a
                key={item.id}
                href={
                  item.id === 'events' ||
                  item.id === 'tasks' ||
                  item.id === 'budget' ||
                  item.id === 'families' ||
                  item.id === 'invitation'
                    ? `/app/${item.id}`
                    : `/app#${item.id}`
                }
                aria-current={item.id === activePage ? 'page' : undefined}
                className={`flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 text-sm ${item.id === activePage ? 'dashboard-nav-active bg-plum' : 'text-ink hover:bg-surface-low'}`}
              >
                <span>{item.label}</span>
                {item.id !== 'events' &&
                  item.id !== 'tasks' &&
                  item.id !== 'budget' &&
                  item.id !== 'families' &&
                  item.id !== 'invitation' && (
                    <span className="text-ink-subtle text-[10px]">Soon</span>
                  )}
              </a>
            ))}
            <a
              href="/app#team"
              className="text-ink hover:bg-surface-low flex min-h-11 items-center rounded-lg px-3 text-sm"
            >
              Team
            </a>
          </nav>
          <div className="border-border-light flex items-center gap-3 border-t p-4">
            <span
              aria-hidden="true"
              className="bg-plum-soft text-plum flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
            >
              {initials}
            </span>
            <div className="min-w-0">
              <p className="text-ink truncate text-xs font-semibold">{name || email}</p>
              <p className="text-ink-muted mt-1 text-xs">{role}</p>
            </div>
          </div>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="border-border bg-surface-white border-b">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
              <div className="lg:hidden">
                <BrandAtelier />
              </div>
              <p className="text-ink-muted hidden text-xs lg:block">
                A little less chaos. More room for celebration.
              </p>
              <div className="flex flex-wrap items-center gap-3">
                <WeddingMembers />
                <form
                  action={async () => {
                    'use server'
                    await signOut({ redirectTo: '/sign-in' })
                  }}
                >
                  <button className="text-plum min-h-11 px-2 text-sm font-semibold">
                    Sign out
                  </button>
                </form>
              </div>
            </div>
            <nav
              aria-label="Planning sections"
              className="border-border flex gap-4 overflow-x-auto border-t px-4 py-3 lg:hidden"
            >
              <Link href="/app" className="text-plum shrink-0 text-xs font-semibold">
                Dashboard
              </Link>
              {dashboardSections.map((section) => (
                <a
                  key={section.id}
                  href={
                    section.id === 'events' ||
                    section.id === 'tasks' ||
                    section.id === 'budget' ||
                    section.id === 'families' ||
                    section.id === 'invitation'
                      ? `/app/${section.id}`
                      : `/app#${section.id}`
                  }
                  aria-current={section.id === activePage ? 'page' : undefined}
                  className={`shrink-0 text-xs ${section.id === activePage ? 'text-plum font-semibold' : 'text-ink-muted'}`}
                >
                  {section.label}
                </a>
              ))}
              <a href="/app#team" className="text-plum shrink-0 text-xs font-semibold">
                Team
              </a>
            </nav>
          </header>
          <main
            id="dashboard-content"
            className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {children ?? (
              <DashboardOverview
                wedding={wedding}
                email={email}
                name={name}
                members={members}
                timing={timing}
                events={events}
                {...(taskData ? { taskData } : {})}
                {...(budgetTotals ? { budgetTotals } : {})}
                {...(familyCounts ? { familyCounts } : {})}
                {...(invitationSummary ? { invitationSummary } : {})}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  )
}
