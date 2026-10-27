'use client'
import { useRef, useState } from 'react'
import {
  validateAlbum,
  type Album,
  type AlbumInput,
  type MediaWorkspace,
} from '@/lib/media-validation'
import { mediaRequest } from './client'
import { MediaDialog } from './dialog'
export function AlbumEditor({
  album,
  events,
  onClose,
  onSaved,
  onReload,
}: {
  album: Album | null
  events: MediaWorkspace['events']
  onClose: () => void
  onSaved: () => void
  onReload: () => void
}) {
  const initial: AlbumInput = album
    ? {
        title: album.title,
        description: album.description,
        eventId: album.eventId,
        visibility: album.visibility,
      }
    : { title: '', description: '', eventId: '', visibility: 'PUBLIC_WITHIN_WEDDING' }
  const [input, setInput] = useState(initial),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [discard, setDiscard] = useState(false),
    [conflict, setConflict] = useState(false),
    request = useRef({ body: '', key: '' }),
    dirty = JSON.stringify(initial) !== JSON.stringify(input)
  function close() {
    if (dirty) setDiscard(true)
    else onClose()
  }
  async function save() {
    try {
      validateAlbum(input)
    } catch (e) {
      setError((e as Error).message)
      return
    }
    const body = {
        ...input,
        action: album ? 'edit' : 'create',
        ...(album ? { albumId: album.id } : {}),
      },
      fingerprint = JSON.stringify(body)
    if (request.current.body !== fingerprint)
      request.current = { body: fingerprint, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      await mediaRequest({ scope: 'manager' }, body, {
        'Idempotency-Key': request.current.key,
        ...(album ? { 'If-Match': `"${album.version}"` } : {}),
      })
      onSaved()
    } catch (e) {
      setError((e as Error).message)
      setConflict((e as { status?: number }).status === 409)
    } finally {
      setBusy(false)
    }
  }
  return (
    <MediaDialog
      title={album ? 'Edit album details' : 'Create an album'}
      busy={busy}
      onClose={close}
    >
      <div className="space-y-5 p-5 sm:p-7">
        {error && (
          <div role="alert" className="text-sm text-red-800">
            <p>{error}</p>
            {conflict && (
              <button className="btn-secondary mt-3" onClick={() => setDiscard(true)}>
                Load latest album
              </button>
            )}
          </div>
        )}
        {discard && (
          <section className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm">
            <h3 className="font-semibold">
              {conflict
                ? 'Replace your draft with the latest album?'
                : 'Discard unsaved album details?'}
            </h3>
            <p className="mt-2">
              Your unsaved input will be replaced. Close this editor and reopen the latest saved
              album.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button className="btn-secondary" onClick={() => setDiscard(false)}>
                Keep editing
              </button>
              <button className="btn-primary" onClick={onReload}>
                Discard and reload
              </button>
            </div>
          </section>
        )}
        <fieldset disabled={busy || conflict || discard} className="space-y-5">
          <label className="event-label">
            Album title *
            <input
              autoComplete="off"
              className="event-input"
              maxLength={120}
              value={input.title}
              onChange={(e) => setInput({ ...input, title: e.target.value })}
            />
          </label>
          <label className="event-label">
            Description (optional)
            <textarea
              className="event-input min-h-24"
              maxLength={1000}
              value={input.description}
              onChange={(e) => setInput({ ...input, description: e.target.value })}
            />
          </label>
          <label className="event-label">
            Associated event (optional)
            <select
              className="event-input"
              value={input.eventId}
              onChange={(e) => setInput({ ...input, eventId: e.target.value })}
            >
              <option value="">Wedding-wide album</option>
              {events
                .filter((e) => e.state !== 'CANCELLED' || e.id === input.eventId)
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                    {e.state === 'PUBLISHED' ? '' : ` · ${e.state.toLowerCase()}`}
                  </option>
                ))}
            </select>
          </label>
          <label className="event-label">
            Visibility
            <select
              className="event-input"
              value={input.visibility}
              onChange={(e) =>
                setInput({ ...input, visibility: e.target.value as AlbumInput['visibility'] })
              }
            >
              <option value="PUBLIC_WITHIN_WEDDING">Wedding gallery</option>
              <option value="UNLISTED">Unlisted</option>
            </select>
          </label>
          <p className="text-ink-muted text-sm">
            Wedding gallery albums appear inside this wedding’s guest experience. Unlisted albums
            require a private viewing link. Neither is publicly searchable.
          </p>
        </fieldset>
        <p className="text-ink-muted text-xs">
          New albums start as drafts. Saving does not send invitations or messages.
        </p>
        <div className="flex flex-wrap justify-end gap-3">
          <button className="btn-secondary" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button
            className="btn-primary"
            disabled={busy || conflict || discard}
            onClick={() => void save()}
          >
            {busy ? 'Saving…' : 'Save album'}
          </button>
        </div>
      </div>
    </MediaDialog>
  )
}
