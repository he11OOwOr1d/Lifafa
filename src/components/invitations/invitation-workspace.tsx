/* eslint-disable @next/next/no-img-element -- Bounded inline cover images are sanitized and stored server-side. */
'use client'
import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { GuestCard } from './guest-card'
import { InvitationDialog } from './invitation-dialog'
import { ShareDialog } from './share-dialog'
import {
  invitationThemes,
  canPublish,
  type InvitationWorkspaceData,
  type GuestInvitation,
  type InvitationInput,
} from '@/lib/invitation-validation'
export function InvitationWorkspace({
  initialData,
  initialFamilyId = '',
}: {
  initialData: InvitationWorkspaceData
  initialFamilyId?: string
}) {
  const router = useRouter(),
    editor = useRef<HTMLFormElement>(null),
    previewSection = useRef<HTMLElement>(null),
    sharing = useRef<HTMLElement>(null),
    [data, setData] = useState(initialData),
    [input, setInput] = useState(initialData.input),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [field, setField] = useState(''),
    [notice, setNotice] = useState(''),
    [publish, setPublish] = useState(false),
    [profile, setProfile] = useState(false),
    [profileInput, setProfileInput] = useState({
      brideName: initialData.general.brideName,
      groomName: initialData.general.groomName,
      weddingDate: initialData.general.date,
      city: initialData.general.city,
    }),
    [previewFamily, setPreviewFamily] = useState(''),
    [preview, setPreview] = useState<GuestInvitation | null>(null),
    [previewBusy, setPreviewBusy] = useState(false),
    [previewError, setPreviewError] = useState(''),
    [search, setSearch] = useState(''),
    [selectedFamily, setSelectedFamily] = useState(initialFamilyId)
  useEffect(() => {
    if (error) document.getElementById('invitation-error')?.scrollIntoView?.({ block: 'center' })
  }, [error])
  const dirty = JSON.stringify(input) !== JSON.stringify(data.input),
    selected = data.families.find((f) => f.id === selectedFamily),
    visible = data.families
      .filter(
        (f) =>
          f.name.toLowerCase().includes(search.toLowerCase()) ||
          f.contactName.toLowerCase().includes(search.toLowerCase()),
      )
      .slice(0, 50)
  async function refresh() {
    const response = await fetch('/api/v1/app/invitation', { cache: 'no-store' }),
      result = await response.json()
    if (!response.ok) throw new Error(result.error || 'Refresh failed.')
    setData(result)
    return result as InvitationWorkspaceData
  }
  async function mutate(
    action: 'save' | 'publish' | 'remove-cover' | 'upload-cover' | 'profile',
    file?: File,
  ) {
    if (busy) return
    setBusy(true)
    setError('')
    setField('')
    try {
      let body: BodyInit
      const headers: Record<string, string> = {
        'If-Match': `"${data.version}"`,
        'Idempotency-Key': crypto.randomUUID(),
      }
      if (action === 'upload-cover') {
        if (!file || file.size > 2 * 1024 * 1024) {
          setError('Choose an image up to 2 MB.')
          return
        }
        const form = new FormData()
        form.append('cover', file)
        body = form
      } else {
        headers['Content-Type'] = 'application/json'
        body = JSON.stringify(action === 'save' ? input : action === 'profile' ? profileInput : {})
      }
      const response = await fetch(
          `/api/v1/app/invitation${action === 'profile' ? '/profile' : action === 'publish' ? '/publish' : action === 'remove-cover' || action === 'upload-cover' ? '/cover' : ''}`,
          {
            method: action === 'save' ? 'PATCH' : action === 'remove-cover' ? 'DELETE' : 'POST',
            headers,
            body,
          },
        ),
        result = await response.json()
      if (!response.ok) {
        setError(result.error || 'Unable to save.')
        setField(result.field || '')
        return
      }
      await refresh()
      setPublish(false)
      setProfile(false)
      setNotice(
        action === 'profile'
          ? 'Wedding details saved.'
          : action === 'publish'
            ? 'Your invitation is ready to share. Choose a family below. No messages were sent.'
            : action === 'save'
              ? 'Invitation saved. No messages were sent.'
              : action === 'remove-cover'
                ? 'Cover removed.'
                : 'Cover uploaded and optimized.',
      )
      if (previewFamily) {
        const p = await fetch(`/api/v1/app/invitation?preview=1&familyId=${previewFamily}`, {
          cache: 'no-store',
        })
        if (p.ok) setPreview((await p.json()).preview)
      }
      router.refresh()
    } catch (err) {
      setError((err as Error).message || 'Unable to connect. Please refresh before retrying.')
    } finally {
      setBusy(false)
    }
  }
  async function choosePreview(id: string) {
    setPreviewFamily(id)
    setPreview(null)
    setPreviewError('')
    if (!id) return
    setPreviewBusy(true)
    try {
      const response = await fetch(`/api/v1/app/invitation?preview=1&familyId=${id}`, {
          cache: 'no-store',
        }),
        result = await response.json()
      if (!response.ok) {
        setPreviewError(result.error)
        return
      }
      setPreview(result.preview)
    } catch {
      setPreviewError('Unable to load the family preview. Please try again.')
    } finally {
      setPreviewBusy(false)
    }
  }
  const rendered = {
    ...(previewFamily
      ? preview || {
          ...data.general,
          events: [],
          familyName: data.families.find((f) => f.id === previewFamily)?.name || '',
        }
      : data.general),
    ...input,
    cover: data.cover,
  }
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
            Invitation atelier · {data.published ? 'Published' : 'Not published'}
          </p>
          <h1 className="display text-plum text-4xl sm:text-5xl">An invitation with your story</h1>
          <p className="text-ink-muted mt-3 max-w-2xl text-sm leading-relaxed">
            Bring your celebrations together in a welcome for your loved ones.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            className="btn-secondary"
            onClick={() => editor.current?.scrollIntoView({ behavior: 'smooth' })}
          >
            Edit invitation
          </button>
          <button
            className="btn-secondary"
            onClick={() => previewSection.current?.scrollIntoView({ behavior: 'smooth' })}
          >
            Preview
          </button>
          {data.published ? (
            <button
              className="btn-primary"
              onClick={() => sharing.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              Share with a family
            </button>
          ) : data.role === 'ADMIN' ? (
            <button
              disabled={busy || dirty || !canPublish(data.readiness)}
              className="btn-primary"
              onClick={() => setPublish(true)}
            >
              Publish invitation
            </button>
          ) : (
            <p className="text-ink-muted self-center text-xs">Only an Admin can publish.</p>
          )}
        </div>
      </div>
      <p className="text-ink-subtle mb-6 text-xs">
        {data.published
          ? 'Saved edits update the published invitation immediately. No messages are sent automatically.'
          : 'Saving does not publish or send invitations. Only Admins can publish.'}
      </p>
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-6 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      {error && (
        <div className="mb-6 rounded-lg bg-red-50 p-4">
          <p id="invitation-error" role="alert" className="text-sm text-red-800">
            {error}
          </p>
          <p className="mt-2 text-xs">
            If another team member edited this invitation, reload the saved content before retrying.
          </p>
          <button
            disabled={busy}
            className="text-plum mt-3 min-h-11 text-xs underline"
            onClick={() => {
              void refresh()
                .then((saved) => {
                  setInput(saved.input)
                  setError('')
                  setNotice('Saved invitation reloaded. Unsaved content was discarded.')
                })
                .catch(() => setError('Unable to refresh the invitation.'))
            }}
          >
            Reload saved invitation
          </button>
        </div>
      )}
      <section
        className="border-border bg-surface-low mb-7 rounded-xl border p-5"
        aria-label="Publication readiness"
      >
        <h2 className="display text-plum text-xl">Ready to welcome your families?</h2>
        <ul className="mt-4 grid gap-3 text-xs sm:grid-cols-3">
          {[
            { label: 'Couple names saved', ready: data.readiness.names, href: '/onboarding' },
            {
              label: 'Wedding date and city saved',
              ready: data.readiness.dateCity,
              href: '/onboarding',
            },
            {
              label: 'At least one published event',
              ready: data.readiness.publishedEvents,
              href: '/app/events',
            },
          ].map((item) => (
            <li key={item.label}>
              <span className={item.ready ? 'text-teal' : 'text-red-800'}>
                {item.ready ? '✓' : 'Required:'} {item.label}
              </span>
              {!item.ready &&
                (item.href === '/app/events' ? (
                  <Link className="text-plum mt-2 block underline" href={item.href}>
                    Publish an event in Events
                  </Link>
                ) : data.role === 'ADMIN' ? (
                  <button
                    className="text-plum mt-2 block min-h-11 underline"
                    onClick={() => setProfile(true)}
                  >
                    Complete wedding details
                  </button>
                ) : (
                  <p className="text-ink-subtle mt-2">
                    Ask an Admin to complete the wedding details.
                  </p>
                ))}
            </li>
          ))}
        </ul>
        {dirty && (
          <p className="text-ink-muted mt-4 text-xs">
            Save your content changes before publishing.
          </p>
        )}
      </section>
      <div className="grid items-start gap-6 xl:grid-cols-2">
        <form
          ref={editor}
          className="card min-w-0 scroll-mt-6 p-5 sm:p-7"
          onSubmit={(e) => {
            e.preventDefault()
            void mutate('save')
          }}
        >
          <h2 className="display text-plum text-2xl">Invitation composition</h2>
          <p className="text-ink-subtle mt-2 text-xs">
            {dirty ? 'Unsaved changes' : 'Saved content'}
          </p>
          <fieldset disabled={busy} className="mt-6 space-y-5">
            <fieldset>
              <legend className="event-label mb-3">Colour theme</legend>
              <div className="flex flex-wrap gap-3">
                {Object.entries(invitationThemes).map(([value, label]) => (
                  <label
                    key={value}
                    className="border-border flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3 text-xs"
                  >
                    <input
                      type="radio"
                      name="invitation-theme"
                      value={value}
                      checked={input.theme === value}
                      onChange={() =>
                        setInput({ ...input, theme: value as InvitationInput['theme'] })
                      }
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="event-label">
              Invitation heading
              <input
                className="event-input"
                required
                maxLength={180}
                value={input.heading}
                aria-invalid={field === 'heading'}
                onChange={(e) => setInput({ ...input, heading: e.target.value })}
              />
            </label>
            <label className="event-label">
              Welcome message
              <textarea
                className="event-input min-h-32"
                maxLength={2000}
                value={input.message}
                onChange={(e) => setInput({ ...input, message: e.target.value })}
              />
            </label>
            <div className="space-y-3">
              <h3 className="text-ink text-sm font-semibold">Cover image (optional)</h3>
              {data.cover && (
                <img
                  src={data.cover}
                  alt="Current wedding cover"
                  className="max-h-48 w-full rounded-lg object-cover"
                />
              )}
              <label className="event-label">
                Upload or replace cover
                <input
                  className="event-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) void mutate('upload-cover', file)
                    e.target.value = ''
                  }}
                />
              </label>
              <p className="text-ink-subtle text-xs">
                JPEG, PNG, or WebP up to 2 MB and 16 megapixels. Uploading or removing the cover
                saves it immediately.
              </p>
              {data.cover && (
                <button
                  className="btn-secondary text-xs"
                  type="button"
                  onClick={() => void mutate('remove-cover')}
                >
                  Remove cover
                </button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="event-label">
                Host contact name (optional)
                <input
                  className="event-input"
                  maxLength={120}
                  value={input.contactName}
                  onChange={(e) => setInput({ ...input, contactName: e.target.value })}
                />
              </label>
              <label className="event-label">
                Host contact phone (optional)
                <input
                  className="event-input"
                  type="tel"
                  maxLength={40}
                  placeholder="+919876543210"
                  value={input.contactPhone}
                  onChange={(e) => setInput({ ...input, contactPhone: e.target.value })}
                />
              </label>
            </div>
            <div className="bg-surface-low rounded-lg p-4">
              <p className="text-ink-muted text-xs">
                Couple names and wedding details come from your saved workspace. Event descriptions,
                venues, maps, and dress codes are edited in Events.
              </p>
              <Link href="/app/events" className="text-teal mt-3 inline-block text-xs underline">
                Manage events →
              </Link>
            </div>
          </fieldset>
          {busy && (
            <div className="mt-5">
              <progress className="w-full" aria-label="Saving invitation or cover" />
              <p role="status" className="text-ink-muted text-xs">
                Saving and processing…
              </p>
            </div>
          )}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button
              disabled={busy}
              className="btn-secondary"
              type="button"
              onClick={() => setInput(data.input)}
            >
              Cancel changes
            </button>
            <button
              className="btn-secondary"
              type="button"
              onClick={() => previewSection.current?.scrollIntoView({ behavior: 'smooth' })}
            >
              Preview invitation
            </button>
            <button disabled={busy || !dirty} className="btn-primary" type="submit">
              {busy ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
        <section
          ref={previewSection}
          className="min-w-0 scroll-mt-6"
          aria-label="Invitation preview"
        >
          <div className="card mb-4 p-5">
            <h2 className="display text-plum text-2xl">Guest preview</h2>
            <label className="event-label mt-4">
              Preview for family
              <select
                className="event-input"
                value={previewFamily}
                disabled={previewBusy}
                onChange={(e) => void choosePreview(e.target.value)}
              >
                <option value="">General content preview</option>
                {data.families.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                    {f.state === 'ARCHIVED' ? ' (Archived)' : ''}
                  </option>
                ))}
              </select>
            </label>
            <p className="text-ink-subtle mt-3 text-xs">
              {dirty
                ? 'Includes your unsaved content changes. Guests still see the last saved content.'
                : 'Only assigned published events appear in a family preview.'}{' '}
              This is not a shareable guest link.
            </p>
          </div>
          {previewBusy ? (
            <p role="status" className="card p-8">
              Loading family preview…
            </p>
          ) : previewError ? (
            <div className="card p-5">
              <p role="alert">{previewError}</p>
              <button
                className="btn-secondary mt-4"
                onClick={() => void choosePreview(previewFamily)}
              >
                Try again
              </button>
            </div>
          ) : (
            <GuestCard invitation={rendered} preview />
          )}
        </section>
      </div>
      <section ref={sharing} id="sharing" className="card mt-7 scroll-mt-6 p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="display text-plum text-2xl">Share with your families</h2>
            <p className="text-ink-muted mt-3 text-sm">
              Private links show only the published events assigned to each household.
            </p>
          </div>
          <Link className="btn-secondary inline-flex" href="/app/families">
            Manage families
          </Link>
        </div>
        <label className="event-label mt-5">
          Find a family
          <input
            className="event-input"
            type="search"
            value={search}
            placeholder="Family or contact name"
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        {!visible.length ? (
          <p className="text-ink-muted mt-5 text-sm">
            {data.families.length
              ? 'No matching families.'
              : 'Add a family and assign published events before sharing.'}
          </p>
        ) : (
          <ul className="mt-5 space-y-3">
            {visible.map((f) => (
              <li
                key={f.id}
                className="border-border bg-surface-low flex flex-col justify-between gap-4 rounded-lg border p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="text-ink text-sm font-semibold break-words">
                    {f.name} {f.state === 'ARCHIVED' ? '(Archived)' : ''}
                  </p>
                  <p className="text-ink-muted mt-2 text-xs break-words">{f.contactName}</p>
                  <p className="text-teal mt-2 text-xs break-words">
                    {f.events
                      .filter((e) => e.state === 'PUBLISHED')
                      .map((e) => e.name)
                      .join(' · ') || 'No published events assigned'}
                  </p>
                  {f.events.some((e) => e.state === 'DRAFT') && (
                    <p className="text-ink-subtle mt-2 text-xs">
                      Draft events are not included until published.
                    </p>
                  )}
                  <p className="text-ink-subtle mt-2 text-xs">
                    {f.linkState === 'ACTIVE'
                      ? 'Active link'
                      : f.linkState === 'REVOKED'
                        ? 'Revoked link'
                        : 'Link not generated'}
                    {f.markedSentAt ? ' · Manually marked as sent' : ''}
                  </p>
                </div>
                <button
                  className="btn-secondary shrink-0 text-sm"
                  onClick={() => setSelectedFamily(f.id)}
                >
                  Share / link options<span className="sr-only"> for {f.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {data.families.length > 50 && (
          <p className="text-ink-subtle mt-4 text-xs">
            Showing the first 50 matches. Search to find another household.
          </p>
        )}
      </section>
      {profile && (
        <InvitationDialog
          title="Complete wedding details"
          busy={busy}
          onClose={() => {
            if (!busy) setProfile(false)
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void mutate('profile')
            }}
          >
            <fieldset disabled={busy} className="space-y-5 p-5 sm:p-7">
              <p className="text-ink-muted text-sm">
                These saved details appear on your wedding invitation.
              </p>
              {(['brideName', 'groomName', 'weddingDate', 'city'] as const).map((key) => (
                <label key={key} className="event-label">
                  {
                    {
                      brideName: 'Bride’s name',
                      groomName: 'Groom’s name',
                      weddingDate: 'Wedding date',
                      city: 'Wedding city',
                    }[key]
                  }
                  <input
                    className="event-input"
                    required
                    type={key === 'weddingDate' ? 'date' : 'text'}
                    maxLength={key === 'city' ? 120 : 100}
                    value={profileInput[key]}
                    onChange={(e) => setProfileInput({ ...profileInput, [key]: e.target.value })}
                  />
                </label>
              ))}
              {error && (
                <p role="alert" className="text-sm text-red-800">
                  {error}
                </p>
              )}
            </fieldset>
            <div className="event-actions">
              <button
                disabled={busy}
                type="button"
                className="btn-secondary"
                onClick={() => setProfile(false)}
              >
                Cancel
              </button>
              <button disabled={busy} type="submit" className="btn-primary">
                {busy ? 'Saving…' : 'Save wedding details'}
              </button>
            </div>
          </form>
        </InvitationDialog>
      )}
      {publish && (
        <InvitationDialog
          title="Publish your invitation?"
          busy={busy}
          onClose={() => {
            if (!busy) setPublish(false)
          }}
        >
          <div className="space-y-4 p-5 sm:p-7">
            <p className="text-ink-muted text-sm leading-relaxed">
              Eligible families can receive private invitation links after publication. Publishing
              does not send messages or invite every family automatically.
            </p>
            <p className="text-ink-subtle text-xs">
              Only assigned published events appear. Future saved edits update the invitation guests
              see.
            </p>
            {error && (
              <p role="alert" className="text-sm text-red-800">
                {error}
              </p>
            )}
          </div>
          <div className="event-actions">
            <button disabled={busy} className="btn-secondary" onClick={() => setPublish(false)}>
              Keep editing
            </button>
            <button disabled={busy} className="btn-primary" onClick={() => void mutate('publish')}>
              {busy ? 'Publishing…' : 'Publish invitation'}
            </button>
          </div>
        </InvitationDialog>
      )}
      {selected && (
        <ShareDialog
          key={selected.id}
          familyId={selected.id}
          familyName={selected.name}
          coupleNames={`${data.general.brideName} & ${data.general.groomName}`}
          onClose={() => {
            setSelectedFamily('')
            void refresh().catch(() => setError('Unable to refresh sharing status.'))
          }}
        />
      )}
    </div>
  )
}
