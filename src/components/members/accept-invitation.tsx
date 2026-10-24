'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signIn, signOut } from 'next-auth/react'

type Invitation = {
  email: string
  role: 'ADMIN' | 'ORGANISER'
  weddingTitle: string
  invitedBy: string
  existingAccount: boolean
}

export function AcceptInvitation({ email }: { email: string | null }) {
  const router = useRouter()
  const [token, setToken] = useState('')
  const [invitation, setInvitation] = useState<Invitation | null>(null)
  const [ready, setReady] = useState(false)
  const [name, setName] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [joined, setJoined] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      try {
        const fragment = window.location.hash.slice(1)
        if (/^[a-f0-9]{64}$/.test(fragment)) {
          sessionStorage.setItem('lifafa-member-invite', fragment)
          window.history.replaceState(null, '', '/join')
        } else if (fragment) {
          sessionStorage.removeItem('lifafa-member-invite')
          throw new Error(
            'This invitation link is invalid. Open the complete link from your email.',
          )
        }
        const savedToken = sessionStorage.getItem('lifafa-member-invite') || ''
        if (!savedToken)
          throw new Error('Open the complete invitation link from your email to continue.')
        const response = await fetch('/api/v1/member-invitations/preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: savedToken }),
        })
        const body = await response.json()
        if (!response.ok) throw new Error(body.error || 'Unable to load invitation.')
        if (!cancelled) {
          setToken(savedToken)
          setInvitation(body)
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Unable to load invitation.')
      } finally {
        if (!cancelled) setReady(true)
      }
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  function complete() {
    sessionStorage.removeItem('lifafa-member-invite')
    router.replace('/onboarding/success')
    router.refresh()
  }

  async function accept() {
    const response = await fetch('/api/v1/member-invitations/accept', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
    })
    const body = await response.json()
    if (!response.ok) throw new Error(body.error || 'Unable to accept invitation.')
  }

  async function join(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!invitation || pending) return
    setPending(true)
    setError('')
    try {
      let membershipCreated = joined
      if (!email) {
        if (!invitation.existingAccount && !membershipCreated) {
          const response = await fetch('/api/v1/member-invitations/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token, name, password }),
          })
          const body = await response.json()
          if (!response.ok) {
            if (response.status === 409) setInvitation({ ...invitation, existingAccount: true })
            throw new Error(body.error || 'Unable to create your account.')
          }
          membershipCreated = true
          setJoined(true)
        }
        const result = await signIn('credentials', {
          email: invitation.email,
          password,
          redirect: false,
          redirectTo: '/onboarding/success',
        })
        if (!result?.ok || result.error) {
          throw new Error(
            membershipCreated
              ? 'Your account was created and you joined the wedding. Try signing in with the password you just chose.'
              : 'The password is incorrect. Use the password for your existing account.',
          )
        }
      }
      if (!membershipCreated) await accept()
      complete()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to join the wedding. Please try again.')
    } finally {
      setPending(false)
    }
  }

  const wrongAccount = Boolean(
    email && invitation && email.toLowerCase() !== invitation.email.toLowerCase(),
  )
  const newAccount = invitation && !invitation.existingAccount && !joined
  return (
    <section className="border-border bg-surface-white mx-auto my-10 max-w-lg rounded-2xl border p-6 shadow-sm sm:my-14 sm:p-9">
      <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
        A place in the celebration
      </p>
      <h1 className="display text-plum text-3xl sm:text-4xl">Join your wedding team.</h1>
      {!ready && (
        <p role="status" className="text-ink-muted mt-5">
          Loading your invitation…
        </p>
      )}
      {invitation && (
        <>
          <div className="border-border bg-surface-low mt-6 rounded-xl border p-5">
            <h2 className="display text-plum text-2xl break-words">{invitation.weddingTitle}</h2>
            <p className="text-ink-muted mt-2 text-sm break-words">
              Invited by {invitation.invitedBy}
            </p>
            <span className="text-teal mt-3 inline-flex rounded-full bg-[#edf3ef] px-3 py-1 text-xs font-semibold">
              Joining as {invitation.role === 'ADMIN' ? 'Admin' : 'Organiser'}
            </span>
          </div>
          {wrongAccount ? (
            <div className="mt-6">
              <p className="text-ink-muted text-sm break-words">
                This invitation is for {invitation.email}. You’re signed in as {email}.
              </p>
              <button
                type="button"
                className="btn-primary mt-5 min-h-12 w-full"
                onClick={() => void signOut({ callbackUrl: '/join' })}
              >
                Use the invited account
              </button>
            </div>
          ) : (
            <form onSubmit={join} className="mt-6 space-y-5">
              <p className="text-ink-muted text-sm leading-relaxed">
                {email
                  ? 'Confirm your invitation to join with the role chosen by your Admin.'
                  : newAccount
                    ? 'Add your name and choose a password. We’ll create your account and add you to the wedding in one step.'
                    : joined
                      ? 'Your place in the wedding is ready. Sign in to continue.'
                      : 'You already have an account. Enter your password to sign in and join this wedding.'}
              </p>
              <div>
                <label htmlFor="invited-email" className="text-ink block text-sm font-semibold">
                  Invited email
                </label>
                <input
                  id="invited-email"
                  value={invitation.email}
                  readOnly
                  type="email"
                  autoComplete="username"
                  className="border-border bg-surface-low text-ink-muted mt-2 min-h-12 w-full rounded-lg border px-3 text-sm"
                />
              </div>
              {!email && newAccount && (
                <div>
                  <label htmlFor="invite-name" className="text-ink block text-sm font-semibold">
                    Your name
                  </label>
                  <input
                    id="invite-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                    required
                    maxLength={100}
                    disabled={pending}
                    placeholder="How should your team know you?"
                    className="border-border focus:border-plum focus:ring-plum/10 mt-2 min-h-12 w-full rounded-lg border px-3 focus:ring-4 focus:outline-none"
                  />
                </div>
              )}
              {!email && (
                <div>
                  <label htmlFor="invite-password" className="text-ink block text-sm font-semibold">
                    {newAccount ? 'Choose a password' : 'Password'}
                  </label>
                  <div className="relative mt-2">
                    <input
                      id="invite-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete={newAccount ? 'new-password' : 'current-password'}
                      required
                      minLength={newAccount ? 12 : 1}
                      maxLength={128}
                      disabled={pending}
                      aria-describedby={newAccount ? 'invite-password-hint' : undefined}
                      className="border-border focus:border-plum focus:ring-plum/10 min-h-12 w-full rounded-lg border pr-16 pl-3 focus:ring-4 focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword(!showPassword)}
                      className="text-plum absolute inset-y-0 right-0 px-3 text-sm font-semibold"
                    >
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                  {newAccount && (
                    <p id="invite-password-hint" className="text-ink-subtle mt-2 text-xs">
                      Use 12–128 characters. You’ll use this password to sign in later.
                    </p>
                  )}
                </div>
              )}
              <button
                disabled={pending}
                className="btn-primary min-h-12 w-full disabled:opacity-60"
              >
                {pending
                  ? 'Joining your wedding…'
                  : joined
                    ? 'Sign in and continue'
                    : 'Join wedding'}
              </button>
              {newAccount && (
                <p className="text-ink-subtle text-center text-xs leading-relaxed">
                  By joining, you agree to Lifafa’s Terms of Service and Privacy Policy. Your
                  invitation confirms your email address.
                </p>
              )}
            </form>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="text-error mt-5 text-sm leading-relaxed">
          {error}
        </p>
      )}
      {ready && (!invitation || joined || error) && (
        <Link
          href="/sign-in"
          className="text-plum mt-5 inline-flex min-h-11 items-center text-sm font-semibold underline"
        >
          Sign in to your account
        </Link>
      )}
    </section>
  )
}
