/* eslint-disable @next/next/no-img-element -- Local file previews use object URLs and are never sent to an external image service. */
'use client'
import { useEffect, useRef, useState } from 'react'
import { PHOTO_MAX_BYTES, formatBytes, type MediaAccess } from '@/lib/media-validation'
import { clientId, mediaRequest, MediaRequestError } from './client'
type Item = {
  id: string
  file: File
  preview: string
  status: 'selected' | 'uploading' | 'processing' | 'done' | 'error'
  progress: number
  error: string
  rejected: boolean
}
export function UploadPanel({
  access,
  onDone,
  onBusyChange,
}: {
  access: MediaAccess
  onDone: (summary: { uploaded: number; failed: number }) => void
  onBusyChange?: (busy: boolean) => void
}) {
  const [items, setItems] = useState<Item[]>([]),
    [displayName, setDisplayName] = useState(''),
    [permission, setPermission] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [finished, setFinished] = useState(false),
    all = useRef<Item[]>([]),
    xhr = useRef<XMLHttpRequest | null>(null),
    mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      xhr.current?.abort()
      for (const item of all.current) if (item.preview) URL.revokeObjectURL(item.preview)
    }
  }, [])
  useEffect(() => {
    if (!busy) return
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [busy])
  function patch(id: string, part: Partial<Item>) {
    if (!mounted.current) return
    setItems((prev) => {
      const next = prev.map((i) => (i.id === id ? { ...i, ...part } : i))
      all.current = next
      return next
    })
  }
  function choose(files: FileList | null) {
    setError('')
    setFinished(false)
    if (!files) return
    if (files.length + items.length > 20) {
      setError('Choose up to 20 photos per batch. Finish or clear this batch before adding more.')
      return
    }
    const next = Array.from(files).map((file) => {
      const supported = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type),
        valid = supported && file.size > 0 && file.size <= PHOTO_MAX_BYTES
      return {
        id: clientId(),
        file,
        preview: valid ? URL.createObjectURL(file) : '',
        status: valid ? 'selected' : 'error',
        progress: 0,
        error: !supported
          ? 'Unsupported format. Choose JPEG, PNG, or WebP.'
          : !valid
            ? 'Choose a photo no larger than 10 MB.'
            : '',
        rejected: !valid,
      } as Item
    })
    all.current = [...items, ...next]
    setItems(all.current)
  }
  function remove(id: string) {
    const item = items.find((i) => i.id === id)
    if (item?.preview) URL.revokeObjectURL(item.preview)
    all.current = items.filter((i) => i.id !== id)
    setItems(all.current)
  }
  async function upload() {
    if (busy || !permission) return
    setBusy(true)
    onBusyChange?.(true)
    setError('')
    setFinished(false)
    const pending = items.filter((i) => i.status !== 'done' && !i.rejected)
    for (const item of pending) {
      if (!mounted.current) break
      patch(item.id, { status: 'uploading', error: '', progress: 0 })
      try {
        const initial = await mediaRequest<{
          complete?: boolean
          processing?: boolean
          photoId: string
          url?: string
          contentType?: string
        }>(access, {
          action: 'init',
          uploadId: item.id,
          size: item.file.size,
          contentType: item.file.type,
          displayName,
          permission,
        })
        if (initial.complete) {
          patch(item.id, { status: 'done', progress: 100 })
          continue
        }
        if (initial.url) {
          await new Promise<void>((resolve, reject) => {
            const x = new XMLHttpRequest()
            xhr.current = x
            x.open('PUT', initial.url!)
            x.setRequestHeader('Content-Type', initial.contentType!)
            x.upload.onprogress = (e) => {
              if (e.lengthComputable)
                patch(item.id, { progress: Math.round((e.loaded / e.total) * 90) })
            }
            x.onload = () =>
              x.status >= 200 && x.status < 300
                ? resolve()
                : reject(new Error('The photo upload failed. Please retry.'))
            x.onerror = () =>
              reject(
                new Error(
                  'Connection interrupted. Your successful photos are kept; retry this file.',
                ),
              )
            x.onabort = () => reject(new Error('Upload stopped.'))
            x.timeout = 120000
            x.ontimeout = () => reject(new Error('Upload timed out. Please retry.'))
            x.send(item.file)
          })
        }
        patch(item.id, { status: 'processing', progress: 95 })
        await mediaRequest(access, { action: 'finish', photoId: initial.photoId })
        patch(item.id, { status: 'done', progress: 100 })
      } catch (e) {
        patch(item.id, {
          status: 'error',
          error: (e as Error).message,
          rejected: e instanceof MediaRequestError && e.status === 422,
        })
      }
    }
    if (mounted.current) {
      setBusy(false)
      onBusyChange?.(false)
      setFinished(true)
    }
  }
  const successful = items.filter((i) => i.status === 'done').length,
    failed = items.filter((i) => i.status === 'error').length,
    retryable = items.some((i) => i.status !== 'done' && !i.rejected),
    progress = items.length
      ? Math.round(items.reduce((n, i) => n + i.progress, 0) / items.length)
      : 0
  return (
    <div className="space-y-5">
      <p className="text-ink-muted text-sm">
        JPEG, PNG, WebP · Up to 10 MB each · Up to 20 photos per batch
      </p>
      <label className="event-label">
        Your name (optional)
        <input
          className="event-input"
          value={displayName}
          maxLength={80}
          disabled={
            busy || items.some((i) => i.status === 'done' || (i.status === 'error' && !i.rejected))
          }
          onChange={(e) => setDisplayName(e.target.value)}
        />
        <span className="text-ink-muted text-xs font-normal">
          Guest-provided and unverified; shown alongside submitted photos.
        </span>
      </label>
      <label className="border-border bg-surface-low flex min-h-32 cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed p-5 text-center">
        <span className="display text-plum text-2xl">Choose photos from your device</span>
        <input
          aria-label="Choose photos"
          className="max-w-full text-sm"
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            choose(e.target.files)
            e.target.value = ''
          }}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      {items.length > 0 && (
        <>
          <div className="space-y-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="border-border flex min-w-0 items-start gap-3 rounded-lg border p-3"
              >
                {item.preview && (
                  <img
                    src={item.preview}
                    alt="Selected photo preview"
                    className="h-16 w-16 shrink-0 rounded-md object-cover"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold [overflow-wrap:anywhere]">{item.file.name}</p>
                  <p className="text-ink-muted mt-1 text-xs">
                    {formatBytes(item.file.size)} ·{' '}
                    {item.status === 'done'
                      ? 'Uploaded'
                      : item.status === 'processing'
                        ? 'Processing securely…'
                        : item.status === 'uploading'
                          ? `${item.progress}% uploaded`
                          : item.status === 'error'
                            ? 'Needs attention'
                            : 'Ready to upload'}
                  </p>
                  {(item.status === 'uploading' || item.status === 'processing') && (
                    <progress
                      className="mt-2 w-full accent-[#4a2835]"
                      max={100}
                      value={item.progress}
                      aria-label={`Progress for ${item.file.name}`}
                    />
                  )}
                  {item.error && (
                    <p role="alert" className="mt-2 text-xs text-red-800">
                      {item.error}
                    </p>
                  )}
                </div>
                {!busy && item.status !== 'done' && (
                  <button
                    className="btn-secondary shrink-0"
                    onClick={() => remove(item.id)}
                    aria-label={`Remove ${item.file.name} from selection`}
                  >
                    ×
                  </button>
                )}
              </article>
            ))}
          </div>
          {busy && (
            <div role="status">
              <p className="text-sm">Uploading batch · {progress}% complete</p>
              <progress
                className="mt-2 w-full accent-[#4a2835]"
                max={100}
                value={progress}
                aria-label="Batch progress"
              />
            </div>
          )}
        </>
      )}
      <div className="bg-surface-low rounded-lg p-4 text-sm">
        <p>
          Accepted photos will appear immediately in this album and can be viewed by people with
          access to it.
        </p>
        <label className="mt-4 flex items-start gap-3">
          <input
            className="mt-1 h-4 w-4 shrink-0"
            type="checkbox"
            checked={permission}
            disabled={busy}
            onChange={(e) => setPermission(e.target.checked)}
          />
          <span>
            I have permission to share these photos with the wedding hosts and album viewers.
          </span>
        </label>
      </div>
      {finished && (
        <p role="status" className="text-teal text-sm">
          {successful} photo{successful === 1 ? '' : 's'} uploaded successfully
          {failed ? ` · ${failed} need attention` : ''}. Successful photos will not be uploaded
          again when retrying.
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button
          className="btn-primary"
          disabled={busy || !permission || !retryable}
          onClick={() => void upload()}
        >
          {busy ? 'Uploading…' : finished ? 'Retry failed photos' : 'Upload photos'}
        </button>
        {finished && !busy && (
          <button
            className="btn-secondary"
            onClick={() => {
              for (const i of items) if (i.preview) URL.revokeObjectURL(i.preview)
              all.current = []
              setItems([])
              setFinished(false)
              setError('')
            }}
          >
            Upload more photos
          </button>
        )}
        <button
          className="btn-secondary"
          disabled={busy}
          onClick={() => onDone({ uploaded: successful, failed })}
        >
          {finished ? 'Done' : 'Cancel'}
        </button>
      </div>
    </div>
  )
}
