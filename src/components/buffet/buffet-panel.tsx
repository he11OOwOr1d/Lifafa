'use client'
import { useEffect, useId, useRef, useState } from 'react'
import { eventDateLabel } from '@/lib/event-validation'
import {
  validateBuffet,
  moveItem,
  type BuffetData,
  type BuffetMenu,
  type BuffetSection,
  type GuestBuffet,
} from '@/lib/buffet-validation'
import { BuffetDisclosure, MenuSections } from './menu-display'
function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
}
function newSection(): BuffetSection {
  return { id: newId(), title: '', dishes: [{ id: newId(), name: '' }] }
}
function guestMenu(menu: BuffetMenu): GuestBuffet {
  return {
    sections: menu.sections.map((s) => ({ title: s.title, dishes: s.dishes.map((d) => d.name) })),
  }
}
export function BuffetPanel({ eventId, onClose }: { eventId: string; onClose: () => void }) {
  const confirmationRef = useRef<HTMLElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    errorRef = useRef<HTMLDivElement>(null),
    titleId = useId(),
    request = useRef({ body: '', key: '' })
  const [data, setData] = useState<BuffetData | null>(null),
    [draft, setDraft] = useState<BuffetMenu | null>(null),
    [mode, setMode] = useState<'view' | 'edit' | 'preview'>('view'),
    [back, setBack] = useState<'view' | 'edit'>('view'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [field, setField] = useState(''),
    [conflict, setConflict] = useState(false),
    [notice, setNotice] = useState(''),
    [prompt, setPrompt] = useState<string | null>(null)
  const dirty = !!draft && !!data && JSON.stringify(draft) !== JSON.stringify(data.menu)
  useEffect(() => {
    const node = dialog.current
    node?.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      node?.close()
      document.body.style.overflow = old
    }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    void fetch(`/api/v1/app/events/${eventId}/buffet`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (r) => {
        const result = await r.json()
        if (controller.signal.aborted) return
        if (!r.ok) throw new Error(result.error || 'Unable to load menu.')
        setData(result)
      })
      .catch((e) => {
        if (e.name !== 'AbortError') setError(e.message)
      })
    return () => controller.abort()
  }, [eventId])
  useEffect(() => {
    if (prompt) confirmationRef.current?.scrollIntoView?.({ block: 'center' })
  }, [prompt])
  useEffect(() => {
    if (error) {
      errorRef.current?.scrollIntoView?.({ block: 'center' })
      errorRef.current?.focus()
    }
  }, [error])
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])
  function close() {
    if (busy) return
    if (dirty) setPrompt('discard')
    else onClose()
  }
  async function reload() {
    setBusy(true)
    setError('')
    try {
      const r = await fetch(`/api/v1/app/events/${eventId}/buffet`, { cache: 'no-store' }),
        result = await r.json()
      if (!r.ok) throw new Error(result.error || 'Unable to load menu.')
      setData(result)
      setDraft(null)
      setMode('view')
      setConflict(false)
      setField('')
      setPrompt(null)
      request.current = { body: '', key: '' }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  function edit() {
    setDraft(
      data!.menu.sections.length ? structuredClone(data!.menu) : { sections: [newSection()] },
    )
    setMode('edit')
    setError('')
    setNotice('')
    setField('')
  }
  function update(sections: BuffetSection[]) {
    setDraft({ sections })
    setField('')
    setError('')
  }
  async function save(remove = false) {
    if (!data || busy) return
    let menu: BuffetMenu | null = null
    try {
      if (!remove) menu = validateBuffet(draft)
    } catch (e) {
      setError((e as Error).message)
      setField((e as { field?: string }).field || '')
      return
    }
    const body = JSON.stringify(menu || {}),
      fingerprint = `${remove}:${data.event.version}:${body}`
    if (request.current.body !== fingerprint)
      request.current = { body: fingerprint, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      const r = await fetch(`/api/v1/app/events/${eventId}/buffet`, {
          method: remove ? 'DELETE' : 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'If-Match': `"${data.event.version}"`,
            'Idempotency-Key': request.current.key,
          },
          body,
        }),
        result = await r.json()
      if (!r.ok) {
        setError(result.error || 'Unable to save this menu.')
        setField(result.field || '')
        setConflict(r.status === 409 || r.status === 403)
        setPrompt(null)
        return
      }
      setNotice(
        remove
          ? 'Buffet menu removed. Event details and RSVP responses are unchanged.'
          : data.event.state === 'DRAFT'
            ? 'Menu saved for your team. It will appear when this event is published.'
            : 'Menu saved. It is available on this event’s published family invitations.',
      )
      await reload()
    } catch {
      setError('Unable to connect. Your draft is kept here; please retry.')
    } finally {
      setBusy(false)
    }
  }
  function removeSection(id: string) {
    const section = draft!.sections.find((s) => s.id === id)!
    if (section.dishes.length) setPrompt(`section:${id}`)
    else update(draft!.sections.filter((s) => s.id !== id))
  }
  const displayed = guestMenu(draft || data?.menu || { sections: [] })
  return (
    <dialog
      ref={dialog}
      className="event-dialog"
      style={{ maxWidth: 960 }}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <header className="border-border flex items-start justify-between gap-4 border-b p-5 sm:p-7">
        <div className="min-w-0">
          <p className="text-teal text-xs font-semibold tracking-widest uppercase">
            Catering & culinary order
          </p>
          <h2 id={titleId} className="display text-plum mt-3 text-3xl break-words">
            {mode === 'edit'
              ? 'Edit buffet menu'
              : mode === 'preview'
                ? 'Menu preview'
                : 'Buffet menu'}
            {data ? ` — ${data.event.name}` : ''}
          </h2>
        </div>
        <button
          autoFocus
          type="button"
          className="btn-secondary shrink-0"
          disabled={busy}
          onClick={close}
          aria-label="Close buffet panel"
        >
          ×
        </button>
      </header>
      <div className="space-y-5 p-5 sm:p-7">
        {data && (
          <div className="border-teal border-b-2 pb-4">
            <p className="text-plum font-semibold">
              {data.event.name} ·{' '}
              {data.event.state === 'DRAFT'
                ? 'Draft · Team only'
                : data.event.state === 'CANCELLED'
                  ? 'Cancelled'
                  : 'Published'}
            </p>
            <p className="text-ink-muted mt-2 text-sm">
              {eventDateLabel(data.event.date)} · {data.event.startTime} · {data.timeZone}
            </p>
            <p className="text-ink-muted mt-1 text-sm">
              {data.event.venue || 'Venue to be decided'}
            </p>
          </div>
        )}
        {notice && (
          <p role="status" className="bg-teal-soft text-teal rounded-lg p-4 text-sm">
            {notice}
          </p>
        )}
        {error && (
          <div
            ref={errorRef}
            role="alert"
            tabIndex={-1}
            className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <p>{error}</p>
            {conflict ? (
              <button
                className="btn-secondary mt-3"
                disabled={busy}
                onClick={() => (dirty ? setPrompt('reload') : void reload())}
              >
                Load latest menu
              </button>
            ) : !data ? (
              <button className="btn-secondary mt-3" disabled={busy} onClick={() => void reload()}>
                Retry loading menu
              </button>
            ) : null}
          </div>
        )}
        {prompt && (
          <section
            ref={confirmationRef}
            aria-label="Menu confirmation"
            className="space-y-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
          >
            <h3 className="font-semibold">
              {prompt === 'discard'
                ? 'Discard unsaved changes?'
                : prompt === 'reload'
                  ? 'Replace your draft with the latest menu?'
                  : prompt === 'remove'
                    ? 'Remove this buffet menu?'
                    : `Remove “${draft?.sections.find((s) => `section:${s.id}` === prompt)?.title || 'Untitled section'}” section?`}
            </h3>
            <p>
              {prompt === 'remove'
                ? 'This removes the menu from the event and its guest invitation. The event and RSVP responses will remain.'
                : prompt.startsWith('section:')
                  ? 'This removes the section and all its dishes from your draft. Save the menu to apply this change.'
                  : prompt === 'reload'
                    ? 'Reloading replaces your unsaved draft. The latest saved menu will be loaded.'
                    : 'Your unsaved menu changes will be lost.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="btn-secondary" disabled={busy} onClick={() => setPrompt(null)}>
                {prompt === 'remove'
                  ? 'Keep menu'
                  : prompt === 'discard'
                    ? 'Keep editing'
                    : 'Cancel'}
              </button>
              <button
                className="btn-primary"
                disabled={busy}
                onClick={() => {
                  if (prompt === 'discard') onClose()
                  else if (prompt === 'reload') void reload()
                  else if (prompt === 'remove') void save(true)
                  else {
                    update(draft!.sections.filter((s) => `section:${s.id}` !== prompt))
                    setPrompt(null)
                  }
                }}
              >
                {busy
                  ? 'Saving…'
                  : prompt === 'discard'
                    ? 'Discard changes'
                    : prompt === 'reload'
                      ? 'Replace draft and reload'
                      : prompt === 'remove'
                        ? 'Remove menu'
                        : 'Remove section'}
              </button>
            </div>
          </section>
        )}
        {!data ? (
          !error && <p role="status">Loading the buffet menu…</p>
        ) : (
          <>
            {data.readOnly && (
              <p className="bg-surface-low rounded-lg p-4 text-sm">
                {data.event.state === 'CANCELLED'
                  ? 'This event is cancelled.'
                  : 'This wedding is archived.'}{' '}
                The menu is read-only.
              </p>
            )}
            {mode === 'preview' ? (
              <>
                <div className="bg-surface-low rounded-xl p-4 sm:p-6">
                  <p className="text-teal mb-3 text-xs font-semibold uppercase">
                    Preview · {dirty ? 'Unsaved draft' : 'Saved menu'} · Not a guest link
                  </p>
                  <article className="card p-5">
                    <h3 className="display text-plum text-2xl">{data.event.name}</h3>
                    <p className="text-ink-muted mt-3 text-sm">
                      {eventDateLabel(data.event.date)} · {data.event.venue}
                    </p>
                    <BuffetDisclosure menu={displayed} />
                  </article>
                </div>
                <button className="btn-secondary" onClick={() => setMode(back)}>
                  Back to {back === 'edit' ? 'editor' : 'menu'}
                </button>
              </>
            ) : mode === 'view' ? (
              <>
                {data.menu.sections.length ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-ink-muted text-sm">
                        {data.menu.sections.length} sections ·{' '}
                        {data.menu.sections.reduce((n, s) => n + s.dishes.length, 0)} dishes
                      </p>
                      <div className="flex flex-wrap gap-3">
                        {!data.readOnly && (
                          <button className="btn-primary" onClick={edit}>
                            Edit menu
                          </button>
                        )}
                        <button
                          className="btn-secondary"
                          onClick={() => {
                            setBack('view')
                            setMode('preview')
                          }}
                        >
                          Preview
                        </button>
                        {!data.readOnly && (
                          <button className="btn-secondary" onClick={() => setPrompt('remove')}>
                            Remove menu
                          </button>
                        )}
                      </div>
                    </div>
                    <MenuSections menu={displayed} />
                  </>
                ) : (
                  <div className="bg-surface-low rounded-xl px-5 py-10 text-center">
                    <h3 className="display text-plum text-2xl">A taste of your celebration</h3>
                    <p className="text-ink-muted mx-auto mt-3 max-w-md text-sm">
                      Give your guests a glimpse of what’s being served. Adding a menu is optional.
                    </p>
                    {!data.readOnly && (
                      <button className="btn-primary mt-5" onClick={edit}>
                        Add menu
                      </button>
                    )}
                  </div>
                )}
                <p className="text-ink-muted text-xs">
                  {data.event.state === 'CANCELLED'
                    ? 'Cancelled events are hidden from guest invitations.'
                    : data.event.state === 'DRAFT'
                      ? 'Draft menus are visible only to your planning team.'
                      : 'Saved menus appear with the event on its published family invitations.'}{' '}
                  No separate menu publishing or messages are needed.
                </p>
              </>
            ) : (
              draft && (
                <>
                  <p className="text-ink-muted text-sm">
                    Organise sections and dishes in the order guests will see them. Changes are
                    saved only when you choose Save menu.
                  </p>
                  <fieldset disabled={busy || conflict || !!prompt} className="space-y-5">
                    {draft.sections.map((s, i) => (
                      <section
                        key={s.id}
                        className="bg-surface-low border-border space-y-4 rounded-xl border p-4 sm:p-5"
                      >
                        <div className="flex flex-wrap items-end gap-3">
                          <label className="event-label min-w-0 flex-1">
                            Section {i + 1} title
                            <input
                              className="event-input"
                              value={s.title}
                              maxLength={120}
                              aria-invalid={field === `sections.${i}.title`}
                              onChange={(e) =>
                                update(
                                  draft.sections.map((x) =>
                                    x.id === s.id ? { ...x, title: e.target.value } : x,
                                  ),
                                )
                              }
                            />
                          </label>
                          <div className="flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn-secondary"
                              aria-label={`Move section ${i + 1} up`}
                              disabled={i === 0}
                              onClick={() => update(moveItem(draft.sections, i, -1))}
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              className="btn-secondary"
                              aria-label={`Move section ${i + 1} down`}
                              disabled={i === draft.sections.length - 1}
                              onClick={() => update(moveItem(draft.sections, i, 1))}
                            >
                              ↓
                            </button>
                            <button
                              type="button"
                              className="btn-secondary text-red-800"
                              aria-label={`Remove section ${i + 1}`}
                              onClick={() => removeSection(s.id)}
                            >
                              Remove section
                            </button>
                          </div>
                        </div>
                        {s.dishes.map((d, j) => (
                          <div key={d.id} className="rounded-lg bg-white p-3">
                            <label className="event-label min-w-0">
                              Dish {j + 1} in section {i + 1}
                              <input
                                className="event-input"
                                value={d.name}
                                maxLength={160}
                                aria-invalid={field === `sections.${i}.dishes.${j}.name`}
                                onChange={(e) =>
                                  update(
                                    draft.sections.map((x) =>
                                      x.id === s.id
                                        ? {
                                            ...x,
                                            dishes: x.dishes.map((y) =>
                                              y.id === d.id ? { ...y, name: e.target.value } : y,
                                            ),
                                          }
                                        : x,
                                    ),
                                  )
                                }
                              />
                            </label>
                            <div className="mt-2 flex flex-wrap justify-end gap-2">
                              <button
                                className="btn-secondary"
                                type="button"
                                aria-label={`Move dish ${j + 1} in section ${i + 1} up`}
                                disabled={j === 0}
                                onClick={() =>
                                  update(
                                    draft.sections.map((x) =>
                                      x.id === s.id
                                        ? { ...x, dishes: moveItem(x.dishes, j, -1) }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                ↑
                              </button>
                              <button
                                className="btn-secondary"
                                type="button"
                                aria-label={`Move dish ${j + 1} in section ${i + 1} down`}
                                disabled={j === s.dishes.length - 1}
                                onClick={() =>
                                  update(
                                    draft.sections.map((x) =>
                                      x.id === s.id
                                        ? { ...x, dishes: moveItem(x.dishes, j, 1) }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                ↓
                              </button>
                              <button
                                className="btn-secondary"
                                type="button"
                                aria-label={`Remove dish ${j + 1} in section ${i + 1}`}
                                onClick={() =>
                                  update(
                                    draft.sections.map((x) =>
                                      x.id === s.id
                                        ? { ...x, dishes: x.dishes.filter((y) => y.id !== d.id) }
                                        : x,
                                    ),
                                  )
                                }
                              >
                                Remove dish
                              </button>
                            </div>
                          </div>
                        ))}
                        <button
                          className="btn-secondary"
                          type="button"
                          disabled={s.dishes.length >= 50}
                          onClick={() =>
                            update(
                              draft.sections.map((x) =>
                                x.id === s.id
                                  ? { ...x, dishes: [...x.dishes, { id: newId(), name: '' }] }
                                  : x,
                              ),
                            )
                          }
                        >
                          ＋ Add dish to section {i + 1}
                        </button>
                      </section>
                    ))}
                    <button
                      className="btn-secondary w-full"
                      type="button"
                      disabled={draft.sections.length >= 20}
                      onClick={() => update([...draft.sections, newSection()])}
                    >
                      ＋ Add section
                    </button>
                  </fieldset>
                  <div className="event-actions">
                    <button
                      className="btn-secondary"
                      disabled={busy}
                      onClick={() =>
                        dirty ? setPrompt('discard') : (setDraft(null), setMode('view'))
                      }
                    >
                      Cancel
                    </button>
                    <button
                      className="btn-secondary"
                      disabled={busy || !!prompt}
                      onClick={() => {
                        try {
                          validateBuffet(draft)
                          setBack('edit')
                          setMode('preview')
                          setError('')
                        } catch (e) {
                          setError((e as Error).message)
                        }
                      }}
                    >
                      Preview draft
                    </button>
                    <button
                      className="btn-primary"
                      disabled={busy || conflict || !!prompt}
                      onClick={() => void save()}
                    >
                      {busy ? 'Saving…' : 'Save menu'}
                    </button>
                  </div>
                </>
              )
            )}
          </>
        )}
      </div>
    </dialog>
  )
}
