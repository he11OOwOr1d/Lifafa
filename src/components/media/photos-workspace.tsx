'use client'
import { useRef, useState } from 'react'
import { formatBytes, type MediaWorkspace, type Album } from '@/lib/media-validation'
import { AlbumEditor } from './album-editor'
import { AlbumShare } from './share-panel'
import { UploadPanel } from './upload-panel'
import { PhotoGallery } from './photo-gallery'
import { ProtectedImage } from './protected-image'
import { MediaDialog } from './dialog'
import { loadWorkspace, mediaRequest } from './client'
export function PhotosWorkspace({ initialData }: { initialData: MediaWorkspace }) {
  const [data, setData] = useState(initialData),
    [selectedId, setSelectedId] = useState<string | null>(null),
    [panel, setPanel] = useState<'create' | 'edit' | 'share' | 'upload' | 'preview' | null>(null),
    [confirmation, setConfirmation] = useState<string | null>(null),
    [query, setQuery] = useState(''),
    [visibility, setVisibility] = useState('ALL'),
    [state, setState] = useState('ALL'),
    [eventId, setEventId] = useState('ALL'),
    [busy, setBusy] = useState(false),
    [uploadBusy, setUploadBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [galleryVersion, setGalleryVersion] = useState(0),
    [deletion, setDeletion] = useState(false),
    request = useRef({ body: '', key: '' })
  const selected = data.albums.find((a) => a.id === selectedId) || null,
    filtered = data.albums.filter(
      (a) =>
        (!query || `${a.title} ${a.description}`.toLowerCase().includes(query.toLowerCase())) &&
        (visibility === 'ALL' || a.visibility === visibility) &&
        (state === 'ALL' || a.state === state) &&
        (eventId === 'ALL' || a.eventId === eventId),
    )
  async function refresh() {
    const next = await loadWorkspace()
    setData(next)
    return next
  }
  async function reload() {
    setBusy(true)
    setError('')
    try {
      await refresh()
      setGalleryVersion((v) => v + 1)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function mutate(action: string, album: Album, extra: Record<string, unknown> = {}) {
    const body = { action, albumId: album.id, ...extra },
      fingerprint = JSON.stringify({ body, version: album.version })
    if (request.current.body !== fingerprint)
      request.current = { body: fingerprint, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      await mediaRequest({ scope: 'manager' }, body, {
        'Idempotency-Key': request.current.key,
        'If-Match': `"${album.version}"`,
      })
      await refresh()
      request.current = { body: '', key: '' }
      setConfirmation(null)
      setGalleryVersion((v) => v + 1)
      setNotice(
        action === 'publish'
          ? 'Album published. No messages were sent.'
          : action === 'disable'
            ? 'Album disabled. Guests cannot view it or upload photos.'
            : action === 'deleteAlbum'
              ? 'Album removed and both links revoked. Photo removal is being completed.'
              : action === 'deletePhoto'
                ? 'Photo removed from the album.'
                : action === 'cover'
                  ? 'Album cover updated.'
                  : 'Album order updated.',
      )
      if (action === 'deleteAlbum') setSelectedId(null)
    } catch (e) {
      setError((e as Error).message)
      throw e
    } finally {
      setBusy(false)
    }
  }
  function select(album: Album) {
    setSelectedId(album.id)
    setError('')
    setNotice('')
    setPanel(null)
  }
  function confirm(action: string) {
    setConfirmation(action)
    setDeletion(false)
    setError('')
  }
  return (
    <div>
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-teal text-xs font-semibold tracking-widest uppercase">
            Your celebration, remembered
          </p>
          <h1 className="display text-plum mt-3 text-4xl sm:text-5xl">Photos & memories</h1>
          <p className="text-ink-muted mt-3 max-w-2xl text-sm">
            Curate your albums and gather the little moments from the people who were there.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button className="btn-secondary" disabled={busy} onClick={() => void reload()}>
            Refresh albums
          </button>
          {!data.readOnly && (
            <button
              className="btn-primary"
              onClick={() => {
                setPanel('create')
                setError('')
              }}
            >
              ＋ Create album
            </button>
          )}
        </div>
      </header>
      <section aria-label="Wedding photo storage" className="card mb-7 p-5">
        <div className="flex flex-wrap justify-between gap-3 text-sm">
          <span className="font-semibold">Photo storage</span>
          <span>
            {formatBytes(data.usedBytes)} of {formatBytes(data.limitBytes)} used
            {data.reservedBytes ? ` · ${formatBytes(data.reservedBytes)} uploading` : ''}
          </span>
        </div>
        <progress
          className="mt-4 h-2 w-full accent-[#4a2835]"
          max={data.limitBytes}
          value={Math.min(data.usedBytes + data.reservedBytes, data.limitBytes)}
          aria-label="Photo storage usage"
        />
        {data.usedBytes + data.reservedBytes >= data.limitBytes && (
          <p className="mt-3 text-sm text-red-800">
            Photo storage is full. Remove unwanted photos before adding more.
          </p>
        )}
      </section>
      {data.readOnly && (
        <p className="bg-surface-low mb-5 rounded-lg p-4 text-sm">
          This wedding is archived. Albums remain viewable; editing and uploads are closed.
        </p>
      )}
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-5 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      {error && !confirmation && (
        <div role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-800">
          <p>{error}</p>
          <button className="btn-secondary mt-3" onClick={() => void reload()}>
            Load latest albums
          </button>
        </div>
      )}
      {selected ? (
        <>
          <button
            className="text-plum mb-5 min-h-11 text-sm underline"
            onClick={() => setSelectedId(null)}
          >
            ← All albums
          </button>
          <section className="card p-5 sm:p-7">
            <div className="flex flex-wrap items-start justify-between gap-5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap gap-2 text-xs">
                  <span className="bg-teal-soft text-teal rounded-full px-3 py-1">
                    {selected.state.toLowerCase()}
                  </span>
                  <span className="bg-surface-low rounded-full px-3 py-1">
                    {selected.visibility === 'UNLISTED' ? 'Unlisted' : 'Wedding gallery'}
                  </span>
                </div>
                <h2 className="display text-plum mt-4 text-3xl [overflow-wrap:anywhere]">
                  {selected.title}
                </h2>
                <p className="text-ink-muted mt-3 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                  {selected.description}
                </p>
                <p className="text-ink-muted mt-3 text-xs">
                  {selected.photoCount} photos · {formatBytes(selected.usedBytes)} ·{' '}
                  {selected.eventName || 'Wedding-wide album'}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {!data.readOnly && (
                  <>
                    <button className="btn-primary" onClick={() => setPanel('upload')}>
                      Add photos
                    </button>
                    <button className="btn-secondary" onClick={() => setPanel('edit')}>
                      Edit details
                    </button>
                    {selected.state !== 'PUBLISHED' && (
                      <button className="btn-secondary" onClick={() => confirm('publish')}>
                        {selected.state === 'DISABLED' ? 'Enable / publish' : 'Publish album'}
                      </button>
                    )}
                    {selected.state !== 'DISABLED' && (
                      <button className="btn-secondary" onClick={() => confirm('disable')}>
                        Disable album
                      </button>
                    )}
                    <button className="btn-secondary" onClick={() => confirm('deleteAlbum')}>
                      Delete album
                    </button>
                  </>
                )}
                <button className="btn-secondary" onClick={() => setPanel('share')}>
                  Manage sharing
                </button>
                <button
                  className="btn-secondary"
                  onClick={() => {
                    setPanel('preview')
                  }}
                >
                  Preview
                </button>
              </div>
            </div>
            <div className="border-border mt-7 border-t pt-6">
              <PhotoGallery
                key={`${selected.id}:${galleryVersion}`}
                access={{ scope: 'manager', albumId: selected.id }}
                {...(!data.readOnly
                  ? {
                      onAction: (action: 'cover' | 'deletePhoto', photoId: string) =>
                        mutate(action, selected, { photoId }),
                    }
                  : {})}
              />
            </div>
          </section>
        </>
      ) : (
        <>
          <section
            aria-label="Album filters"
            className="card mb-6 flex flex-wrap items-end gap-3 p-4"
          >
            <label className="event-label min-w-44 flex-1">
              Search albums
              <input
                className="event-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Album title or description"
              />
            </label>
            <label className="event-label">
              Visibility
              <select
                className="event-input"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value)}
              >
                <option value="ALL">All visibility</option>
                <option value="PUBLIC_WITHIN_WEDDING">Wedding gallery</option>
                <option value="UNLISTED">Unlisted</option>
              </select>
            </label>
            <label className="event-label">
              Album state
              <select
                className="event-input"
                value={state}
                onChange={(e) => setState(e.target.value)}
              >
                <option value="ALL">All states</option>
                {['DRAFT', 'PUBLISHED', 'DISABLED'].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="event-label">
              Event
              <select
                className="event-input"
                value={eventId}
                onChange={(e) => setEventId(e.target.value)}
              >
                <option value="ALL">All events</option>
                <option value="">Wedding-wide</option>
                {data.events.map((e) => (
                  <option value={e.id} key={e.id}>
                    {e.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="btn-secondary"
              onClick={() => {
                setQuery('')
                setState('ALL')
                setVisibility('ALL')
                setEventId('ALL')
              }}
            >
              Clear filters
            </button>
          </section>
          {!filtered.length ? (
            <section className="card p-10 text-center">
              <h2 className="display text-plum text-3xl">
                {data.albums.length ? 'No matching albums' : 'Make room for the memories'}
              </h2>
              <p className="text-ink-muted mt-4 text-sm">
                {data.albums.length
                  ? 'Try clearing your filters.'
                  : 'Create an album for your ceremonies, favourite moments, or behind-the-scenes photos.'}
              </p>
              {!data.albums.length && !data.readOnly && (
                <button className="btn-primary mt-5" onClick={() => setPanel('create')}>
                  Create your first album
                </button>
              )}
            </section>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((album) => {
                const index = data.albums.findIndex((a) => a.id === album.id)
                return (
                  <article className="card min-w-0 overflow-hidden" key={album.id}>
                    <button
                      className="block w-full text-left"
                      aria-label={`Open album ${album.title}`}
                      onClick={() => select(album)}
                    >
                      {album.coverPhotoId ? (
                        <ProtectedImage
                          key={album.coverPhotoId}
                          access={{ scope: 'manager', albumId: album.id }}
                          photoId={album.coverPhotoId}
                          alt={`Cover for ${album.title}`}
                          retry={false}
                          className="aspect-[4/3] w-full object-cover"
                        />
                      ) : (
                        <div className="bg-surface-low flex aspect-[4/3] items-center justify-center p-5 text-center">
                          <p className="display text-plum text-2xl">Memories belong here</p>
                        </div>
                      )}
                      <div className="p-5">
                        <div className="flex flex-wrap gap-2 text-xs">
                          <span className="text-teal font-semibold">
                            {album.state.toLowerCase()}
                          </span>
                          <span>
                            {album.visibility === 'UNLISTED' ? 'Unlisted' : 'Wedding gallery'}
                          </span>
                        </div>
                        <p className="text-ink-muted mt-3 text-xs">
                          {album.eventName || 'Wedding-wide'}
                        </p>
                        <h2 className="display text-plum mt-2 text-2xl [overflow-wrap:anywhere]">
                          {album.title}
                        </h2>
                        <p className="text-ink-muted mt-2 line-clamp-2 text-sm [overflow-wrap:anywhere]">
                          {album.description}
                        </p>
                        <p className="text-ink-muted mt-4 text-xs">
                          {album.photoCount} photos · {formatBytes(album.usedBytes)}
                        </p>
                      </div>
                    </button>
                    <div className="border-border flex flex-wrap gap-2 border-t p-4">
                      <button className="btn-secondary" onClick={() => select(album)}>
                        Open album
                      </button>
                      {!data.readOnly &&
                        !query &&
                        state === 'ALL' &&
                        visibility === 'ALL' &&
                        eventId === 'ALL' && (
                          <>
                            <button
                              className="btn-secondary"
                              disabled={busy || index === 0}
                              aria-label={`Move ${album.title} up`}
                              onClick={() =>
                                void mutate('move', album, { direction: -1 }).catch(() => {})
                              }
                            >
                              ↑
                            </button>
                            <button
                              className="btn-secondary"
                              disabled={busy || index === data.albums.length - 1}
                              aria-label={`Move ${album.title} down`}
                              onClick={() =>
                                void mutate('move', album, { direction: 1 }).catch(() => {})
                              }
                            >
                              ↓
                            </button>
                          </>
                        )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
      {(panel === 'create' || panel === 'edit') && (
        <AlbumEditor
          key={panel === 'edit' ? selected?.id : 'new'}
          album={panel === 'edit' ? selected : null}
          events={data.events}
          onClose={() => setPanel(null)}
          onReload={() => {
            setPanel(null)
            void reload()
          }}
          onSaved={() => {
            setPanel(null)
            setNotice('Album saved. No messages were sent.')
            void reload()
          }}
        />
      )}
      {panel === 'share' && selected && (
        <MediaDialog
          title="Sharing permissions"
          onClose={() => {
            setPanel(null)
            void reload()
          }}
        >
          <div className="p-5 sm:p-7">
            <AlbumShare
              albumId={selected.id}
              onChanged={() => void refresh().catch((e) => setError(e.message))}
            />
          </div>
        </MediaDialog>
      )}
      {panel === 'upload' && selected && (
        <MediaDialog
          title={`Add photos — ${selected.title}`}
          busy={uploadBusy}
          onClose={() => {
            setPanel(null)
            void reload()
          }}
        >
          <div className="p-5 sm:p-7">
            <UploadPanel
              access={{ scope: 'manager', albumId: selected.id }}
              onBusyChange={setUploadBusy}
              onDone={() => {
                setPanel(null)
                void reload()
              }}
            />
          </div>
        </MediaDialog>
      )}
      {panel === 'preview' && selected && (
        <MediaDialog title="Preview — not a guest link" wide onClose={() => setPanel(null)}>
          <div className="space-y-5 p-5 sm:p-7">
            <p className="text-teal text-xs">
              {selected.state === 'DRAFT' ? 'Draft preview · Team only' : 'Manager preview'} · No
              messages were sent
            </p>
            <h3 className="display text-plum text-3xl">{selected.title}</h3>
            <PhotoGallery access={{ scope: 'manager', albumId: selected.id }} />
          </div>
        </MediaDialog>
      )}
      {confirmation && selected && (
        <MediaDialog
          title={
            confirmation === 'publish'
              ? 'Publish this album?'
              : confirmation === 'disable'
                ? 'Disable this album?'
                : 'Delete this album?'
          }
          busy={busy}
          onClose={() => setConfirmation(null)}
        >
          <div className="space-y-5 p-5 sm:p-7">
            <p className="text-sm">
              {confirmation === 'publish'
                ? (selected.visibility === 'UNLISTED'
                    ? 'The album becomes accessible through its private viewing link and stays out of gallery navigation.'
                    : 'The album will appear in this wedding’s guest gallery, subject to event visibility.') +
                  ' No messages will be sent.'
                : confirmation === 'disable'
                  ? 'Guest viewing and uploads will stop. Your photos will be preserved, and you can enable the album again later.'
                  : 'The album will disappear immediately, its photos will be scheduled for removal, and both viewing and upload links will be revoked.'}
            </p>
            {confirmation === 'deleteAlbum' && (
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4"
                  checked={deletion}
                  onChange={(e) => setDeletion(e.target.checked)}
                />
                I understand that this album and its photos will be removed.
              </label>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-800">
                {error}
              </p>
            )}
            <div className="flex flex-wrap gap-3">
              <button
                className="btn-secondary"
                disabled={busy}
                onClick={() => setConfirmation(null)}
              >
                Keep album
              </button>
              <button
                className="btn-primary"
                disabled={busy || (confirmation === 'deleteAlbum' && !deletion)}
                onClick={() => void mutate(confirmation, selected).catch(() => {})}
              >
                {busy
                  ? 'Saving…'
                  : confirmation === 'publish'
                    ? 'Confirm publication'
                    : confirmation === 'disable'
                      ? 'Confirm disabling'
                      : 'Confirm album deletion'}
              </button>
            </div>
          </div>
        </MediaDialog>
      )}
    </div>
  )
}
