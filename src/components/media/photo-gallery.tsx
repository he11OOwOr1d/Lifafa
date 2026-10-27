'use client'
import { useEffect, useRef, useState } from 'react'
import type { Album, Photo, MediaAccess } from '@/lib/media-validation'
import { ProtectedImage } from './protected-image'
import { MediaDialog } from './dialog'
import { mediaRequest } from './client'
type Page = { album: Album; photos: Photo[]; nextCursor: string | null; readOnly: boolean }
export function PhotoGallery({
  access,
  onAction,
  onUnavailable,
  hostContact,
}: {
  access: MediaAccess
  onAction?: (action: 'cover' | 'deletePhoto', photoId: string) => Promise<void>
  onUnavailable?: () => void
  hostContact?: { name: string; phone: string }
}) {
  const [page, setPage] = useState<Page | null>(null),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [index, setIndex] = useState<number | null>(null),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false),
    startX = useRef(0),
    { scope, token, albumId } = access
  useEffect(() => {
    let active = true
    void mediaRequest<Page>(
      { scope, ...(token ? { token } : {}), ...(albumId ? { albumId } : {}) },
      { action: 'photos' },
    )
      .then((p) => {
        if (active) {
          setPage(p)
          setError('')
        }
      })
      .catch((e) => {
        if (active) {
          setError(e.message)
          if (e.status === 404) onUnavailable?.()
        }
      })
    return () => {
      active = false
    }
  }, [scope, token, albumId, attempt, onUnavailable])
  async function more() {
    if (!page?.nextCursor || busy) return
    setBusy(true)
    try {
      const p = await mediaRequest<Page>(access, { action: 'photos', cursor: page.nextCursor })
      setPage((old) =>
        old
          ? {
              ...p,
              photos: [
                ...old.photos,
                ...p.photos.filter((n) => !old.photos.some((o) => o.id === n.id)),
              ],
            }
          : p,
      )
      return p.photos.length
    } catch (e) {
      setError((e as Error).message)
      return 0
    } finally {
      setBusy(false)
    }
  }
  async function next() {
    if (index === null || !page) return
    if (index < page.photos.length - 1) setIndex(index + 1)
    else if (page.nextCursor && (await more())) setIndex(index + 1)
  }
  const current = index === null ? null : page?.photos[index]
  async function action(kind: 'cover' | 'deletePhoto') {
    if (!current || !onAction || busy) return
    setBusy(true)
    setError('')
    try {
      await onAction(kind, current.id)
      setConfirm(false)
      if (kind === 'deletePhoto') setIndex(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div>
      {error && (
        <div role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-900">
          <p>{error}</p>
          <button
            className="btn-secondary mt-3"
            onClick={() => {
              setPage(null)
              setIndex(null)
              setError('')
              setAttempt((a) => a + 1)
            }}
          >
            Reload album
          </button>
        </div>
      )}
      {!page ? (
        !error && (
          <div role="status" className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="bg-surface-low aspect-square animate-pulse rounded-xl" />
            ))}{' '}
          </div>
        )
      ) : !page.photos.length ? (
        <div className="bg-surface-low rounded-xl px-5 py-12 text-center">
          <h3 className="display text-plum text-2xl">A little room for memories</h3>
          <p className="text-ink-muted mt-3 text-sm">No photos in this album yet.</p>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {page.photos.map((photo, i) => (
              <article key={photo.id} className="min-w-0">
                <button
                  type="button"
                  className="block w-full overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2"
                  aria-label={`Open photo ${i + 1}`}
                  onClick={() => {
                    setIndex(i)
                    setConfirm(false)
                    setError('')
                  }}
                >
                  <ProtectedImage
                    access={access}
                    photoId={photo.id}
                    alt={`Wedding photo ${i + 1}`}
                    retry={false}
                    className="aspect-square w-full object-cover"
                  />
                </button>
                {photo.displayName && (
                  <p className="text-ink-muted mt-2 text-xs [overflow-wrap:anywhere]">
                    {photo.displayName} · Guest-provided, unverified
                  </p>
                )}
                {onAction && !page.readOnly && (
                  <details className="mt-2">
                    <summary
                      className="text-plum min-h-11 cursor-pointer py-2 text-xs font-semibold"
                      aria-label={`Actions for photo ${i + 1}`}
                    >
                      Photo actions
                    </summary>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="btn-secondary"
                        onClick={() =>
                          void onAction('cover', photo.id).catch((e) => setError(e.message))
                        }
                      >
                        Set cover
                      </button>
                      <button
                        className="btn-secondary"
                        onClick={() => {
                          setIndex(i)
                          setConfirm(true)
                        }}
                      >
                        Delete photo
                      </button>
                    </div>
                  </details>
                )}
              </article>
            ))}
          </div>
          {page.nextCursor && (
            <button className="btn-secondary mt-5" disabled={busy} onClick={() => void more()}>
              {busy ? 'Loading…' : 'Load more photos'}
            </button>
          )}
        </>
      )}
      {current && page && (
        <MediaDialog
          title={`Photo ${index! + 1} of ${page.album.photoCount}`}
          wide
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault()
              void next()
            }
            if (e.key === 'ArrowLeft') {
              e.preventDefault()
              setIndex((i) => Math.max(0, (i || 0) - 1))
            }
          }}
          busy={busy}
          onClose={() => {
            setIndex(null)
            setConfirm(false)
          }}
        >
          <div
            className="space-y-4 p-4 sm:p-6"
            onTouchStart={(e) => {
              startX.current = e.changedTouches[0]?.clientX || 0
            }}
            onTouchEnd={(e) => {
              const dx = (e.changedTouches[0]?.clientX || 0) - startX.current
              if (dx > 60) setIndex((i) => Math.max(0, (i || 0) - 1))
              if (dx < -60) void next()
            }}
          >
            <ProtectedImage
              key={current.id}
              access={access}
              photoId={current.id}
              alt={`Photo ${index! + 1} from ${page.album.title}`}
              variant="display"
              className="max-h-[65dvh] w-full rounded-lg bg-black object-contain"
            />
            {current.displayName && (
              <p className="text-ink-muted text-xs">
                {current.displayName} · Guest-provided, unverified
              </p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                className="btn-secondary"
                disabled={busy || index === 0}
                onClick={() => setIndex((i) => Math.max(0, (i || 0) - 1))}
              >
                ← Previous
              </button>
              <p className="text-ink-muted text-xs">
                {index! + 1} of {page.album.photoCount}
              </p>
              <button
                className="btn-secondary"
                disabled={busy || (index === page.photos.length - 1 && !page.nextCursor)}
                onClick={() => void next()}
              >
                Next →
              </button>
            </div>
            {onAction && !page.readOnly && (
              <div className="flex flex-wrap gap-3">
                <button
                  className="btn-secondary"
                  disabled={busy}
                  onClick={() => void action('cover')}
                >
                  Set as album cover
                </button>
                <button className="btn-secondary" disabled={busy} onClick={() => setConfirm(true)}>
                  Delete photo
                </button>
              </div>
            )}
            {confirm && (
              <section className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
                <h3 className="font-semibold">Delete this photo?</h3>
                <p className="mt-2">
                  It will disappear from the album and guest viewing. File removal will be processed
                  securely.
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    className="btn-secondary"
                    disabled={busy}
                    onClick={() => setConfirm(false)}
                  >
                    Keep photo
                  </button>
                  <button
                    className="btn-primary"
                    disabled={busy}
                    onClick={() => void action('deletePhoto')}
                  >
                    {busy ? 'Deleting…' : 'Confirm photo deletion'}
                  </button>
                </div>
              </section>
            )}
            {error && (
              <p role="alert" className="text-sm text-red-800">
                {error}
              </p>
            )}
            {!onAction && (
              <p className="text-ink-muted text-xs">
                Need a photo removed?{' '}
                {hostContact?.phone ? (
                  <a className="underline" href={`tel:${hostContact.phone}`}>
                    Contact {hostContact.name || 'the hosts'} to request removal.
                  </a>
                ) : (
                  'Please contact the wedding host who shared this invitation or album link.'
                )}
              </p>
            )}
          </div>
        </MediaDialog>
      )}
    </div>
  )
}
