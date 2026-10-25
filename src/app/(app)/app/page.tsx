import { invitationWorkspace } from '@/lib/invitations/service'
import { familyWorkspace } from '@/lib/families/service'
import { familySummary } from '@/lib/family-validation'
import { budgetWorkspace } from '@/lib/budget/service'
import { taskWorkspace } from '@/lib/tasks/service'
import { listEvents } from '@/lib/events/service'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'

export const metadata = { title: 'Dashboard' }
export default async function AppPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id)
  if (!wedding) redirect('/onboarding')
  const [team, events, taskData, budgetData, familyData, invitationData] = await Promise.all([
    memberOverview(session.user.id),
    listEvents(session.user.id),
    taskWorkspace(session.user.id),
    budgetWorkspace(session.user.id),
    familyWorkspace(session.user.id),
    invitationWorkspace(session.user.id),
  ])
  return (
    <DashboardShell
      events={events}
      budgetTotals={budgetData.totals}
      familyCounts={familySummary(familyData.families)}
      invitationSummary={{
        published: invitationData.published,
        readiness: invitationData.readiness,
      }}
      taskData={{
        tasks: taskData.tasks,
        members: taskData.members,
        initialNow: new Date().toISOString(),
      }}
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    />
  )
}
