import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'

export const metadata: Metadata = {
  title: 'Wedding space',
  robots: { index: false, follow: false },
}

export default async function AppLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  if (!(await currentWedding(session.user.id, true))) redirect('/onboarding')

  return <>{children}</>
}
