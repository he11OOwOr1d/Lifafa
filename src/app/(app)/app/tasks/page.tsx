import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { taskWorkspace } from '@/lib/tasks/service'
import { emptyTaskFilters } from '@/lib/task-validation'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { TasksWorkspace } from '@/components/tasks/tasks-workspace'
export const metadata = { title: 'Wedding tasks' }
export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id)
  if (!wedding) redirect('/onboarding')
  const [team, data, params] = await Promise.all([
    memberOverview(session.user.id),
    taskWorkspace(session.user.id),
    searchParams,
  ])
  const filters = {
    ...emptyTaskFilters,
    status:
      typeof params['status'] === 'string' && ['TODO', 'DOING', 'DONE'].includes(params['status'])
        ? params['status']
        : '',
    overdueOnly: params['overdue'] === 'true',
    dueToday: params['dueToday'] === 'true',
  }
  return (
    <DashboardShell
      activePage="tasks"
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    >
      <TasksWorkspace
        key={JSON.stringify(filters)}
        {...data}
        userId={session.user.id}
        initialNow={new Date().toISOString()}
        initialFilters={filters}
      />
    </DashboardShell>
  )
}
