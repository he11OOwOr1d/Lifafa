import { auth } from '@/auth'
import { Brand } from '@/components/ui/brand'
import { AcceptInvitation } from '@/components/members/accept-invitation'
export const metadata = {
  title: 'Join your wedding team',
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
}
export default async function JoinPage() {
  const session = await auth()
  return (
    <div className="bg-surface min-h-screen p-5">
      <div className="mx-auto max-w-6xl">
        <Brand />
      </div>
      <main id="main-content">
        <AcceptInvitation email={session?.user?.email || null} />
      </main>
    </div>
  )
}
