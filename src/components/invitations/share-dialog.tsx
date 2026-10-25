/* eslint-disable @next/next/no-img-element -- QR images are generated locally as PNG data URLs. */
'use client'
import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { InvitationDialog } from './invitation-dialog'
import type { FamilyLink } from '@/lib/invitations/service'
export function ShareDialog({
  familyId,
  familyName,
  coupleNames,
  onClose,
}: {
  familyId: string
  familyName: string
  coupleNames: string
  onClose: () => void
}) {
  const router = useRouter(),
    [data, setData] = useState<FamilyLink | null>(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [qr, setQr] = useState({ url: '', image: '' }),
    [origin] = useState(() => (typeof window === 'undefined' ? '' : window.location.origin)),
    [nativeShare] = useState(
      () => typeof navigator !== 'undefined' && typeof navigator.share === 'function',
    ),
    [confirm, setConfirm] = useState<'rotate' | 'revoke' | null>(null)
  const read = useCallback(
    async (signal?: AbortSignal) => {
      const response = await fetch(`/api/v1/app/families/${familyId}/invitation-link`, {
        cache: 'no-store',
        ...(signal ? { signal } : {}),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Unable to load this invitation link.')
      return result as FamilyLink
    },
    [familyId],
  )
  async function load() {
    try {
      setData(await read())
      setError('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }
  useEffect(() => {
    const controller = new AbortController()
    void read(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setData(result)
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') setError((err as Error).message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [read])
  const url = data?.urlToken && origin ? `${origin}/invite#${data.urlToken}` : '',
    message = `Dear ${familyName}, we’d love to celebrate with you. View your invitation to ${coupleNames}’s wedding: ${url}`
  useEffect(() => {
    let cancelled = false
    if (url)
      void import('qrcode')
        .then((module) =>
          module.default.toDataURL(url, {
            width: 320,
            margin: 4,
            errorCorrectionLevel: 'M',
            color: { dark: '#321320', light: '#ffffff' },
          }),
        )
        .then((image) => {
          if (!cancelled) setQr({ url, image })
        })
        .catch(() => {
          if (!cancelled) setError('QR could not be generated. The text link can still be shared.')
        })
    return () => {
      cancelled = true
    }
  }, [url])
  useEffect(() => {
    if (error) document.getElementById('share-error')?.scrollIntoView?.({ block: 'center' })
  }, [error])
  const qrImage = qr.url === url ? qr.image : ''
  async function action(kind: 'generate' | 'rotate' | 'revoke' | 'mark-sent') {
    if (!data || busy) return
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/v1/app/families/${familyId}/invitation-link`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'If-Match': `"${data.version}"`,
            'Idempotency-Key': crypto.randomUUID(),
          },
          body: JSON.stringify({ action: kind }),
        }),
        result = await response.json()
      if (!response.ok) {
        setError(result.error)
        return
      }
      setConfirm(null)
      setNotice(
        kind === 'mark-sent'
          ? 'Marked as sent manually. This is not proof of delivery or reading.'
          : kind === 'revoke'
            ? 'The previous link and QR are now disabled.'
            : kind === 'rotate'
              ? 'Link replaced. Share the new link and QR again.'
              : 'Private link generated. No message was sent.',
      )
      await load()
      router.refresh()
    } catch {
      setError('Unable to update this link. Reload its status before retrying.')
    } finally {
      setBusy(false)
    }
  }
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value)
      setNotice(`${label} copied.`)
    } catch {
      setError('Copy is unavailable. Select and copy the link manually.')
    }
  }
  async function share() {
    try {
      await navigator.share({ title: `${coupleNames}’s wedding`, text: message, url })
    } catch (error) {
      if ((error as Error).name !== 'AbortError')
        setError('Sharing is unavailable. Copy the link or message instead.')
    }
  }
  return (
    <InvitationDialog
      title={
        confirm === 'rotate'
          ? 'Replace this invitation link?'
          : confirm === 'revoke'
            ? 'Disable this invitation link?'
            : `Share with ${familyName}`
      }
      busy={busy}
      onClose={() => {
        if (!busy) onClose()
      }}
    >
      <div className="space-y-5 p-5 sm:p-7">
        {error && (
          <p
            id="share-error"
            role="alert"
            className="rounded-lg bg-red-50 p-4 text-sm text-red-800"
          >
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="bg-teal-soft text-teal rounded-lg p-4 text-sm">
            {notice}
          </p>
        )}
        {confirm ? (
          <>
            <p className="text-ink-muted text-sm leading-relaxed">
              {confirm === 'rotate'
                ? 'The current link and QR will stop working immediately. Share the replacement with this family again.'
                : 'The current link and QR will stop opening the invitation. The family record and its event assignments remain saved.'}
            </p>
            <div className="flex flex-wrap justify-end gap-3">
              <button disabled={busy} className="btn-secondary" onClick={() => setConfirm(null)}>
                {confirm === 'rotate' ? 'Keep current link' : 'Keep link active'}
              </button>
              <button disabled={busy} className="btn-primary" onClick={() => void action(confirm)}>
                {busy ? 'Updating…' : confirm === 'rotate' ? 'Replace link' : 'Disable link'}
              </button>
            </div>
          </>
        ) : loading ? (
          <p role="status">Loading private link…</p>
        ) : data ? (
          <>
            <p className="text-ink-muted text-xs">
              Link status:{' '}
              {data.state === 'NOT_GENERATED'
                ? 'Not generated'
                : data.state === 'ACTIVE'
                  ? 'Active'
                  : 'Revoked'}
            </p>
            {!data.eligible ? (
              <div className="bg-surface-low space-y-3 rounded-lg p-4">
                <p className="text-sm">{data.reason}</p>
                <div className="flex flex-wrap gap-4">
                  <Link className="text-plum text-xs underline" href="/app/families">
                    Manage family assignments
                  </Link>
                  <Link className="text-plum text-xs underline" href="/app/events">
                    Manage published events
                  </Link>
                </div>
              </div>
            ) : data.keyChanged ? (
              <p className="text-sm text-amber-900">
                The invitation security key changed. Replace this link to obtain a working share
                URL.
              </p>
            ) : url ? (
              <>
                <label className="event-label">
                  Private invitation URL
                  <input
                    className="event-input text-xs"
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                  />
                </label>
                <div className="flex flex-wrap gap-3">
                  <button className="btn-secondary" onClick={() => void copy(url, 'Link')}>
                    Copy link
                  </button>
                  <button
                    className="btn-secondary"
                    onClick={() => void copy(message, 'Invitation message')}
                  >
                    Copy invitation message
                  </button>
                </div>
                <p className="text-ink-muted rounded-lg bg-[#f5f1eb] p-4 text-xs leading-relaxed break-words">
                  {message}
                </p>
                {qrImage ? (
                  <div className="text-center">
                    <img
                      className="mx-auto max-w-full rounded-lg bg-white"
                      src={qrImage}
                      width={240}
                      height={240}
                      alt={`Private invitation QR for ${familyName}`}
                    />
                    <a
                      href={qrImage}
                      download="lifafa-private-invitation-qr.png"
                      className="text-plum mt-2 inline-flex min-h-11 items-center text-sm underline"
                    >
                      Download QR
                    </a>
                  </div>
                ) : (
                  <p className="text-ink-subtle text-xs">Preparing QR…</p>
                )}
                <div className="flex flex-wrap gap-3">
                  <a
                    className="btn-primary inline-flex items-center"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                  >
                    Share on WhatsApp
                  </a>
                  {nativeShare && (
                    <button className="btn-secondary" onClick={() => void share()}>
                      Share
                    </button>
                  )}
                  <button
                    disabled={busy}
                    className="btn-secondary"
                    onClick={() => void action('mark-sent')}
                  >
                    Mark as sent
                  </button>
                </div>
                <p className="text-ink-subtle text-xs leading-relaxed">
                  Sharing opens your chosen app; you send the message yourself. Marked as sent is a
                  manual record, not a delivery or read receipt.
                </p>
              </>
            ) : (
              <button
                disabled={busy}
                className="btn-primary"
                onClick={() => void action('generate')}
              >
                {busy ? 'Generating…' : 'Generate private link'}
              </button>
            )}
            <button
              disabled={busy}
              className="text-plum min-h-11 text-xs underline"
              onClick={() => {
                setLoading(true)
                void load()
              }}
            >
              Refresh link status
            </button>
            {data.markedSentAt && (
              <p className="text-teal text-xs">
                Manually marked as sent: {new Date(data.markedSentAt).toLocaleString('en-IN')}
              </p>
            )}
            {data.state === 'ACTIVE' && (
              <div className="border-border flex flex-wrap gap-4 border-t pt-4">
                <button
                  disabled={busy || !data.eligible}
                  className="text-plum min-h-11 text-xs underline"
                  onClick={() => setConfirm('rotate')}
                >
                  Replace link
                </button>
                <button
                  disabled={busy}
                  className="min-h-11 text-xs text-red-800 underline"
                  onClick={() => setConfirm('revoke')}
                >
                  Disable link
                </button>
              </div>
            )}
            <p className="text-ink-subtle text-xs leading-relaxed">
              Anyone with the private link can view this family’s invitation. Share it carefully.
              Draft and cancelled events are excluded.
            </p>
          </>
        ) : (
          <button className="btn-secondary" onClick={() => void load()}>
            Try again
          </button>
        )}
      </div>
    </InvitationDialog>
  )
}
