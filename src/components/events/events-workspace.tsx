'use client'
import { useEffect, useRef, useState } from 'react'
import { BuffetPanel } from '@/components/buffet/buffet-panel'
import { MenuSections } from '@/components/buffet/menu-display'
import { useRouter } from 'next/navigation'
import {
  eventDateLabel,
  type EventInput,
  type EventState,
  type WeddingEvent,
} from '@/lib/event-validation'

const blank: EventInput = {
  name: '',
  description: '',
  dressCode: '',
  date: '',
  startTime: '',
  startTimeTbc: true,
  endDate: '',
  endTime: '',
  venue: { name: '', address: '', landmark: '', mapUrl: '' },
}
const labels: Record<EventState, string> = {
  DRAFT: 'Draft · Team only',
  PUBLISHED: 'Published',
  CANCELLED: 'Cancelled',
}
function Badge({ state }: { state: EventState }) {
  return (
    <span
      className={`rounded-full px-3 py-1 text-xs font-semibold ${state === 'PUBLISHED' ? 'bg-teal-soft text-teal' : state === 'CANCELLED' ? 'bg-red-50 text-red-800' : 'bg-surface-low text-ink-muted'}`}
    >
      {labels[state]}
    </span>
  )
}
function Modal({
  title,
  children,
  onClose,
  wide = false,
}: {
  title: string
  children: React.ReactNode
  onClose: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const node = ref.current
    node?.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      node?.close()
      document.body.style.overflow = old
    }
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      aria-labelledby="event-panel-title"
      className={`event-dialog ${wide ? 'event-drawer' : ''}`}
    >
      <div className="border-border flex items-center justify-between gap-4 border-b p-5 sm:p-7">
        <div>
          <p className="text-teal mb-2 text-xs font-semibold tracking-widest uppercase">
            Workspace ceremony
          </p>
          <h2 id="event-panel-title" className="display text-plum text-3xl">
            {title}
          </h2>
        </div>
        <button
          autoFocus
          className="btn-secondary shrink-0"
          type="button"
          aria-label="Close event panel"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {children}
    </dialog>
  )
}
function Details({
  event,
  timeZone,
  onMenu,
}: {
  event: WeddingEvent
  timeZone: string
  onMenu: () => void
}) {
  return (
    <div className="space-y-6 p-5 sm:p-7">
      <Badge state={event.state} />
      <dl className="grid gap-6 sm:grid-cols-2">
        {[
          [
            'Date & schedule',
            `${eventDateLabel(event.date)} · ${event.startTimeTbc ? 'Time to be confirmed' : event.startTime || 'Time to be decided'}${event.endDate ? ` → ${eventDateLabel(event.endDate)} ${event.endTime}` : ''} (${timeZone})`,
          ],
          ['Dress code', event.dressCode || 'No dress code specified'],
          ['Venue', event.venue.name || 'Venue to be decided'],
          ['Address', event.venue.address || 'Address to be decided'],
          ['Landmark', event.venue.landmark || 'No landmark specified'],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className="text-ink-subtle text-xs uppercase">{label}</dt>
            <dd className="mt-2 text-sm break-words whitespace-pre-wrap">{value}</dd>
          </div>
        ))}
      </dl>
      {event.venue.mapUrl && (
        <a
          className="text-teal underline"
          href={event.venue.mapUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open map ↗
        </a>
      )}
      <section className="border-border space-y-4 rounded-xl border p-4">
        <h3 className="display text-plum text-2xl">Buffet menu</h3>
        {event.buffet ? (
          <MenuSections menu={event.buffet} />
        ) : (
          <p className="text-ink-muted text-sm">
            Give your guests a glimpse of what’s being served. Adding a menu is optional.
          </p>
        )}
        <button className="btn-secondary" onClick={onMenu}>
          {event.buffet ? 'View buffet menu' : 'Open buffet menu'}
        </button>
      </section>
      <div>
        <h3 className="display text-plum text-xl">Ceremony notes</h3>
        <p className="text-ink-muted mt-3 text-sm break-words whitespace-pre-wrap">
          {event.description || 'No notes added yet.'}
        </p>
      </div>
    </div>
  )
}
export function EventsWorkspace({
  events,
  timeZone,
  readOnly = false,
}: {
  readOnly?: boolean
  events: WeddingEvent[]
  timeZone: string
}) {
  const router = useRouter()
  const [menuEventId, setMenuEventId] = useState<string | null>(null)
  function openMenu(event: WeddingEvent) {
    setPanel(null)
    setMenuEventId(event.id)
  }
  const [filter, setFilter] = useState<'ALL' | EventState>('ALL')
  const [panel, setPanel] = useState<'create' | 'edit' | 'details' | 'cancel' | null>(null)
  const [selected, setSelected] = useState<WeddingEvent | null>(null)
  const [input, setInput] = useState<EventInput>(blank)
  const [createId, setCreateId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [field, setField] = useState('')
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (error)
      document
        .getElementById('event-error')
        ?.scrollIntoView?.({ block: 'center', behavior: 'smooth' })
  }, [error])
  function open(kind: 'create' | 'edit' | 'details' | 'cancel', event?: WeddingEvent) {
    setError('')
    setField('')
    setSelected(event ?? null)
    setInput(event ?? blank)
    setPanel(kind)
    if (kind === 'create') {
      const bytes = crypto.getRandomValues(new Uint8Array(12))
      setCreateId(Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''))
    }
  }
  function close() {
    if (!busy) {
      setPanel(null)
      setError('')
      setField('')
    }
  }
  async function save(state: EventState, data: EventInput = input) {
    if (busy) return
    setBusy(true)
    setError('')
    setField('')
    try {
      const response = await fetch(`/api/v1/app/events${selected ? `/${selected.id}` : ''}`, {
        method: selected ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, id: createId, version: selected?.version, state }),
      })
      const result = await response.json()
      if (!response.ok) {
        setError(result.error || 'Unable to save this event.')
        if (response.status === 409) router.refresh()
        setField(result.field || '')
        return
      }
      setPanel(null)
      setNotice(
        state === 'CANCELLED'
          ? 'Event cancelled. It remains in your workspace.'
          : state === 'PUBLISHED'
            ? 'Event published. No invitations or emails were sent.'
            : 'Draft saved. Only your planning team can see it.',
      )
      router.refresh()
    } catch {
      setError('Unable to connect. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  function textField(
    key: 'name' | 'description' | 'dressCode' | 'date' | 'startTime' | 'endDate' | 'endTime',
    label: string,
    type = 'text',
    max = 200,
  ) {
    return (
      <label className="event-label">
        {label}
        <input
          className="event-input"
          name={key}
          type={type}
          maxLength={max}
          value={input[key]}
          aria-invalid={field === key}
          aria-describedby={field === key ? 'event-error' : undefined}
          required={key === 'name'}
          disabled={busy || (key === 'startTime' && input.startTimeTbc)}
          onChange={(e) => setInput({ ...input, [key]: e.target.value })}
        />
      </label>
    )
  }
  const visible = events.filter((e) => filter === 'ALL' || e.state === filter)
  return (
    <div>
      <div className="mb-7 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
            Itinerary & rituals
          </p>
          <h1 className="display text-plum text-4xl sm:text-5xl">Wedding events</h1>
          <p className="text-ink-muted mt-3 max-w-2xl text-sm leading-relaxed">
            Plan every celebration, from the first ceremony to the final farewell.
          </p>
        </div>
        {!readOnly && (
          <button className="btn-primary" onClick={() => open('create')}>
            ＋ Add event
          </button>
        )}
      </div>
      <p className="text-ink-subtle mb-5 text-xs">
        Time zone: {timeZone} · Events appear in the order they were added.
      </p>
      {readOnly && (
        <p className="bg-surface-low mb-5 rounded-lg p-4 text-sm">
          This wedding is archived. Events and buffet menus are read-only.
        </p>
      )}
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-5 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      <div
        className="bg-surface-low mb-6 flex flex-wrap gap-2 rounded-lg p-2"
        aria-label="Filter events"
      >
        {(['ALL', 'PUBLISHED', 'DRAFT', 'CANCELLED'] as const).map((f) => (
          <button
            key={f}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={`min-h-11 rounded-md px-4 text-sm ${filter === f ? 'bg-surface-white text-plum font-semibold shadow-sm' : 'text-ink-muted'}`}
          >
            {f === 'ALL'
              ? 'All celebrations'
              : f === 'DRAFT'
                ? 'Drafts'
                : f === 'PUBLISHED'
                  ? 'Published'
                  : 'Cancelled'}{' '}
            <span className="ml-2 text-xs">
              {events.filter((e) => f === 'ALL' || e.state === f).length}
            </span>
          </button>
        ))}
      </div>
      {!events.length ? (
        <section className="card px-5 py-16 text-center">
          <span
            aria-hidden="true"
            className="bg-plum-soft text-plum mx-auto mb-6 flex size-16 items-center justify-center rounded-xl text-3xl"
          >
            ✧
          </span>
          <p className="text-teal text-xs tracking-widest uppercase">Itinerary blueprint</p>
          <h2 className="display text-plum mt-4 text-3xl">Every celebration starts with a plan</h2>
          <p className="text-ink-muted mx-auto mt-4 max-w-lg text-sm leading-relaxed">
            Add your Haldi, Mehendi, wedding ceremony, or any celebration you’re planning.
          </p>
          {!readOnly && (
            <button className="btn-primary mt-7" onClick={() => open('create')}>
              ＋ Add your first event
            </button>
          )}
        </section>
      ) : !visible.length ? (
        <div className="card p-10 text-center">
          <p>No events in this view yet.</p>
          <button className="btn-secondary mt-4" onClick={() => setFilter('ALL')}>
            View all celebrations
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((event) => (
            <article
              key={event.id}
              className={`card flex flex-col gap-5 p-5 sm:flex-row sm:p-7 ${event.state === 'CANCELLED' ? 'bg-surface-low' : ''}`}
            >
              <div
                aria-hidden="true"
                className="bg-plum-soft text-plum flex size-16 shrink-0 flex-col items-center justify-center rounded-lg"
              >
                {event.date ? (
                  <>
                    <span className="display text-3xl">{event.date.slice(8)}</span>
                    <span className="text-[10px] uppercase">
                      {new Date(`${event.date}T12:00Z`).toLocaleDateString('en', {
                        month: 'short',
                        timeZone: 'UTC',
                      })}
                    </span>
                  </>
                ) : (
                  <span className="text-2xl">✧</span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <Badge state={event.state} />
                <h2
                  className={`display text-plum mt-3 text-2xl break-words ${event.state === 'CANCELLED' ? 'line-through' : ''}`}
                >
                  {event.name}
                </h2>
                {event.description && (
                  <p className="text-ink-muted mt-2 line-clamp-2 text-sm break-words">
                    {event.description}
                  </p>
                )}
                <dl className="bg-surface-low mt-4 grid gap-4 rounded-lg p-4 text-sm sm:grid-cols-3">
                  {[
                    [
                      'Date & time',
                      `${eventDateLabel(event.date)} · ${event.startTimeTbc ? 'Time to be confirmed' : event.startTime || 'Time to be decided'}`,
                    ],
                    ['Venue', event.venue.name || 'Venue to be decided'],
                    ['Dress code', event.dressCode || 'To be decided'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-ink-subtle text-[10px] uppercase">{label}</dt>
                      <dd className="mt-1 break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-4 flex flex-wrap gap-2">
                  <button className="btn-secondary text-sm" onClick={() => open('details', event)}>
                    View details<span className="sr-only"> for {event.name}</span>
                  </button>
                  <button className="btn-secondary text-sm" onClick={() => openMenu(event)}>
                    Buffet menu<span className="sr-only"> for {event.name}</span>
                  </button>
                  {!readOnly && event.state !== 'CANCELLED' && (
                    <>
                      <button className="btn-secondary text-sm" onClick={() => open('edit', event)}>
                        Edit<span className="sr-only"> {event.name}</span>
                      </button>
                      <button
                        className="text-ink-muted min-h-11 px-3 text-sm"
                        onClick={() => open('cancel', event)}
                      >
                        Cancel event<span className="sr-only"> {event.name}</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {menuEventId && (
        <BuffetPanel
          key={menuEventId}
          eventId={menuEventId}
          onClose={() => {
            setMenuEventId(null)
            router.refresh()
          }}
        />
      )}
      {panel && (
        <Modal
          title={
            panel === 'create'
              ? 'Add new celebration'
              : panel === 'edit'
                ? 'Edit celebration'
                : panel === 'cancel'
                  ? 'Cancel this ceremony?'
                  : selected?.name || 'Event details'
          }
          onClose={close}
          wide={panel === 'create' || panel === 'edit'}
        >
          {error && (
            <p
              id="event-error"
              role="alert"
              className="mx-5 mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {panel === 'create' || panel === 'edit' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void save(selected?.state === 'PUBLISHED' ? 'PUBLISHED' : 'DRAFT')
              }}
            >
              <div className="space-y-7 p-5 sm:p-7">
                <p className="bg-teal-soft text-teal rounded-lg p-4 text-xs leading-relaxed">
                  Draft events are visible only to your planning team. Publishing makes an event
                  available for future guest invitations. No invitations or emails are sent
                  automatically.
                </p>
                <fieldset disabled={busy} className="space-y-4">
                  <legend className="display text-plum mb-4 text-xl">Event details</legend>
                  {textField('name', 'Event name *', 'text', 120)}
                  <label className="event-label">
                    Description (optional)
                    <textarea
                      className="event-input min-h-24"
                      maxLength={2000}
                      value={input.description}
                      onChange={(e) => setInput({ ...input, description: e.target.value })}
                    />
                  </label>
                  {textField('dressCode', 'Dress code (optional)')}
                </fieldset>
                <fieldset disabled={busy} className="space-y-4">
                  <legend className="display text-plum mb-2 text-xl">Date and time</legend>
                  <p className="text-ink-subtle text-xs">
                    Wedding time zone: {timeZone}. A date is required to publish.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {textField('date', 'Event date', 'date')}
                    {textField('startTime', 'Start time', 'time')}
                  </div>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={input.startTimeTbc}
                      onChange={(e) =>
                        setInput({
                          ...input,
                          startTimeTbc: e.target.checked,
                          startTime: e.target.checked ? '' : input.startTime,
                        })
                      }
                    />
                    Time to be confirmed
                  </label>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {textField('endDate', 'End date (optional)', 'date')}
                    {textField('endTime', 'End time (optional)', 'time')}
                  </div>
                </fieldset>
                <fieldset disabled={busy} className="space-y-4">
                  <legend className="display text-plum mb-4 text-xl">Venue & directions</legend>
                  {(['name', 'address', 'landmark', 'mapUrl'] as const).map((key) => (
                    <label key={key} className="event-label">
                      {
                        {
                          name: 'Venue name',
                          address: 'Address',
                          landmark: 'Landmark (optional)',
                          mapUrl: 'Map link (optional)',
                        }[key]
                      }
                      <input
                        className="event-input"
                        type={key === 'mapUrl' ? 'url' : 'text'}
                        maxLength={key === 'mapUrl' ? 2048 : key === 'address' ? 500 : 200}
                        value={input.venue[key]}
                        aria-invalid={key === 'mapUrl' && field === key}
                        onChange={(e) =>
                          setInput({ ...input, venue: { ...input.venue, [key]: e.target.value } })
                        }
                      />
                    </label>
                  ))}
                </fieldset>
              </div>
              <div className="event-actions">
                <button disabled={busy} type="button" className="btn-secondary" onClick={close}>
                  Cancel
                </button>
                <button
                  disabled={busy}
                  type="submit"
                  className={selected?.state === 'PUBLISHED' ? 'btn-primary' : 'btn-secondary'}
                >
                  {busy
                    ? 'Saving…'
                    : selected?.state === 'PUBLISHED'
                      ? 'Save changes'
                      : 'Save draft'}
                </button>
                {selected?.state !== 'PUBLISHED' && (
                  <button
                    disabled={busy}
                    type="button"
                    className="btn-primary"
                    onClick={() => void save('PUBLISHED')}
                  >
                    {busy ? 'Saving…' : 'Publish event'}
                  </button>
                )}
              </div>
            </form>
          ) : panel === 'details' && selected ? (
            <>
              <Details event={selected} timeZone={timeZone} onMenu={() => openMenu(selected)} />
              <div className="event-actions">
                <button className="btn-secondary" onClick={close}>
                  Done
                </button>
                {!readOnly && selected.state !== 'CANCELLED' && (
                  <>
                    <button className="btn-secondary" onClick={() => open('cancel', selected)}>
                      Cancel event
                    </button>
                    <button className="btn-primary" onClick={() => open('edit', selected)}>
                      Edit event
                    </button>
                    {selected.state === 'DRAFT' && (
                      <button
                        disabled={busy}
                        className="btn-primary"
                        onClick={() => void save('PUBLISHED', selected)}
                      >
                        {busy ? 'Publishing…' : 'Publish event'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4 p-5 sm:p-7">
                <p className="text-ink-muted text-sm leading-relaxed">
                  “{selected?.name}” will remain in your workspace marked as Cancelled. It will no
                  longer be available for guest invitations.
                </p>
                <p className="text-ink-subtle text-xs">
                  No emails or notifications will be sent. Cancelled events are read-only.
                </p>
              </div>
              <div className="event-actions">
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Keep event
                </button>
                <button
                  disabled={busy}
                  className="btn-primary"
                  onClick={() => void save('CANCELLED')}
                >
                  {busy ? 'Cancelling…' : 'Confirm cancellation'}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  )
}
