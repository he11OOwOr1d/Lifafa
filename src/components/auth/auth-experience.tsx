'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { ArrowForwardIcon, InboxIcon, MailIcon, ShieldCheckIcon } from '@/components/ui/icons'

const assurances = ['Email and password', 'Password protected', 'No email delivery needed']

export function AuthExperience({ mode = 'signin' }: { mode?: 'signin' | 'signup' }) {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedEmail = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Please enter a valid email address.')
      return
    }
    if (password.length < 12 || password.length > 128) {
      setError('Your password must be between 12 and 128 characters.')
      return
    }
    setError('')
    setIsSubmitting(true)

    try {
      if (mode === 'signup') {
        const response = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, password }),
        })
        const body = (await response.json()) as { error?: string }
        if (!response.ok) {
          setError(body.error || 'We couldn’t create your account. Please try again.')
          return
        }
      }

      const result = await signIn('credentials', {
        email: normalizedEmail,
        password,
        redirect: false,
        redirectTo: '/onboarding',
      })

      if (!result?.ok || result.error) {
        setError(
          mode === 'signup'
            ? 'We couldn’t create your account or sign you in. If you already have an account, check your password and try signing in.'
            : 'Email or password is incorrect. Please try again.',
        )
        return
      }

      router.replace(sessionStorage.getItem('lifafa-member-invite') ? '/join' : '/onboarding')
      router.refresh()
    } catch {
      setError('We couldn’t complete sign in. Please try again later.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main
      id="main-content"
      className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-8 lg:py-10"
    >
      <section className="grid items-stretch gap-6 lg:grid-cols-12 lg:gap-7">
        <div className="bg-surface-low relative overflow-hidden rounded-xl p-6 shadow-sm sm:p-10 lg:col-span-5">
          <div className="bg-plum-soft/20 pointer-events-none absolute -top-20 -right-20 size-64 rounded-full blur-3xl" />
          <div className="bg-teal-container/30 pointer-events-none absolute -bottom-20 -left-20 size-64 rounded-full blur-3xl" />
          <div className="relative flex h-full flex-col">
            <p className="text-teal flex flex-wrap items-center gap-2 text-[11px] font-semibold tracking-[0.1em] uppercase">
              Atelier Logistique
              <span className="bg-border-strong size-1.5 rounded-full" aria-hidden="true" />
              <span className="text-ink-subtle font-medium tracking-normal normal-case">
                Est. 2025
              </span>
            </p>
            <h1 className="display text-plum mt-4 text-5xl leading-none font-normal">Lifafa</h1>
            <p className="display text-ink mt-3 text-[22px] leading-7 font-normal">
              Everything your wedding needs, wrapped with care.
            </p>
            <p className="text-ink-muted mt-5 text-base leading-relaxed">
              One calm, disciplined space for couples, parents, and organisers to plan the
              celebration together without logistical chaos.
            </p>

            <div className="bg-surface-container mt-6 rounded-lg p-4">
              <p className="display text-plum text-[22px] leading-7">
                “हर योगदान, नई शुरुआत के नाम।”
              </p>
              <p className="text-teal mt-1 text-xs font-semibold">
                Every contribution, for a new beginning.
              </p>
            </div>

            <EnvelopeArtwork />

            <ul className="mt-2 flex flex-wrap gap-2">
              {assurances.map((item) => (
                <li
                  key={item}
                  className="bg-surface-highest text-ink-muted inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                >
                  <span className="bg-teal size-1.5 rounded-full" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>

            <div className="bg-surface-container/60 mt-6 flex items-start gap-3 rounded-lg p-4">
              <span className="text-teal mt-0.5 shrink-0">
                <ShieldCheckIcon />
              </span>
              <p className="text-ink-muted text-[13px] leading-relaxed">
                <strong className="text-ink font-semibold">Private wedding spaces.</strong> All
                family records, RSVP responses, and gifting ledgers are strictly invite-only. Guests
                never need an account.
              </p>
            </div>
          </div>
        </div>

        <div className="bg-surface-white border-border flex flex-col justify-between rounded-xl border p-6 shadow-md sm:p-10 lg:col-span-7">
          <div>
            <p className="text-teal text-xs font-semibold tracking-wider uppercase">
              Welcome to Lifafa
            </p>
            <h2 className="display text-plum mt-1 text-4xl leading-tight font-normal">
              {mode === 'signup' ? 'Create your Lifafa account.' : 'Plan your wedding together.'}
            </h2>
            <p className="text-ink-muted mt-3 text-base leading-relaxed">
              {mode === 'signup'
                ? 'Create an account with your email address and a password.'
                : 'Enter your email address and password to access your account.'}
            </p>

            <form className="mt-7" onSubmit={submit} noValidate>
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="email" className="text-ink text-base font-semibold">
                  Email address
                </label>
                <span className="text-ink-subtle text-[13px]">Personal or family inbox</span>
              </div>
              <div className="relative mt-2">
                <span className="text-ink-subtle pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
                  <MailIcon />
                </span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  aria-describedby={error ? 'email-error' : 'email-hint'}
                  aria-invalid={Boolean(error)}
                  placeholder="nikhil@example.com"
                  className="bg-surface-low text-ink placeholder:text-ink-subtle focus:bg-surface-white focus:ring-plum/10 focus:border-plum min-h-12 w-full rounded-lg border border-transparent pr-4 pl-11 text-base shadow-sm focus:ring-4 focus:outline-none"
                />
              </div>
              <label htmlFor="password" className="text-ink mt-5 block text-base font-semibold">
                Password
              </label>
              <div className="relative mt-2">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  minLength={mode === 'signup' ? 12 : undefined}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  aria-describedby={mode === 'signup' ? 'password-hint' : undefined}
                  className="bg-surface-low text-ink placeholder:text-ink-subtle focus:bg-surface-white focus:ring-plum/10 focus:border-plum min-h-12 w-full rounded-lg border border-transparent pr-16 pl-4 text-base shadow-sm focus:ring-4 focus:outline-none"
                  placeholder={mode === 'signup' ? 'At least 12 characters' : 'Your password'}
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="text-plum hover:text-plum-deep focus-visible:ring-plum absolute inset-y-0 right-0 rounded-r-lg px-4 text-sm font-semibold focus-visible:ring-2 focus-visible:outline-none"
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              {mode === 'signup' && (
                <p id="password-hint" className="text-ink-subtle mt-2 text-[13px]">
                  Use 12–128 characters. We don’t send email, so your address cannot be verified or
                  used to reset your password.
                </p>
              )}
              {error ? (
                <p
                  id="email-error"
                  role="alert"
                  className="text-error mt-2 flex items-center gap-1 text-[13px] font-medium"
                >
                  {error}
                </p>
              ) : (
                <p id="email-hint" className="text-ink-subtle mt-2 text-[13px]">
                  {mode === 'signup'
                    ? 'Email delivery and password recovery are not enabled.'
                    : 'New to Lifafa? Create an account using your email and a password.'}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="btn-primary mt-5 min-h-12 w-full text-base disabled:cursor-wait disabled:opacity-70"
              >
                {isSubmitting
                  ? mode === 'signup'
                    ? 'Creating your account…'
                    : 'Signing in…'
                  : mode === 'signup'
                    ? 'Create account'
                    : 'Sign in'}
                <ArrowForwardIcon />
              </button>

              <p className="text-ink-subtle mt-5 text-center text-[13px]">
                By continuing, you agree to Lifafa’s Terms of Service and Privacy Policy.
              </p>
              <p className="text-ink-subtle mt-4 text-center text-[13px]">
                {mode === 'signup' ? 'Already have an account?' : 'New to Lifafa?'}{' '}
                <Link
                  className="text-plum hover:text-plum-deep font-semibold underline underline-offset-2"
                  href={mode === 'signup' ? '/sign-in' : '/sign-up'}
                >
                  {mode === 'signup' ? 'Sign in' : 'Create an account'}
                </Link>
              </p>
            </form>
          </div>

          <div className="bg-surface-low mt-8 flex items-start gap-3 rounded-lg p-4">
            <span className="bg-teal-container text-teal flex size-10 shrink-0 items-center justify-center rounded-full">
              <InboxIcon />
            </span>
            <div>
              <h3 className="text-ink text-base font-semibold">
                Opening an invitation or photo album?
              </h3>
              <p className="text-ink-muted mt-0.5 text-[13px] leading-relaxed">
                Wedding guests and attendees never need an account. Simply open the unique private
                link shared on WhatsApp, SMS, or card by the wedding host.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}

function EnvelopeArtwork() {
  return (
    <svg
      className="mx-auto mt-8 mb-6 h-36 w-52"
      viewBox="0 0 208 150"
      role="img"
      aria-label="Folded Lifafa envelope illustration"
    >
      <rect x="8" y="20" width="192" height="104" rx="4" fill="#ffffff" />
      <path d="M8 20l96 66 96-66" fill="#efecf5" opacity="0.75" />
      <path d="M8 124l96-58 96 58" fill="#f5f2fb" opacity="0.6" />
      <path
        d="M8 20l96 62 96-62"
        fill="none"
        stroke="#4a2835"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <line
        x1="20"
        y1="132"
        x2="188"
        y2="132"
        stroke="#2b6862"
        strokeWidth="1"
        strokeDasharray="3 4"
        opacity="0.5"
      />
      <circle cx="104" cy="78" r="14" fill="#4a2835" />
      <path
        d="M99 78l3.5 3.5L110 74"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
