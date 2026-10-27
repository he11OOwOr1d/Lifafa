/* eslint-disable @next/next/no-img-element -- QR codes are generated locally as data URLs. */
'use client'
import { useEffect, useRef, useState } from 'react'
import { mediaRequest } from './client'
type Links = {
  version: number
  published: boolean
  readOnly: boolean
  links: { type: string; active: boolean; token: string | null; keyChanged: boolean }[]
}
export function AlbumShare({ albumId, onChanged }: { albumId: string; onChanged: () => void }) {
  const [data, setData] = useState<Links | null>(null),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState<{ type: string; operation: string } | null>(null),
    [qr, setQr] = useState<{ type: string; url: string } | null>(null),
    [attempt, setAttempt] = useState(0),
    request = useRef({ body: '', key: '' })
  useEffect(() => {
    let active = true
    void mediaRequest<Links>({ scope: 'manager' }, { action: 'links', albumId })
      .then((d) => {
        if (active) setData(d)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [albumId, attempt])
  async function mutate(type: string, operation: string) {
    if (!data || busy) return
    const body = { action: 'link', albumId, type, operation },
      fingerprint = JSON.stringify(body)
    if (request.current.body !== fingerprint)
      request.current = { body: fingerprint, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    try {
      await mediaRequest({ scope: 'manager' }, body, {
        'Idempotency-Key': request.current.key,
        'If-Match': `"${data.version}"`,
      })
      setConfirm(null)
      setQr(null)
      setNotice(
        operation === 'revoke'
          ? 'Link revoked. The other link is unchanged.'
          : operation === 'rotate'
            ? 'Link replaced. The old link is unavailable; the other link is unchanged.'
            : 'Private link created. No messages were sent.',
      )
      setAttempt((a) => a + 1)
      request.current = { body: '', key: '' }
      onChanged()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setNotice('Private link copied.')
    } catch {
      setError('Unable to copy. Select and copy the link manually.')
    }
  }
  async function showQr(type: string, url: string) {
    try {
      const { toDataURL } = await import('qrcode')
      setQr({
        type,
        url: await toDataURL(url, { width: 320, margin: 4, errorCorrectionLevel: 'M' }),
      })
    } catch {
      setError('Unable to create the QR code. Please retry.')
    }
  }
  return (
    <div className="space-y-5">
      <p className="text-ink-muted text-sm">
        Viewing and uploading links work independently. Anyone holding a link can use the permission
        it grants.
      </p>
      {notice && (
        <p role="status" className="bg-teal-soft text-teal rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      {error && (
        <div role="alert" className="text-sm text-red-800">
          <p>{error}</p>
          <button
            className="btn-secondary mt-3"
            onClick={() => {
              setError('')
              setAttempt((a) => a + 1)
            }}
          >
            Refresh link status
          </button>
        </div>
      )}
      {!data ? (
        <p role="status">Loading sharing controls…</p>
      ) : (
        <>
          {!data.published && (
            <p className="bg-surface-low rounded-lg p-4 text-sm">
              Publish the album before creating or changing guest links.
            </p>
          )}
          {data.links.map((link) => {
            const upload = link.type === 'ALBUM_UPLOAD',
              url =
                link.token && typeof window !== 'undefined'
                  ? `${window.location.origin}/${upload ? 'upload' : 'gallery'}#${link.token}`
                  : '',
              message = `${upload ? 'Share your photos' : 'View our wedding photos'} using this private ${upload ? 'upload' : 'viewing'} link: ${url}`
            return (
              <section key={link.type} className="border-border rounded-xl border p-5">
                <h3 className="display text-plum text-2xl">
                  {upload ? 'Guest upload link' : 'Viewing link'}
                </h3>
                <p className="text-ink-muted mt-3 text-sm">
                  {upload
                    ? 'Allows adding photos to this album. It does not grant viewing, deletion, or access to other albums.'
                    : 'Allows viewing this published album. It does not grant uploading or management access.'}
                </p>
                <p className="text-teal mt-3 text-xs font-semibold">
                  {link.active ? 'Active' : 'No active link'}
                  {upload && data.readOnly ? ' · Uploads closed' : ''}
                </p>
                {link.keyChanged && (
                  <p className="mt-3 text-sm">
                    The sharing key changed. Replace this link to recover a shareable URL.
                  </p>
                )}
                {url && (
                  <>
                    <label className="event-label mt-4">
                      Private {upload ? 'upload' : 'viewing'} URL
                      <input
                        className="event-input"
                        readOnly
                        value={url}
                        onFocus={(e) => e.target.select()}
                      />
                    </label>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button className="btn-secondary" onClick={() => void copy(url)}>
                        Copy link
                      </button>
                      <a
                        className="btn-secondary"
                        target="_blank"
                        rel="noopener noreferrer"
                        href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                      >
                        Share via WhatsApp
                      </a>
                      <button className="btn-secondary" onClick={() => void showQr(link.type, url)}>
                        Show QR code
                      </button>
                      {typeof navigator !== 'undefined' && !!navigator.share && (
                        <button
                          className="btn-secondary"
                          onClick={() =>
                            void navigator
                              .share({ title: 'Lifafa', text: message, url })
                              .catch(() =>
                                setNotice('Sharing closed. No message was sent automatically.'),
                              )
                          }
                        >
                          Share…
                        </button>
                      )}
                    </div>
                  </>
                )}
                {!data.readOnly && data.published && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {!link.active ? (
                      <button
                        className="btn-primary"
                        disabled={busy}
                        onClick={() => void mutate(link.type, 'generate')}
                      >
                        Generate {upload ? 'upload' : 'viewing'} link
                      </button>
                    ) : (
                      <>
                        <button
                          className="btn-secondary"
                          disabled={busy}
                          onClick={() => setConfirm({ type: link.type, operation: 'rotate' })}
                        >
                          Replace link
                        </button>
                        <button
                          className="btn-secondary"
                          disabled={busy}
                          onClick={() => setConfirm({ type: link.type, operation: 'revoke' })}
                        >
                          Revoke link
                        </button>
                      </>
                    )}
                  </div>
                )}
                {confirm?.type === link.type && (
                  <section className="bg-surface-low mt-4 rounded-lg p-4 text-sm">
                    <h4 className="font-semibold">
                      {confirm.operation === 'rotate' ? 'Replace this link?' : 'Revoke this link?'}
                    </h4>
                    <p className="mt-2">
                      The current {upload ? 'upload' : 'viewing'} link will stop working. The other
                      link and saved photos will remain unchanged.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        className="btn-secondary"
                        disabled={busy}
                        onClick={() => setConfirm(null)}
                      >
                        Cancel
                      </button>
                      <button
                        className="btn-primary"
                        disabled={busy}
                        onClick={() => void mutate(confirm.type, confirm.operation)}
                      >
                        Confirm {confirm.operation === 'rotate' ? 'replacement' : 'revocation'}
                      </button>
                    </div>
                  </section>
                )}
                {qr?.type === link.type && (
                  <div className="mt-5">
                    <img
                      className="h-64 w-64 max-w-full bg-white"
                      src={qr.url}
                      alt={`QR for private ${upload ? 'upload' : 'viewing'} link`}
                    />
                    <a
                      className="btn-secondary mt-3"
                      href={qr.url}
                      download={`lifafa-${upload ? 'upload' : 'view'}-qr.png`}
                    >
                      Download QR PNG
                    </a>
                  </div>
                )}
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
