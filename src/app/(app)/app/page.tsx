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
  const team = await memberOverview(session.user.id)
  return (
    <DashboardShell
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    />
  )
}
