'use client'
import { useId, useState } from 'react'
import {
  rsvpTimeLabel,
  validateResponses,
  type ResponseInput,
  type RsvpResponse,
} from '@/lib/rsvp-validation'
export function ResponseSummary({ responses }: { responses: RsvpResponse[] }) {
  return (
    <div className="divide-border divide-y">
      {responses.map((r) => (
        <div key={r.eventId} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
          <span className="font-semibold">{r.eventName}</span>
          <span className={r.response === 'ATTENDING' ? 'text-teal' : 'text-ink-muted'}>
            {r.response === 'AWAITING'
              ? 'Awaiting response'
              : r.response === 'DECLINED'
                ? 'Unable to attend · 0 guests'
                : `${r.adults} adults · ${r.children} children`}
          </span>
        </div>
      ))}
    </div>
  )
}
function Count({
  label,
  value,
  onChange,
  disabled,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  disabled: boolean
}) {
  const id = useId()
  return (
    <div className="min-w-0 text-xs font-semibold">
      <label htmlFor={id}>{label.split(' for ')[0]}</label>
      <span className="border-border mt-2 flex rounded-lg border bg-white">
        <button
          type="button"
          className="min-h-11 w-10 shrink-0"
          disabled={disabled || value <= 0}
          aria-label={`Decrease ${label}`}
          onClick={() => onChange(Math.max(0, value - 1))}
        >
          −
        </button>
        <input
          className="min-w-0 flex-1 bg-transparent text-center text-base"
          id={id}
          aria-label={label}
          type="number"
          inputMode="numeric"
          min="0"
          step="1"
          value={Number.isNaN(value) ? '' : value}
          disabled={disabled}
          onChange={(e) => onChange(e.target.value === '' ? NaN : Number(e.target.value))}
        />
        <button
          type="button"
          className="min-h-11 w-10 shrink-0"
          disabled={disabled}
          aria-label={`Increase ${label}`}
          onClick={() => onChange((Number.isFinite(value) ? value : 0) + 1)}
        >
          +
        </button>
      </span>
    </div>
  )
}
export function ResponseForm({
  responses,
  manager = false,
  timeZone = 'Asia/Kolkata',
  busy,
  error,
  conflict,
  onReload,
  onSave,
  onCancel,
}: {
  responses: RsvpResponse[]
  manager?: boolean
  timeZone?: string
  busy: boolean
  error: string
  conflict: boolean
  onReload: () => void
  onSave: (responses: ResponseInput[], source: string) => Promise<void>
  onCancel: () => void
}) {
  const [draft, setDraft] = useState(() => responses.map((r) => ({ ...r }))),
    [step, setStep] = useState<'edit' | 'review'>('edit'),
    [validation, setValidation] = useState(''),
    [source, setSource] = useState('MANUAL'),
    [confirmed, setConfirmed] = useState(false)
  const changed = draft.filter(
    (r, i) =>
      r.response !== 'AWAITING' &&
      ['response', 'adults', 'children', 'message'].some(
        (k) => r[k as keyof RsvpResponse] !== responses[i]![k as keyof RsvpResponse],
      ),
  )
  const large = changed.filter((r) => r.adults + r.children >= 15),
    declined = changed.filter(
      (r) =>
        r.response === 'DECLINED' &&
        responses.find((o) => o.eventId === r.eventId)?.response === 'ATTENDING',
    )
  function patch(id: string, part: Partial<RsvpResponse>) {
    setDraft((d) => d.map((r) => (r.eventId === id ? { ...r, ...part } : r)))
    setValidation('')
    setConfirmed(false)
  }
  function payload(): ResponseInput[] {
    return changed.map((r) => ({
      eventId: r.eventId,
      version: r.version,
      response: r.response as 'ATTENDING' | 'DECLINED',
      adults: r.adults,
      children: r.children,
      message: r.message,
      confirmLarge: true,
      confirmDecline: true,
    }))
  }
  function review() {
    try {
      validateResponses({ responses: payload() })
      setValidation('')
      setConfirmed(false)
      setStep('review')
    } catch (e) {
      setValidation((e as Error).message)
    }
  }
  return (
    <div className="space-y-5">
      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
        >
          <p>{error}</p>
          {conflict && (
            <button type="button" className="btn-secondary mt-3" disabled={busy} onClick={onReload}>
              Load latest counts
            </button>
          )}
        </div>
      )}
      {validation && (
        <p role="alert" className="text-sm text-red-800">
          {validation}
        </p>
      )}
      {step === 'edit' ? (
        <>
          {manager && (
            <label className="block text-sm font-semibold">
              Record update source
              <select
                className="event-input mt-2"
                value={source}
                onChange={(e) => setSource(e.target.value)}
              >
                <option value="MANUAL">Manual</option>
                <option value="PHONE">Phone</option>
                <option value="WHATSAPP">WhatsApp</option>
              </select>
            </label>
          )}
          {draft.map((r, i) => (
            <fieldset
              key={r.eventId}
              disabled={busy || conflict || r.eventState === 'CANCELLED'}
              className={`border-border rounded-xl border p-4 ${r.response === 'ATTENDING' ? 'bg-surface-low' : 'bg-white'}`}
            >
              <legend className="px-2 text-sm font-semibold">
                {i + 1}. {r.eventName}
                {r.eventState !== 'PUBLISHED' ? ` · ${r.eventState.toLowerCase()}` : ''}
              </legend>
              <p className="text-ink-muted mb-4 text-xs">
                {r.date} · {r.startTime} {r.venue && `· ${r.venue}`}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(['ATTENDING', 'DECLINED'] as const).map((value) => (
                  <button
                    type="button"
                    key={value}
                    aria-pressed={r.response === value}
                    className={`min-h-11 rounded-lg border px-2 text-sm ${r.response === value ? 'border-plum text-plum bg-plum/5 font-semibold' : 'border-border'}`}
                    onClick={() =>
                      patch(r.eventId, {
                        response: value,
                        ...(value === 'DECLINED' ? { adults: 0, children: 0 } : {}),
                      })
                    }
                  >
                    {value === 'ATTENDING' ? 'Attending' : 'Unable to attend'}
                  </button>
                ))}
              </div>
              {r.response === 'ATTENDING' ? (
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Count
                    label={`Adults for ${r.eventName}`}
                    value={r.adults}
                    disabled={busy || conflict}
                    onChange={(adults) => patch(r.eventId, { adults })}
                  />
                  <Count
                    label={`Children for ${r.eventName}`}
                    value={r.children}
                    disabled={busy || conflict}
                    onChange={(children) => patch(r.eventId, { children })}
                  />
                </div>
              ) : (
                <p className="text-ink-muted mt-3 text-xs">
                  {r.response === 'DECLINED'
                    ? 'Counts for this event will be zero.'
                    : 'Choose a response for this event.'}
                </p>
              )}
              <label className="mt-4 block text-xs font-semibold">
                Message for {r.eventName} (optional)
                <textarea
                  className="event-input mt-2 min-h-20"
                  maxLength={1000}
                  value={r.message}
                  onChange={(e) => patch(r.eventId, { message: e.target.value })}
                />
              </label>
              {manager && r.updatedAt && (
                <p className="text-ink-muted mt-2 text-xs">
                  Last saved {rsvpTimeLabel(r.updatedAt, timeZone)} · {r.source} · {r.updatedBy}
                </p>
              )}
            </fieldset>
          ))}
          <div className="flex flex-wrap justify-end gap-3">
            <button className="btn-secondary" disabled={busy} onClick={onCancel}>
              Cancel
            </button>
            <button
              className="btn-primary"
              disabled={busy || conflict || !changed.length}
              onClick={review}
            >
              Review response
            </button>
          </div>
        </>
      ) : (
        <>
          <div>
            <h3 className="display text-plum text-2xl">Review your response</h3>
            <p className="text-ink-muted mt-2 text-sm">
              These counts are for the whole family, separately for each event.
            </p>
          </div>
          <ResponseSummary responses={changed} />
          {changed
            .filter((r) => r.message)
            .map((r) => (
              <p key={r.eventId} className="text-ink-muted text-sm break-words">
                <strong>{r.eventName} message: </strong>
                {r.message}
              </p>
            ))}
          {(large.length > 0 || declined.length > 0) && (
            <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              {large.map((r) => (
                <p key={r.eventId}>
                  You’ve entered{' '}
                  <strong>
                    {r.adults} adults and {r.children} children — {r.adults + r.children} guests
                  </strong>{' '}
                  for {r.eventName}. Is that correct?
                </p>
              ))}
              {declined.map((r) => (
                <p key={r.eventId}>
                  Declining {r.eventName} sets its adult and child counts to zero.
                </p>
              ))}
              <label className="flex items-start gap-3">
                <input
                  className="mt-1 h-4 w-4"
                  type="checkbox"
                  checked={confirmed}
                  onChange={(e) => setConfirmed(e.target.checked)}
                />
                Yes, I confirm these changes.
              </label>
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <button className="btn-secondary" disabled={busy} onClick={() => setStep('edit')}>
              Edit counts
            </button>
            <button
              className="btn-primary"
              disabled={
                busy || conflict || ((large.length > 0 || declined.length > 0) && !confirmed)
              }
              onClick={() => void onSave(payload(), source)}
            >
              {busy ? 'Saving…' : 'Confirm response'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
