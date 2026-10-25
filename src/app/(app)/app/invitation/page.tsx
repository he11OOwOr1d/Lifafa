import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { invitationWorkspace } from '@/lib/invitations/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { InvitationWorkspace } from '@/components/invitations/invitation-workspace'
export const metadata = { title: 'Wedding invitation' }
export default async function InvitationPage({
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
    invitationWorkspace(session.user.id),
    searchParams,
  ])
  return (
    <DashboardShell
      activePage="invitation"
      wedding={wedding}
      email={session.user.email || ''}
      name={session.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    >
      <InvitationWorkspace
        initialData={data}
        initialFamilyId={typeof params['familyId'] === 'string' ? params['familyId'] : ''}
      />
    </DashboardShell>
  )
}
