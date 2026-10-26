import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { listEvents } from '@/lib/events/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { EventsWorkspace } from '@/components/events/events-workspace'
export const metadata = { title: 'Wedding events' }
export default async function EventsPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id, true)
  if (!wedding) redirect('/onboarding')
  const [team, events] = await Promise.all([
    wedding.lifecycle === 'ARCHIVED'
      ? Promise.resolve({ members: [] })
      : memberOverview(session.user.id),
    listEvents(session.user.id, true),
  ])
  return (
    <DashboardShell
      activePage="events"
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    >
      <EventsWorkspace
        events={events}
        timeZone={wedding.timeZone || 'Asia/Kolkata'}
        readOnly={wedding.lifecycle === 'ARCHIVED'}
      />
    </DashboardShell>
  )
}
