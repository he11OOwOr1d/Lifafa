import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { SetupHeader } from '@/components/onboarding/setup-header'
import { WeddingForm } from '@/components/onboarding/wedding-form'

export const metadata = {
  title: 'Create your wedding space',
  robots: { index: false, follow: false },
}
export default async function OnboardingPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  if (await currentWedding(session.user.id)) redirect('/onboarding/success')
  return (
    <div className="bg-surface min-h-screen">
      <SetupHeader email={session.user.email || ''} />
      <div className="border-border bg-surface-white border-b px-5 py-3 text-center text-xs tracking-wide">
        STEP 1 OF 2 · CREATING YOUR WEDDING
      </div>
      <main id="main-content" className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        <div className="mb-10 text-center">
          <p className="text-teal mb-4 text-xs font-semibold tracking-widest uppercase">
            Let’s begin
          </p>
          <h1 className="display text-plum text-4xl sm:text-5xl">
            Your celebration starts here<span className="text-teal">.</span>
          </h1>
          <p className="text-ink-muted mx-auto mt-4 max-w-lg leading-relaxed">
            Add a few details to create your private wedding space. You can update them later.
          </p>
        </div>
        <WeddingForm />
        <p className="text-ink-subtle mt-8 text-center text-xs tracking-widest uppercase">
          Lifafa · A new beginning
        </p>
      </main>
    </div>
  )
}
