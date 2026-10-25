'use client'
import { useRef, useState } from 'react'
import type { ManagerRsvp } from '@/lib/rsvp-validation'
export function RsvpSettingsPanel({
  data,
  onSaved,
  onReload,
}: {
  data: ManagerRsvp
  onSaved: () => void
  onReload: () => void
}) {
  const [deadline, setDeadline] = useState(data.settings.deadline),
    [closed, setClosed] = useState(data.settings.closed),
    [confirm, setConfirm] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [conflict, setConflict] = useState(false),
    request = useRef({ body: '', key: '' })
  async function save() {
    const body = JSON.stringify({ action: 'settings', deadline, closed })
    if (request.current.body !== body) request.current = { body, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/v1/app/rsvp', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Idempotency-Key': request.current.key,
            'If-Match': `"${data.settings.version}"`,
          },
          body,
        }),
        result = await r.json()
      if (!r.ok) {
        setError(result.error || 'Unable to save settings.')
        setConflict(r.status === 409)
        return
      }
      onSaved()
    } catch {
      setError('Unable to save settings. Please retry.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="space-y-5 p-5 sm:p-7">
      <p className="text-ink-muted text-sm">
        The deadline is a reminder. Responses remain open until an Admin closes RSVP.
      </p>
      <label className="block text-sm font-semibold">
        Informational RSVP deadline
        <input
          className="event-input mt-2"
          type="date"
          value={deadline}
          disabled={busy || data.readOnly || conflict}
          onChange={(e) => setDeadline(e.target.value)}
        />
      </label>
      <p className="bg-surface-low rounded-lg p-3 text-sm">
        Wedding time zone: {data.settings.timeZone}
      </p>
      <div className="border-border border-t pt-4">
        <p className="font-semibold">Guest RSVP: {data.settings.closed ? 'Closed' : 'Open'}</p>
        <p className="text-ink-muted mt-2 text-sm">
          Closing RSVP stops guest edits. Admins and Organisers can still record corrections.
        </p>
        {data.role === 'ADMIN' && !data.readOnly ? (
          <button
            className="btn-secondary mt-4"
            disabled={busy || conflict}
            onClick={() => {
              setClosed(!data.settings.closed)
              setConfirm(true)
            }}
          >
            {data.settings.closed ? 'Reopen guest RSVP' : 'Close guest RSVP'}
          </button>
        ) : (
          <p className="text-ink-muted mt-3 text-sm">Only Admins can close or reopen guest RSVP.</p>
        )}
      </div>
      {confirm && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
          <p className="font-semibold">
            {closed ? 'Close guest submissions?' : 'Reopen guest submissions?'}
          </p>
          <p className="mt-2">
            {closed
              ? 'Guests will still be able to view their invitation and saved responses.'
              : 'Families with active private links will be able to submit and edit responses.'}
          </p>
          <button
            className="btn-secondary mt-3"
            disabled={busy}
            onClick={() => {
              setClosed(data.settings.closed)
              setConfirm(false)
            }}
          >
            Cancel status change
          </button>
        </div>
      )}
      {error && (
        <div role="alert" className="text-sm text-red-800">
          <p>{error}</p>
          {conflict && (
            <button className="btn-secondary mt-3" onClick={onReload}>
              Reload settings
            </button>
          )}
        </div>
      )}
      {data.readOnly ? (
        <p className="text-ink-muted text-sm">This wedding is archived and read-only.</p>
      ) : (
        <button className="btn-primary" disabled={busy || conflict} onClick={() => void save()}>
          {busy ? 'Saving…' : confirm ? 'Confirm and save settings' : 'Save deadline'}
        </button>
      )}
    </div>
  )
}
