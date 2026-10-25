'use client'
import { useEffect, useRef, useState } from 'react'
import type { GuestRsvp, ResponseInput } from '@/lib/rsvp-validation'
import { ResponseForm, ResponseSummary } from './response-form'
export function GuestRsvpPanel({
  token,
  contactName,
  contactPhone,
  onUnavailable,
}: {
  token: string
  contactName: string
  contactPhone: string
  onUnavailable: () => void
}) {
  const [data, setData] = useState<GuestRsvp | null>(null),
    [screen, setScreen] = useState<'summary' | 'edit' | 'success'>('summary'),
    [error, setError] = useState(''),
    [conflict, setConflict] = useState(false),
    [busy, setBusy] = useState(false),
    [attempt, setAttempt] = useState(0)
  const request = useRef({ body: '', key: '' })
  useEffect(() => {
    const controller = new AbortController()
    void fetch('/api/invitations/rsvp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ action: 'load' }),
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (r) => {
        const result = await r.json()
        if (controller.signal.aborted) return
        if (r.status === 404) {
          onUnavailable()
          return
        }
        if (!r.ok) {
          setError(result.error || 'Unable to load responses.')
          return
        }
        setData(result)
        setError('')
        setConflict(false)
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError('Unable to load responses. Please try again.')
      })
    return () => controller.abort()
  }, [token, attempt, onUnavailable])
  function reload() {
    setData(null)
    setScreen('summary')
    setError('')
    setConflict(false)
    request.current = { body: '', key: '' }
    setAttempt((a) => a + 1)
  }
  async function save(responses: ResponseInput[]) {
    const body = JSON.stringify({ action: 'respond', responses })
    if (request.current.body !== body) request.current = { body, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/invitations/rsvp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
            'Idempotency-Key': request.current.key,
          },
          body,
        }),
        result = await r.json()
      if (r.status === 404) {
        onUnavailable()
        return
      }
      if (!r.ok) {
        setError(result.error || 'Unable to save your response.')
        setConflict(r.status === 409)
        return
      }
      // Keep the confirmed response visible even when a subsequent refresh fails.
      setData((d) =>
        d
          ? {
              ...d,
              responses: d.responses.map((old) => {
                const v = responses.find((x) => x.eventId === old.eventId)
                return v ? { ...old, ...v, version: old.version + 1 } : old
              }),
            }
          : d,
      )
      setScreen('success')
      request.current = { body: '', key: '' }
      setAttempt((a) => a + 1)
    } catch {
      setError('Unable to save your response. Your counts are kept here; please retry.')
    } finally {
      setBusy(false)
    }
  }
  if (!data)
    return (
      <section className="card mt-6 p-6" aria-busy={!error}>
        <h2 className="display text-plum text-2xl">Family RSVP</h2>
        {error ? (
          <>
            <p role="alert" className="mt-3 text-sm">
              {error}
            </p>
            <button className="btn-secondary mt-4" onClick={reload}>
              Retry loading responses
            </button>
          </>
        ) : (
          <p role="status" className="text-ink-muted mt-3 text-sm">
            Loading your responses…
          </p>
        )}
      </section>
    )
  const answered = data.responses.some((r) => r.response !== 'AWAITING')
  return (
    <section id="family-rsvp" className="card mt-6 scroll-mt-6 p-5 sm:p-8">
      <p className="text-teal text-xs font-semibold tracking-widest uppercase">
        Your whole household
      </p>
      <h2 className="display text-plum mt-3 text-3xl">
        {screen === 'success'
          ? 'Response recorded'
          : screen === 'edit'
            ? 'Family RSVP'
            : 'Celebrate with us'}
      </h2>
      {data.settings.deadline && (
        <p className="text-ink-muted mt-3 text-sm">
          Please respond by {data.settings.deadline} · {data.settings.timeZone}. This is a reminder;
          responses stay open until the hosts close RSVP.
        </p>
      )}
      {data.settings.closed ? (
        <>
          <div className="bg-surface-low mt-5 rounded-lg p-4">
            <h3 className="font-semibold">RSVP responses are currently closed</h3>
            <p className="text-ink-muted mt-2 text-sm">
              Please contact the hosts if your plans change.
            </p>
            {contactPhone && (
              <a
                className="mt-3 inline-flex min-h-11 items-center text-sm underline"
                href={`tel:${contactPhone}`}
              >
                Contact {contactName || 'the hosts'}
              </a>
            )}
          </div>
          <ResponseSummary responses={data.responses} />
          <button className="btn-secondary mt-4" onClick={reload}>
            Refresh responses
          </button>
        </>
      ) : screen === 'edit' ? (
        <div className="mt-6">
          <ResponseForm
            key={attempt}
            responses={data.responses}
            busy={busy}
            error={error}
            conflict={conflict}
            onReload={reload}
            onCancel={() => setScreen('summary')}
            onSave={save}
          />
        </div>
      ) : (
        <>
          {screen === 'success' && (
            <p role="status" className="text-teal mt-4 text-sm">
              Thank you. Your family’s response has been saved. You can update it until the hosts
              close RSVP.
            </p>
          )}
          <ResponseSummary responses={data.responses} />
          {error && (
            <p role="alert" className="mt-4 text-sm text-red-800">
              {error}
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              className="btn-primary"
              onClick={() => {
                setScreen('edit')
                setError('')
                setConflict(false)
              }}
            >
              {answered ? 'Edit response' : 'Respond to invitation'}
            </button>
            {screen === 'success' && (
              <button
                className="btn-secondary"
                onClick={() => {
                  setScreen('summary')
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
              >
                Back to invitation
              </button>
            )}
            <button className="btn-secondary" onClick={reload}>
              Refresh responses
            </button>
          </div>
        </>
      )}
    </section>
  )
}
