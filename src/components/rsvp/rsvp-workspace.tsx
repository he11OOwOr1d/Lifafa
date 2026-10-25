'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import { FamilyDialog } from '@/components/families/family-dialog'
import { ResponseForm } from './response-form'
import { RsvpSettingsPanel } from './settings-panel'
import {
  rsvpTimeLabel,
  rsvpTotals,
  type ManagerRsvp,
  type ResponseInput,
} from '@/lib/rsvp-validation'
export function RsvpWorkspace({
  initialData,
  initialFamilyId,
}: {
  initialData: ManagerRsvp
  initialFamilyId: string
}) {
  const [data, setData] = useState(initialData),
    [eventId, setEventId] = useState(
      initialData.events.find((e) => e.state === 'PUBLISHED')?.id ||
        initialData.events[0]?.id ||
        '',
    ),
    [query, setQuery] = useState(''),
    [status, setStatus] = useState('ALL'),
    [needsReview, setNeedsReview] = useState(false),
    [limit, setLimit] = useState(30),
    [panel, setPanel] = useState<string | null>(initialFamilyId || null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [conflict, setConflict] = useState(false),
    [formVersion, setFormVersion] = useState(0)
  const request = useRef({ body: '', key: '' })
  const active = data.families.filter((f) => f.state === 'ACTIVE'),
    event = data.events.find((e) => e.id === eventId),
    responses = active.flatMap((f) => f.responses.filter((r) => r.eventId === eventId)),
    totals = rsvpTotals(responses),
    selected = data.families.find((f) => f.id === panel)
  const filtered = active.filter((f) => {
    const row = f.responses.find((r) => r.eventId === eventId)
    return (
      !!row &&
      (!query || `${f.name} ${f.contact} ${f.phone}`.toLowerCase().includes(query.toLowerCase())) &&
      (status === 'ALL' || row.response === status) &&
      (!needsReview || row.needsReview)
    )
  })
  function open(id: string) {
    setPanel(id)
    setError('')
    setConflict(false)
    request.current = { body: '', key: '' }
    setFormVersion((v) => v + 1)
  }
  async function reload(close = false) {
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/v1/app/rsvp', { cache: 'no-store' }),
        result = await r.json()
      if (!r.ok) throw new Error(result.error || 'Unable to refresh RSVP.')
      setData(result)
      setConflict(false)
      setFormVersion((v) => v + 1)
      request.current = { body: '', key: '' }
      if (close) setPanel(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function save(body: Record<string, unknown>) {
    const text = JSON.stringify(body)
    if (request.current.body !== text) request.current = { body: text, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const r = await fetch('/api/v1/app/rsvp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Idempotency-Key': request.current.key },
          body: text,
        }),
        result = await r.json()
      if (!r.ok) {
        setError(result.error || 'Unable to save response.')
        setConflict(r.status === 409)
        return
      }
      setNotice(
        body['action'] === 'review' ? 'Large response marked reviewed.' : 'Family response saved.',
      )
      await reload(true)
    } catch {
      setError('Unable to save. Your changes are kept here; please retry.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-teal text-xs font-semibold tracking-widest uppercase">
            Registry & headcounts
          </p>
          <h1 className="display text-plum mt-3 text-4xl sm:text-5xl">Families & RSVP</h1>
          <p className="text-ink-muted mt-3 max-w-2xl text-sm">
            Every household, every celebration. Track attendance separately for each event.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn-secondary" onClick={() => open('settings')}>
            RSVP settings
          </button>
          {!data.readOnly && (
            <Link className="btn-primary" href="/app/invitation">
              Share invitations
            </Link>
          )}
        </div>
      </header>
      {data.readOnly && (
        <p className="bg-surface-low mb-5 rounded-lg p-4 text-sm">
          This wedding is archived. Responses remain viewable; editing is disabled.
        </p>
      )}
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-5 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      {error && !panel && (
        <div role="alert" className="mb-5 text-sm text-red-800">
          <p>{error}</p>
          <button className="btn-secondary mt-3" onClick={() => void reload()}>
            Refresh responses
          </button>
        </div>
      )}
      <div className="bg-surface-low border-border flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4">
        <label className="min-w-0 flex-1 text-xs font-semibold tracking-wide uppercase">
          Viewing event totals
          <select
            className="event-input mt-2 max-w-lg normal-case"
            value={eventId}
            onChange={(e) => {
              setEventId(e.target.value)
              setLimit(30)
            }}
          >
            <option value="" disabled>
              Select an event
            </option>
            {data.events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
                {e.state !== 'PUBLISHED' ? ` · ${e.state.toLowerCase()}` : ''}
              </option>
            ))}
          </select>
        </label>
        <p className="text-ink-muted max-w-sm text-xs">
          Counts reflect {event?.name || 'the selected event'} only. A family attending multiple
          events is counted separately for each.
        </p>
      </div>
      <dl className="my-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ['Active families', active.length],
          ['Awaiting response', totals.awaiting],
          ['Confirmed adults', totals.adults],
          ['Confirmed children', totals.children],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <dt className="text-ink-muted text-xs">{label}</dt>
            <dd className="display text-plum mt-3 text-3xl">{value}</dd>
            <p className="text-ink-subtle mt-2 text-xs">
              {label === 'Active families'
                ? 'All active households'
                : event?.name || 'No event selected'}
            </p>
          </div>
        ))}
      </dl>
      <div className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <label className="min-w-48 flex-1 text-xs font-semibold">
          Search families
          <input
            className="event-input mt-2"
            placeholder="Family, contact, or phone"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(30)
            }}
          />
        </label>
        <label className="text-xs font-semibold">
          Response status
          <select
            className="event-input mt-2"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              setLimit(30)
            }}
          >
            <option value="ALL">All statuses</option>
            <option value="AWAITING">Awaiting response</option>
            <option value="ATTENDING">Attending</option>
            <option value="DECLINED">Declined</option>
          </select>
        </label>
        <button
          className="btn-secondary"
          aria-pressed={needsReview}
          onClick={() => {
            setNeedsReview((v) => !v)
            setLimit(30)
          }}
        >
          {needsReview ? '✓ ' : ''}Needs review ({responses.filter((r) => r.needsReview).length})
        </button>
        <button
          className="btn-secondary"
          onClick={() => {
            setQuery('')
            setStatus('ALL')
            setNeedsReview(false)
            setLimit(30)
          }}
        >
          Clear filters
        </button>
        <button className="btn-secondary" disabled={busy} onClick={() => void reload()}>
          Refresh
        </button>
      </div>
      {!active.length ? (
        <div className="card p-8">
          <h2 className="display text-plum text-2xl">Your families belong here</h2>
          <p className="text-ink-muted mt-3 text-sm">
            Add families and assign events in the Family registry to start collecting responses.
          </p>
        </div>
      ) : !data.events.length ? (
        <div className="card p-8">
          <h2 className="display text-plum text-2xl">Plan your celebrations first</h2>
          <Link className="btn-secondary mt-4" href="/app/events">
            Manage events
          </Link>
        </div>
      ) : !filtered.length ? (
        <div className="card p-8">
          <h2 className="display text-plum text-2xl">No matching families</h2>
          <p className="text-ink-muted mt-3 text-sm">
            Clear your filters or assign families to this event in the Family registry.
          </p>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <div className="bg-surface-low text-ink-muted hidden grid-cols-[1.3fr_1.5fr_1fr_1fr] gap-4 p-4 text-xs font-semibold lg:grid">
            <span>Household & contact</span>
            <span>Ceremony responses</span>
            <span>{event?.name} count</span>
            <span>Actions</span>
          </div>
          <div className="divide-border divide-y">
            {filtered.slice(0, limit).map((f) => {
              const row = f.responses.find((r) => r.eventId === eventId)!
              return (
                <article
                  key={f.id}
                  className="grid gap-4 p-5 text-sm lg:grid-cols-[1.3fr_1.5fr_1fr_1fr]"
                >
                  <div>
                    <h2 className="font-semibold">{f.name}</h2>
                    <p className="text-ink-muted mt-1 text-xs">
                      {f.contact} · {f.phone}
                    </p>
                  </div>
                  <ul className="space-y-2 text-xs">
                    {f.responses.map((r) => (
                      <li key={r.eventId}>
                        <span className="font-semibold">{r.eventName}: </span>
                        <span
                          className={r.response === 'ATTENDING' ? 'text-teal' : 'text-ink-muted'}
                        >
                          {r.response === 'AWAITING'
                            ? 'Awaiting response'
                            : r.response === 'DECLINED'
                              ? 'Declined'
                              : `${r.adults} adults, ${r.children} children`}
                        </span>
                        {r.eventState !== 'PUBLISHED' && (
                          <span className="text-ink-subtle"> · {r.eventState.toLowerCase()}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <div>
                    <p className="font-semibold">
                      {row.response === 'ATTENDING'
                        ? `${row.adults + row.children} guests`
                        : row.response === 'DECLINED'
                          ? '0 guests'
                          : 'Awaiting response'}
                    </p>
                    <p className="text-ink-muted mt-2 text-xs">{row.source || 'No response yet'}</p>
                    {row.updatedAt && (
                      <p className="text-ink-muted mt-2 text-xs">
                        {rsvpTimeLabel(row.updatedAt, data.settings.timeZone)} · {row.updatedBy}
                      </p>
                    )}
                    {row.needsReview && (
                      <p className="mt-2 text-xs font-semibold text-amber-800">
                        Large response · Needs review
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-start gap-2">
                    <button className="btn-secondary" onClick={() => open(f.id)}>
                      {data.readOnly
                        ? 'View response'
                        : row.response === 'AWAITING'
                          ? 'Record response'
                          : 'View / edit'}
                    </button>
                    {row.needsReview && !data.readOnly && event?.state !== 'CANCELLED' && (
                      <button
                        className="btn-secondary"
                        disabled={busy}
                        onClick={() =>
                          void save({
                            action: 'review',
                            familyId: f.id,
                            eventId: row.eventId,
                            version: row.version,
                          })
                        }
                      >
                        Mark reviewed
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
          <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t p-4 text-xs">
            <p>
              Showing {Math.min(limit, filtered.length)} of {filtered.length} families
            </p>
            {limit < filtered.length && (
              <button className="btn-secondary" onClick={() => setLimit((v) => v + 30)}>
                Load more families
              </button>
            )}
          </div>
        </div>
      )}
      <p className="text-ink-muted mt-5 text-xs">
        Invitation sent status is recorded separately. No reminders or messages are sent
        automatically.
      </p>
      {panel === 'settings' && (
        <FamilyDialog title="RSVP settings" busy={busy} onClose={() => setPanel(null)} drawer>
          <RsvpSettingsPanel
            key={`${data.settings.version}:${formVersion}`}
            data={data}
            onSaved={() => {
              setNotice('RSVP settings saved.')
              void reload(true)
            }}
            onReload={() => void reload()}
          />
        </FamilyDialog>
      )}
      {selected && (
        <FamilyDialog title={selected.name} busy={busy} onClose={() => setPanel(null)} drawer>
          <div className="space-y-5 p-5 sm:p-7">
            <p className="text-ink-muted text-sm">
              {selected.contact} · {selected.phone}
            </p>
            {data.readOnly || selected.state !== 'ACTIVE' ? (
              <>
                <p className="text-sm">
                  This wedding or family is archived — responses are read-only.
                </p>
                {selected.responses.map((r) => (
                  <p key={r.eventId} className="text-sm">
                    {r.eventName}: {r.response} · {r.adults} adults, {r.children} children
                  </p>
                ))}
              </>
            ) : selected.responses.length ? (
              <ResponseForm
                key={formVersion}
                responses={selected.responses}
                manager
                timeZone={data.settings.timeZone}
                busy={busy}
                error={error}
                conflict={conflict}
                onReload={() => void reload()}
                onCancel={() => setPanel(null)}
                onSave={(values: ResponseInput[], source: string) =>
                  save({ action: 'respond', familyId: selected.id, responses: values, source })
                }
              />
            ) : (
              <p className="text-sm">
                No events assigned. Add events in the Family registry first.
              </p>
            )}
            {selected.notes && (
              <aside className="border-border bg-surface-low rounded-lg border p-4">
                <h3 className="text-xs font-semibold">Internal — not visible to guests</h3>
                <p className="mt-2 text-sm whitespace-pre-wrap">{selected.notes}</p>
              </aside>
            )}
          </div>
        </FamilyDialog>
      )}
    </div>
  )
}
