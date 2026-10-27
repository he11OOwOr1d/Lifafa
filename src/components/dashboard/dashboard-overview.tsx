'use client'

import { useState } from 'react'
import Link from 'next/link'
import { InvitationSummaryCard } from '@/components/invitations/invitation-summary-card'
import { FamilySummaryCard } from '@/components/families/family-summary-card'
import { BudgetSummaryCard } from '@/components/budget/budget-summary-card'
import { TaskSummaryCard } from '@/components/tasks/task-summary-card'
import { nextPublishedEvent, eventDateLabel, type WeddingEvent } from '@/lib/event-validation'
import type { WeddingSummary } from '@/lib/weddings'
import { weddingDateLabel, dashboardSections } from '@/lib/dashboard-summary'

export type DashboardRole = 'ADMIN' | 'ORGANISER'
export type TeamMember = { id: string; email: string; name?: string | null; role: string }

export function DashboardOverview({
  wedding,
  email,
  name,
  members,
  timing,
  events = [],
  taskData,
  budgetTotals,
  familyCounts,
  invitationSummary,
}: {
  invitationSummary?: {
    published: boolean
    readiness: import('@/lib/invitation-validation').Readiness
  }
  familyCounts?: { active: number; archived: number; unassigned: number }
  budgetTotals?: import('@/lib/budget-validation').BudgetTotals
  events?: WeddingEvent[]
  taskData?: {
    tasks: import('@/lib/task-validation').WeddingTask[]
    members: import('@/lib/task-validation').TaskMember[]
    initialNow: string
  }
  wedding: WeddingSummary
  email: string
  name: string | null
  members: TeamMember[]
  timing: { value: string; label: string }
}) {
  const [largeText, setLargeText] = useState(false)
  const nextEvent = nextPublishedEvent(events, wedding.timeZone || 'Asia/Kolkata')
  const planned = events.filter((e) => e.state !== 'CANCELLED').length
  const role = wedding.role === 'ADMIN' ? 'Admin' : 'Organiser'
  return (
    <div className={largeText ? 'dashboard-large-text' : ''}>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-teal mb-2 text-xs font-semibold tracking-widest uppercase">
            Your wedding workspace
          </p>
          <h1 className="display text-plum text-3xl break-words sm:text-4xl">{wedding.title}</h1>
          <p className="text-ink-muted mt-2 text-sm">
            Welcome{name ? `, ${name}` : ''}. Everything begins with a little planning.
          </p>
        </div>
        <button
          type="button"
          className="btn-secondary min-h-11 text-sm"
          aria-pressed={largeText}
          onClick={() => setLargeText((value) => !value)}
        >
          Aa {largeText ? 'Regular text' : 'Larger text'}
        </button>
      </div>
      <section
        aria-label="Wedding at a glance"
        className="border-border bg-surface-low mb-6 grid gap-5 rounded-xl border p-5 sm:grid-cols-3"
      >
        <div>
          <p className="text-ink-subtle text-xs font-semibold uppercase">Wedding countdown</p>
          <p className="display text-plum mt-2 text-3xl">{timing.value}</p>
          <p className="text-ink-muted mt-1 text-xs">{timing.label}</p>
        </div>
        <div>
          <p className="text-ink-subtle text-xs font-semibold uppercase">Wedding date</p>
          <p className="text-ink mt-2 font-semibold">{weddingDateLabel(wedding.weddingDate)}</p>
          <p className="text-ink-muted mt-1 text-xs">{wedding.city || 'City to be decided'}</p>
        </div>
        <div>
          <p className="text-ink-subtle text-xs font-semibold uppercase">Organising team</p>
          <p className="display text-plum mt-2 text-3xl">{members.length}</p>
          <p className="text-ink-muted mt-1 text-xs">
            {members.length === 1 ? 'member' : 'members'} · Your role: {role}
          </p>
        </div>
      </section>
      <div className="grid gap-5 xl:grid-cols-12">
        <section className="card min-w-0 p-6 xl:col-span-7">
          <div className="border-border mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
            <h2 className="display text-plum text-xl">Your celebration</h2>
            <span className="bg-teal-soft text-teal rounded-full px-3 py-1 text-xs font-semibold">
              Private wedding space
            </span>
          </div>
          <p className="display text-plum text-3xl break-words">
            {wedding.brideName} &amp; {wedding.groomName}
          </p>
          <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-subtle text-xs">Wedding date</dt>
              <dd className="text-ink mt-1 font-semibold">
                {weddingDateLabel(wedding.weddingDate)}
              </dd>
            </div>
            <div>
              <dt className="text-ink-subtle text-xs">Wedding city</dt>
              <dd className="text-ink mt-1 font-semibold break-words">
                {wedding.city || 'To be decided'}
              </dd>
            </div>
          </dl>
        </section>
        <section className="card p-6 xl:col-span-5">
          <h2 className="display text-plum border-border border-b pb-3 text-xl">Getting started</h2>
          <p className="text-ink mt-4 text-sm font-semibold">Your wedding space is ready.</p>
          <p className="text-ink-muted mt-2 text-sm leading-relaxed">
            {role === 'Admin'
              ? 'Use Wedding members to invite your organising team and manage their access.'
              : 'Use Wedding members to see the people planning this celebration with you.'}
          </p>
          <p className="text-ink-subtle mt-4 text-xs leading-relaxed">
            The planning sections below will become available as they are added. Your wedding and
            team details are already saved.
          </p>
        </section>
        <section id="events" className="card min-w-0 p-6 xl:col-span-7">
          <h2 className="display text-plum border-border border-b pb-3 text-xl">Events</h2>
          <p className="display text-plum mt-4 text-3xl">
            {planned} planned {planned === 1 ? 'event' : 'events'}
          </p>
          {nextEvent ? (
            <div className="bg-surface-low mt-4 rounded-lg p-4">
              <p className="text-teal text-xs font-semibold">Next published event</p>
              <h3 className="display text-plum mt-2 text-2xl">{nextEvent.name}</h3>
              <p className="text-ink-muted mt-2 text-sm">
                {eventDateLabel(nextEvent.date)} ·{' '}
                {nextEvent.startTimeTbc ? 'Time to be confirmed' : nextEvent.startTime}
              </p>
              <p className="text-ink-muted mt-2 text-sm">
                {nextEvent.venue.name || 'Venue to be decided'}
              </p>
            </div>
          ) : (
            <p className="text-ink-muted mt-4 text-sm">
              {planned
                ? 'No upcoming published events. Continue planning your celebrations.'
                : 'Add your Haldi, Mehendi, wedding ceremony, or any celebration you’re planning.'}
            </p>
          )}
          <Link className="btn-secondary mt-5 inline-flex" href="/app/events">
            {events.length ? 'View events' : 'Add your first event'} →
          </Link>
        </section>
        {taskData && (
          <TaskSummaryCard {...taskData} timeZone={wedding.timeZone || 'Asia/Kolkata'} />
        )}
        {budgetTotals && <BudgetSummaryCard totals={budgetTotals} />}
        {familyCounts && <FamilySummaryCard summary={familyCounts} />}
        {invitationSummary && <InvitationSummaryCard summary={invitationSummary} />}
        {dashboardSections
          .filter(
            (section) =>
              section.id !== 'events' &&
              (!taskData || section.id !== 'tasks') &&
              (!budgetTotals || section.id !== 'budget') &&
              (!familyCounts || section.id !== 'families') &&
              (!invitationSummary || section.id !== 'invitation'),
          )
          .map((section) => (
            <section
              key={section.id}
              id={section.id}
              aria-labelledby={`${section.id}-heading`}
              className={`card min-w-0 scroll-mt-6 p-6 ${section.id === 'families' || section.id === 'invitation' ? 'xl:col-span-7' : 'xl:col-span-5'}`}
            >
              <div className="border-border mb-5 flex flex-wrap items-center justify-between gap-2 border-b pb-3">
                <h2 id={`${section.id}-heading`} className="display text-plum text-xl">
                  {section.label}
                </h2>
                <span className="bg-surface-low text-ink-muted rounded-full px-3 py-1 text-xs">
                  {section.id === 'photos' ? 'Available' : 'Coming soon'}
                </span>
              </div>
              <div className="bg-surface-low rounded-lg p-5">
                <h3 className="display text-plum text-2xl">{section.title}</h3>
                <p className="text-ink-muted mt-3 text-sm leading-relaxed">{section.copy}</p>
                <p className="text-ink-subtle mt-4 text-xs">{section.detail}</p>
                {section.id === 'photos' && (
                  <Link className="btn-secondary mt-5 inline-flex" href="/app/photos">
                    Manage photo albums →
                  </Link>
                )}
              </div>
            </section>
          ))}
        <section
          id="team"
          aria-labelledby="team-heading"
          className="card min-w-0 scroll-mt-6 p-6 xl:col-span-12"
        >
          <h2 id="team-heading" className="display text-plum border-border border-b pb-3 text-xl">
            Your organising team
          </h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {members.map((member) => (
              <li
                key={member.id}
                className="border-border bg-surface-low min-w-0 rounded-lg border p-4"
              >
                <p className="text-ink font-semibold break-words">{member.name || member.email}</p>
                {member.name && (
                  <p className="text-ink-subtle mt-1 text-xs break-all">{member.email}</p>
                )}
                <p className="text-teal mt-2 text-xs font-semibold">
                  {member.role === 'ADMIN' ? 'Admin' : 'Organiser'}
                  {member.email === email ? ' · You' : ''}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-ink-subtle mt-4 text-xs">
            Manage invitations and access using Wedding members at the top of this page.
          </p>
        </section>
      </div>
    </div>
  )
}
