import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { currentWedding } from '@/lib/weddings'
import { SetupHeader } from '@/components/onboarding/setup-header'
import { SuccessRedirect } from '@/components/onboarding/success-redirect'

export const metadata = {
  title: 'Your wedding space is ready',
  robots: { index: false, follow: false },
}
export default async function SuccessPage() {
  const session = await auth()
  if (!session?.user?.id) redirect('/sign-in')
  const wedding = await currentWedding(session.user.id)
  if (!wedding) redirect('/onboarding')
  const date = wedding.weddingDate
    ? new Date(wedding.weddingDate).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      })
    : 'To be decided'
  return (
    <div className="min-h-screen bg-[#fbf8f4]">
      <SetupHeader email={session.user.email || ''} showMembers />
      <main id="main-content" className="mx-auto max-w-2xl px-5 py-10 sm:py-14">
        <p className="text-ink-muted mb-6 text-center text-xs tracking-widest uppercase">
          Your wedding space
        </p>
        <div className="mb-8 text-center">
          <p className="mb-3 text-xs font-semibold tracking-widest text-[#8d6714]">
            शुभ आरंभ · AN AUSPICIOUS BEGINNING
          </p>
          <h1 className="display text-plum text-4xl sm:text-5xl">Your wedding space is ready.</h1>
          <p className="display text-ink-muted mt-3 text-xl italic">
            A little less chaos. More room for celebration.
          </p>
        </div>
        <article className="overflow-hidden rounded-2xl border border-[#ecdcd1] bg-white p-6 shadow-md sm:p-10">
          <div
            aria-hidden="true"
            className="relative mx-auto mb-8 flex h-44 max-w-80 flex-col items-center justify-between overflow-hidden rounded-xl border border-[#c29b38] bg-gradient-to-b from-[#4a2835] to-[#321320] p-5 shadow-lg"
          >
            <svg className="absolute inset-x-0 top-0 w-full" viewBox="0 0 320 100">
              <path d="M0 0 160 85 320 0" fill="#5c2236" stroke="#c29b38" />
            </svg>
            <span className="relative rounded bg-[#fdfbf7] px-5 py-2 text-xs tracking-widest text-[#664b30]">
              A NEW BEGINNING · सदा मंगलम्
            </span>
            <span className="relative flex size-14 items-center justify-center rounded-full border-2 border-[#f4e7c5] bg-[#a87f22] text-xl text-white">
              ✓
            </span>
            <p className="display relative text-sm text-[#f4e7c5]">हर योगदान, नई शुरुआत के नाम</p>
          </div>
          <section
            aria-label="Wedding summary"
            className="rounded-xl border border-[#e8ded6] bg-[#faf7f3] p-5"
          >
            <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
              Your private celebration
            </p>
            <h2 className="display text-plum mb-5 text-3xl break-words">{wedding.title}</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              {[
                ['Couple', `${wedding.brideName} & ${wedding.groomName}`],
                ['Wedding date', date],
                ...(wedding.city ? [['Wedding city', wedding.city]] : []),
                ['Your role', wedding.role === 'ADMIN' ? 'Admin' : 'Organiser'],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-lg border border-[#eee7e0] bg-white p-3"
                >
                  <dt className="text-ink-subtle mb-1 text-xs">{label}</dt>
                  <dd className="text-ink font-semibold break-words">{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          <p className="text-ink-muted mt-6 text-center text-sm">
            Your wedding space is ready for planning.
          </p>
          <SuccessRedirect />
        </article>
        <p className="text-ink-subtle mt-6 text-center text-xs">
          Lifafa · Everything your wedding needs, wrapped with care.
        </p>
      </main>
    </div>
  )
}
