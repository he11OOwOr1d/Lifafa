/* eslint-disable @next/next/no-img-element -- Images are authorized on each request and displayed from short-lived local blob URLs. */
'use client'
import { useEffect, useState } from 'react'
import type { MediaAccess } from '@/lib/media-validation'
import { mediaEndpoint, requestOptions } from './client'
export function ProtectedImage({
  access,
  photoId,
  alt,
  variant = 'thumbnail',
  className = '',
  retry = true,
}: {
  access: MediaAccess
  photoId: string
  alt: string
  variant?: 'thumbnail' | 'display'
  className?: string
  retry?: boolean
}) {
  const [url, setUrl] = useState(''),
    [error, setError] = useState(false),
    [attempt, setAttempt] = useState(0),
    { scope, token, albumId } = access
  useEffect(() => {
    const abort = new AbortController()
    let objectUrl = ''
    void fetch(mediaEndpoint({ scope }), {
      ...requestOptions(
        { scope, ...(token ? { token } : {}), ...(albumId ? { albumId } : {}) },
        { action: 'image', photoId, variant },
      ),
      signal: abort.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error()
        const blob = await r.blob()
        if (abort.signal.aborted) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
        setError(false)
      })
      .catch(() => {
        if (!abort.signal.aborted) setError(true)
      })
    return () => {
      abort.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [scope, token, albumId, photoId, variant, attempt])
  if (error)
    return (
      <div
        className={`bg-surface-low flex min-h-32 flex-col items-center justify-center gap-3 p-4 text-center text-xs ${className}`}
      >
        <p>Photo currently unavailable</p>
        {retry && (
          <button
            type="button"
            className="btn-secondary"
            onClick={(e) => {
              e.stopPropagation()
              setError(false)
              setUrl('')
              setAttempt((a) => a + 1)
            }}
          >
            Retry photo
          </button>
        )}
      </div>
    )
  return url ? (
    <img src={url} alt={alt} className={className} />
  ) : (
    <div
      role="status"
      aria-label="Loading photo"
      className={`bg-surface-low min-h-32 animate-pulse ${className}`}
    />
  )
}
