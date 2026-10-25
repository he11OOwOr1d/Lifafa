import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { familyWorkspace } from '@/lib/families/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { FamiliesWorkspace } from '@/components/families/families-workspace'
export const metadata = { title: 'Wedding families' }
export default async function FamiliesPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id)
  if (!wedding) redirect('/onboarding')
  const [team, data] = await Promise.all([
    memberOverview(session.user.id),
    familyWorkspace(session.user.id),
  ])
  return (
    <DashboardShell
      activePage="families"
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    >
      <FamiliesWorkspace data={data} />
    </DashboardShell>
  )
}
