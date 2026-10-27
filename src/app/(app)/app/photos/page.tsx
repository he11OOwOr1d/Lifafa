import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { memberOverview } from '@/lib/members/service'
import { mediaWorkspace } from '@/lib/media/service'
import { weddingCountdown } from '@/lib/dashboard-summary'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PhotosWorkspace } from '@/components/media/photos-workspace'
export const metadata = { title: 'Photos & memories' }
export default async function PhotosPage() {
  const s = await auth()
  if (!s?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(s.user.id, true)
  if (!wedding) redirect('/onboarding')
  const [data, team] = await Promise.all([
    mediaWorkspace(s.user.id),
    wedding.lifecycle === 'ARCHIVED' ? Promise.resolve({ members: [] }) : memberOverview(s.user.id),
  ])
  return (
    <DashboardShell
      activePage="photos"
      wedding={wedding}
      email={s.user.email || ''}
      name={s.user.name || null}
      members={team.members}
      timing={weddingCountdown(wedding.weddingDate, wedding.timeZone)}
    >
      <PhotosWorkspace initialData={data} />
    </DashboardShell>
  )
}
