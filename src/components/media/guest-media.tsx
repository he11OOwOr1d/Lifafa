'use client'
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import type { GuestMedia } from '@/lib/media-validation'
import { mediaRequest } from './client'
import { PhotoGallery } from './photo-gallery'
import { ProtectedImage } from './protected-image'
import { UploadPanel } from './upload-panel'
import { MediaDialog } from './dialog'
function subscribe(callback: () => void) {
  window.addEventListener('hashchange', callback)
  return () => window.removeEventListener('hashchange', callback)
}
function Unavailable({ error, retry }: { error: string; retry: () => void }) {
  return (
    <section className="card p-8 text-center sm:p-12">
      <p className="text-teal text-xs tracking-widest uppercase">Lifafa</p>
      <h1 className="display text-plum mt-5 text-3xl">
        This private link is currently unavailable
      </h1>
      <p className="text-ink-muted mt-4 text-sm">
        {error || 'Please contact the wedding hosts for an updated link.'}
      </p>
      {error && (
        <button className="btn-secondary mt-5" onClick={retry}>
          Try again
        </button>
      )}
    </section>
  )
}
function Standalone({ token, kind }: { token: string; kind: 'view' | 'upload' }) {
  const [data, setData] = useState<GuestMedia | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [attempt, setAttempt] = useState(0),
    [done, setDone] = useState<{ uploaded: number; failed: number } | null>(null)
  const unavailable = useCallback(() => {
    setData(null)
    setLoading(false)
    setError('')
  }, [])
  function retry() {
    setLoading(true)
    setData(null)
    setError('')
    setAttempt((a) => a + 1)
  }
  useEffect(() => {
    let active = true
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) {
      void Promise.resolve().then(() => {
        if (active) setLoading(false)
      })
      return () => {
        active = false
      }
    }
    void mediaRequest<GuestMedia>({ scope: kind, token }, { action: 'load' })
      .then((result) => {
        if (active) {
          setData(result)
          setError('')
        }
      })
      .catch((e) => {
        if (active) {
          setData(null)
          setError(e.status === 404 ? '' : e.message)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [token, kind, attempt])
  const album = data?.albums[0]
  return (
    <main className="min-h-screen bg-[#f7f3ee] px-4 py-8 sm:py-12">
      <div className={`mx-auto ${kind === 'upload' ? 'max-w-2xl' : 'max-w-5xl'}`}>
        {loading ? (
          <section className="card p-10 text-center">
            <p role="status" className="display text-plum text-2xl">
              Opening your {kind === 'upload' ? 'upload link' : 'album'}…
            </p>
          </section>
        ) : !data || !album ? (
          <Unavailable error={error} retry={retry} />
        ) : (
          <section className="card p-5 sm:p-8">
            <header className="mb-7">
              <p className="text-teal text-xs tracking-widest uppercase">{data.title}</p>
              <h1 className="display text-plum mt-4 text-4xl [overflow-wrap:anywhere]">
                {kind === 'upload'
                  ? done && done.uploaded > 0
                    ? 'Thank you for sharing'
                    : 'Share your moments'
                  : album.title}
              </h1>
              {kind === 'upload' && (
                <h2 className="display text-plum mt-4 text-2xl [overflow-wrap:anywhere]">
                  {album.title}
                </h2>
              )}
              <p className="text-ink-muted mt-4 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap">
                {album.description}
              </p>
            </header>
            {kind === 'view' ? (
              <PhotoGallery
                access={{ scope: 'view', token, albumId: album.id }}
                onUnavailable={unavailable}
                hostContact={{ name: data.contactName, phone: data.contactPhone }}
              />
            ) : data.uploadClosed ? (
              <div className="bg-surface-low rounded-xl p-5">
                <h2 className="display text-plum text-2xl">Uploads are closed</h2>
                <p className="text-ink-muted mt-3 text-sm">
                  This wedding is archived. Please contact the hosts if you need help.
                </p>
                {data.contactPhone && (
                  <a className="btn-secondary mt-4" href={`tel:${data.contactPhone}`}>
                    Contact {data.contactName || 'the hosts'}
                  </a>
                )}
              </div>
            ) : done ? (
              <div className="space-y-5">
                <p className="text-ink-muted text-sm">
                  {done.uploaded} photo{done.uploaded === 1 ? '' : 's'} uploaded
                  {done.failed ? ` · ${done.failed} need attention` : ''}. You can share more
                  moments using this link.
                </p>
                <button className="btn-primary" onClick={() => setDone(null)}>
                  Upload more photos
                </button>
              </div>
            ) : (
              <UploadPanel
                access={{ scope: 'upload', token, albumId: album.id }}
                onDone={setDone}
              />
            )}
          </section>
        )}
      </div>
    </main>
  )
}
export function GuestMediaExperience({ kind }: { kind: 'view' | 'upload' }) {
  const token = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => '',
  )
  return <Standalone key={token} token={token} kind={kind} />
}
export function InvitationAlbums({ token }: { token: string }) {
  const [data, setData] = useState<GuestMedia | null>(null),
    [error, setError] = useState(''),
    [selected, setSelected] = useState<string | null>(null),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void mediaRequest<GuestMedia>({ scope: 'invitation', token }, { action: 'load' })
      .then((d) => {
        if (active) {
          setData(d)
          setError('')
        }
      })
      .catch((e) => {
        if (active) setError(e.status === 404 ? 'The gallery is currently unavailable.' : e.message)
      })
    return () => {
      active = false
    }
  }, [token, attempt])
  const unavailable = useCallback(() => {
      setSelected(null)
      setAttempt((a) => a + 1)
    }, []),
    album = data?.albums.find((a) => a.id === selected)
  return (
    <section id="wedding-gallery" className="card mt-6 scroll-mt-6 p-5 sm:p-8">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-teal text-xs tracking-widest uppercase">The moments we’ll keep</p>
          <h2 className="display text-plum mt-3 text-3xl">Photos & memories</h2>
        </div>
        <button className="btn-secondary" onClick={() => setAttempt((a) => a + 1)}>
          Refresh gallery
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-ink-muted text-sm">
          {error}
        </p>
      ) : !data ? (
        <p role="status" className="text-ink-muted text-sm">
          Opening the gallery…
        </p>
      ) : !data.albums.length ? (
        <p className="text-ink-muted text-sm">
          Our memories will appear here when the hosts publish their albums.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {data.albums.map((a) => (
            <button
              key={a.id}
              className="border-border overflow-hidden rounded-xl border text-left"
              onClick={() => setSelected(a.id)}
            >
              {a.coverPhotoId && (
                <ProtectedImage
                  key={a.coverPhotoId}
                  access={{ scope: 'invitation', token, albumId: a.id }}
                  photoId={a.coverPhotoId}
                  retry={false}
                  alt={`Cover for ${a.title}`}
                  className="aspect-[4/3] w-full object-cover"
                />
              )}
              <div className="p-4">
                <h3 className="display text-plum text-2xl [overflow-wrap:anywhere]">{a.title}</h3>
                <p className="text-ink-muted mt-2 text-xs">{a.photoCount} photos</p>
              </div>
            </button>
          ))}
        </div>
      )}
      {album && data && (
        <MediaDialog title={album.title} wide onClose={() => setSelected(null)}>
          <div className="space-y-5 p-5 sm:p-7">
            <p className="text-ink-muted text-sm whitespace-pre-wrap">{album.description}</p>
            <PhotoGallery
              access={{ scope: 'invitation', token, albumId: album.id }}
              onUnavailable={unavailable}
              hostContact={{ name: data.contactName, phone: data.contactPhone }}
            />
          </div>
        </MediaDialog>
      )}
    </section>
  )
}
