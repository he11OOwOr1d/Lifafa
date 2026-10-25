import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { budgetWorkspace } from '@/lib/budget/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { BudgetWorkspace } from '@/components/budget/budget-workspace'
export const metadata = { title: 'Wedding budget' }
export default async function BudgetPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id)
  if (!wedding) redirect('/onboarding')
  const [team, data] = await Promise.all([
    memberOverview(session.user.id),
    budgetWorkspace(session.user.id),
  ])
  return (
    <DashboardShell
      activePage="budget"
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    >
      <BudgetWorkspace data={data} />
    </DashboardShell>
  )
}
