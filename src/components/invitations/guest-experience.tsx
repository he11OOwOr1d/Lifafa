'use client'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { InvitationAlbums } from '@/components/media/guest-media'
import { GuestRsvpPanel } from '@/components/rsvp/guest-rsvp'
import { GuestCard } from './guest-card'
import type { GuestInvitation } from '@/lib/invitation-validation'
function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}
function GuestViewer({ token }: { token: string }) {
  const [data, setData] = useState<GuestInvitation | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0)
  const unavailable = useCallback(() => {
    setData(null)
    setLoading(false)
  }, [])
  function retry() {
    setLoading(true)
    setData(null)
    setError('')
    setAttempt((value) => value + 1)
  }
  useEffect(() => {
    const controller = new AbortController()
    const request = /^[A-Za-z0-9_-]{43}$/.test(token)
      ? fetch('/api/invitations/view', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store',
          signal: controller.signal,
        })
      : Promise.resolve(null)
    void request
      .then(async (response) => {
        if (!response || controller.signal.aborted) return
        const result = await response.json()
        if (controller.signal.aborted) return
        if (!response.ok) {
          setError(result.error || 'Please try again in a moment.')
          return
        }
        setData(result.available ? result.invitation : null)
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError')
          setError('Unable to load this invitation. Please try again.')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    const visible = () => {
      if (document.visibilityState === 'visible') {
        setAttempt((value) => value + 1)
      }
    }
    document.addEventListener('visibilitychange', visible)
    return () => {
      controller.abort()
      document.removeEventListener('visibilitychange', visible)
    }
  }, [token, attempt])
  return (
    <main className="min-h-screen bg-[#f7f3ee] px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-2xl">
        {loading ? (
          <div className="card p-10 text-center">
            <p role="status" className="display text-plum text-2xl">
              Opening your invitation…
            </p>
          </div>
        ) : data ? (
          <>
            <GuestCard invitation={data} showRsvp />
            <GuestRsvpPanel
              token={token}
              contactName={data.contactName}
              contactPhone={data.contactPhone}
              onUnavailable={unavailable}
            />
            <InvitationAlbums token={token} />
          </>
        ) : (
          <section className="card p-8 text-center sm:p-12">
            <p className="text-teal text-xs tracking-widest uppercase">Lifafa</p>
            <h1 className="display text-plum mt-5 text-3xl">Invitation currently unavailable</h1>
            <p className="text-ink-muted mt-5 text-sm leading-relaxed">
              {error ||
                'This invitation is currently unavailable. Please contact the wedding hosts for an updated link.'}
            </p>
            {error && (
              <button className="btn-primary mt-6" onClick={retry}>
                Try again
              </button>
            )}
          </section>
        )}
      </div>
    </main>
  )
}
export function GuestExperience() {
  const token = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => '',
  )
  return <GuestViewer key={token} token={token} />
}
