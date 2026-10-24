'use client'
import { useEffect, useState, useRef } from 'react'
import { useRouter } from 'next/navigation'
type Overview = {
  role: string
  currentMemberId: string
  members: { id: string; email: string; name?: string | null; role: string; version: number }[]
  invitations: { id: string; email: string; role: string; state: string }[]
}
const roleLabel = (role: string) => (role === 'ADMIN' ? 'Admin' : 'Organiser')
export function MemberPanel() {
  const router = useRouter()
  const mutationKey = useRef('')
  const [change, setChange] = useState<{
    id: string
    email: string
    version: number
    role: string | null
  } | null>(null)
  const requestKey = useRef('')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('ORGANISER')
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  async function load() {
    const response = await fetch('/api/v1/app/member-invitations')
    const body = await response.json()
    if (!response.ok) throw new Error(body.error || 'Unable to load members.')
    setOverview(body)
  }
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load().catch((e) => setError(e.message))
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])
  async function invite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPending(true)
    setError('')
    setMessage('')
    try {
      requestKey.current ||= crypto.randomUUID()
      const invitationRequestKey = requestKey.current
      const response = await fetch('/api/v1/app/member-invitations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': invitationRequestKey },
        body: JSON.stringify({ email, role, requestKey: invitationRequestKey }),
      })
      const body = await response.json()
      requestKey.current = ''
      if (!response.ok) throw new Error(body.error || 'Unable to send invitation.')
      setMessage('Invitation sent. They must verify the email link to join.')
      setEmail('')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send invitation.')
    } finally {
      setPending(false)
    }
  }
  async function confirmChange() {
    if (!change) return
    setPending(true)
    setError('')
    setMessage('')
    try {
      mutationKey.current ||= crypto.randomUUID()
      const response = await fetch(`/api/v1/app/members/${change.id}`, {
        method: change.role === null ? 'DELETE' : 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'If-Match': `"${change.version}"`,
          'Idempotency-Key': mutationKey.current,
        },
        body: JSON.stringify(change.role === null ? {} : { role: change.role }),
      })
      const body = await response.json()
      if (!response.ok) {
        if (response.status === 412) {
          setChange(null)
          mutationKey.current = ''
          await load()
        }
        throw new Error(body.error || 'Unable to update member.')
      }
      const self = overview?.currentMemberId === change.id
      setMessage(
        change.role === null
          ? 'Member removed. Their wedding access has ended.'
          : 'Member role updated.',
      )
      setChange(null)
      mutationKey.current = ''
      if (self && change.role === null) {
        router.replace('/onboarding')
        router.refresh()
        return
      }
      await load()
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to update member.')
    } finally {
      setPending(false)
    }
  }
  return (
    <section
      aria-labelledby="members-heading"
      className="border-border bg-surface-white mb-6 rounded-xl border p-5"
    >
      <h2 id="members-heading" className="display text-plum text-2xl">
        Your organising team
      </h2>
      <p className="text-ink-muted mt-2 text-sm">
        Admins invite members, change roles, and remove access. Organisers can view the team.
      </p>
      {overview && (
        <>
          <ul className="mt-4 space-y-2">
            {overview.members.map((member) => (
              <li
                key={member.id}
                className="text-ink border-border bg-surface-low flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm"
              >
                <span className="min-w-0">
                  {member.name && (
                    <span className="block font-semibold break-words">{member.name}</span>
                  )}
                  <span className="text-ink-muted block break-all">{member.email}</span>
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${member.role === 'ADMIN' ? 'text-plum bg-[#f4ebef]' : 'text-teal bg-[#edf3ef]'}`}
                >
                  {roleLabel(member.role)}
                </span>
                {overview.role === 'ADMIN' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={
                        pending ||
                        (member.role === 'ADMIN' &&
                          overview.members.filter((m) => m.role === 'ADMIN').length === 1)
                      }
                      className="btn-secondary min-h-11 text-xs disabled:opacity-40"
                      onClick={() => {
                        mutationKey.current = ''
                        setChange({
                          id: member.id,
                          email: member.email,
                          version: member.version,
                          role: member.role === 'ADMIN' ? 'ORGANISER' : 'ADMIN',
                        })
                        setError('')
                      }}
                    >
                      {member.role === 'ADMIN' ? 'Make Organiser' : 'Make Admin'}
                    </button>
                    <button
                      type="button"
                      disabled={
                        pending ||
                        (member.role === 'ADMIN' &&
                          overview.members.filter((m) => m.role === 'ADMIN').length === 1)
                      }
                      className="text-error min-h-11 px-3 text-xs font-semibold disabled:opacity-40"
                      onClick={() => {
                        mutationKey.current = ''
                        setChange({
                          id: member.id,
                          email: member.email,
                          version: member.version,
                          role: null,
                        })
                        setError('')
                      }}
                    >
                      Remove
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {overview.role === 'ADMIN' && (
            <p className="text-ink-subtle mt-3 text-xs">
              At least one Admin must remain. Promote another member before changing the last Admin.
            </p>
          )}
          {change && (
            <div
              role="group"
              aria-label="Confirm member change"
              className="border-border bg-surface-low mt-4 rounded-lg border p-4"
            >
              <p className="text-ink text-sm break-words">
                {change.role === null
                  ? `Remove ${change.email} from this wedding? Their past work will remain, but their access will end.`
                  : `Change ${change.email} to ${roleLabel(change.role)}?`}
              </p>
              {change.id === overview.currentMemberId && (
                <p className="text-error mt-2 text-sm">
                  This changes your own access. You will lose member management controls.
                </p>
              )}
              <div className="mt-3 flex gap-3">
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => void confirmChange()}
                  className="btn-primary min-h-11 disabled:opacity-60"
                >
                  {pending ? 'Saving…' : 'Confirm change'}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setChange(null)
                    mutationKey.current = ''
                  }}
                  className="btn-secondary min-h-11"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
          {overview.role === 'ADMIN' && (
            <form onSubmit={invite} className="border-border mt-5 space-y-3 border-t pt-5">
              <label className="text-ink block text-sm font-semibold" htmlFor="member-email">
                Invite by email
              </label>
              <input
                id="member-email"
                type="email"
                required
                maxLength={254}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={pending}
                placeholder="name@example.com"
                className="border-border bg-surface-low min-h-12 w-full rounded-lg border px-3"
              />
              <label htmlFor="member-role" className="text-ink block text-sm font-semibold">
                Member role
              </label>
              <select
                id="member-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                disabled={pending}
                className="border-border min-h-12 w-full rounded-lg border px-3"
              >
                <option value="ORGANISER">Organiser — helps with the wedding</option>
                <option value="ADMIN">Admin — can invite other members</option>
              </select>
              <button disabled={pending} className="btn-primary min-h-12 disabled:opacity-60">
                {pending ? 'Sending invitation…' : 'Send verification invitation'}
              </button>
              <p className="text-ink-subtle text-xs">
                Links expire in 24 hours. A person can belong to one active wedding.
              </p>
            </form>
          )}
        </>
      )}
      {!overview && !error && <p className="text-ink-muted mt-4 text-sm">Loading team…</p>}
      {message && (
        <p role="status" className="text-teal mt-4 text-sm">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="text-error mt-4 text-sm">
          {error}
        </p>
      )}
    </section>
  )
}
