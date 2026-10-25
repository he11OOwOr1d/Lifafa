import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { familyWorkspace } from '@/lib/families/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { FamiliesHub } from '@/components/rsvp/families-hub'
import { rsvpWorkspace } from '@/lib/rsvp/service'
export const metadata = { title: 'Wedding families' }
export default async function FamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ familyId?: string }>
}) {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id, true)
  if (!wedding) redirect('/onboarding')
  const rsvp = await rsvpWorkspace(session.user.id)
  const [team, data, params] = await Promise.all([
    rsvp.readOnly ? Promise.resolve({ members: [] }) : memberOverview(session.user.id),
    rsvp.readOnly
      ? Promise.resolve({ families: [], events: [], role: rsvp.role })
      : familyWorkspace(session.user.id),
    searchParams,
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
      <FamiliesHub families={data} rsvp={rsvp} initialFamilyId={params.familyId || ''} />
    </DashboardShell>
  )
}
