'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FamilyDialog } from './family-dialog'
import { FamilyForm, blankFamily } from './family-form'
import { FamilyList, FamilyEvents } from './family-list'
import { FamilyImport, downloadCsv } from './family-import'
import {
  emptyFamilyFilters,
  filterFamilies,
  familySummary,
  type FamilyData,
  type Family,
  type FamilyInput,
  type FamilyMatch,
} from '@/lib/family-validation'
export function FamiliesWorkspace({
  data,
  onViewRsvp,
}: {
  data: FamilyData
  onViewRsvp?: (familyId: string) => void
}) {
  const router = useRouter(),
    [panel, setPanel] = useState<
      'create' | 'edit' | 'details' | 'duplicate' | 'state' | 'import' | 'export' | null
    >(null),
    [selected, setSelected] = useState<Family | null>(null),
    [pending, setPending] = useState<FamilyInput>(blankFamily),
    [matches, setMatches] = useState<FamilyMatch[]>([]),
    [review, setReview] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [field, setField] = useState(''),
    [notice, setNotice] = useState(''),
    [requestKey, setRequestKey] = useState(''),
    [createId, setCreateId] = useState(''),
    [filters, setFilters] = useState(emptyFamilyFilters),
    [limit, setLimit] = useState(30),
    [exportScope, setExportScope] = useState('active')
  useEffect(() => {
    if (error) document.getElementById('family-error')?.scrollIntoView?.({ block: 'center' })
  }, [error])
  function open(kind: NonNullable<typeof panel>, family?: Family) {
    setPanel(kind)
    setSelected(family ?? null)
    setPending(family ?? blankFamily)
    setError('')
    setField('')
    setMatches([])
    setReview('')
    setRequestKey(crypto.randomUUID())
    if (kind === 'create')
      setCreateId(
        Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
          b.toString(16).padStart(2, '0'),
        ).join(''),
      )
  }
  function close() {
    if (!busy) {
      setPanel(null)
      setError('')
    }
  }
  async function save(input: FamilyInput, allowDuplicate = false, changeState = false) {
    if (busy) return
    setPending(input)
    setBusy(true)
    setError('')
    setField('')
    try {
      const response = await fetch(
          `/api/v1/app/families${selected ? `/${selected.id}` : ''}${changeState ? '/archive' : ''}`,
          {
            method: changeState || !selected ? 'POST' : 'PATCH',
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': requestKey,
              ...(selected ? { 'If-Match': `"${selected.version}"` } : {}),
            },
            body: JSON.stringify(
              changeState
                ? { state: selected?.state === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE' }
                : { ...input, id: createId, allowDuplicate },
            ),
          },
        ),
        result = await response.json()
      if (!response.ok) {
        if (result.duplicates?.length) {
          setMatches(result.duplicates)
          setPanel('duplicate')
          return
        }
        setError(result.error || 'Unable to save this family.')
        setField(result.field || '')
        if (response.status === 409 || response.status === 404) router.refresh()
        return
      }
      setPanel(null)
      setNotice(
        changeState
          ? selected?.state === 'ACTIVE'
            ? 'Family archived. Its details and event assignments are retained.'
            : 'Family restored to active planning.'
          : 'Family saved. No invitation was sent and no attendance was recorded.',
      )
      router.refresh()
    } catch {
      setError('Unable to connect. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  async function exportFile() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const p = new URLSearchParams({
        scope: exportScope === 'active' ? 'active' : 'filtered',
        ...filters,
        unassigned: String(filters.unassigned),
      })
      const response = await fetch(`/api/v1/app/families/export?${p}`)
      if (!response.ok) {
        setError((await response.json()).error)
        return
      }
      downloadCsv(await response.text(), 'lifafa-families.csv')
      setPanel(null)
    } catch {
      setError('Unable to export. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const summary = familySummary(data.families),
    filtered = filterFamilies(data.families, filters),
    visible = filtered.slice(0, limit),
    tags = Array.from(new Set(data.families.flatMap((f) => f.tags))).sort(),
    changed =
      filters.search ||
      filters.eventId ||
      filters.tag ||
      filters.state !== 'ACTIVE' ||
      filters.unassigned
  const update = (patch: Partial<typeof filters>) => {
    setFilters({ ...filters, ...patch })
    setLimit(30)
  }
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
            Family registry
          </p>
          <h1 className="display text-plum text-4xl sm:text-5xl">Bring your families together</h1>
          <p className="text-ink-muted mt-3 max-w-2xl text-sm leading-relaxed">
            Keep every household, contact, and celebration in one shared place.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          {data.role === 'ADMIN' && (
            <button disabled={busy} className="btn-secondary" onClick={() => open('export')}>
              Export CSV
            </button>
          )}
          <button disabled={busy} className="btn-secondary" onClick={() => open('import')}>
            Import CSV
          </button>
          <button disabled={busy} className="btn-primary" onClick={() => open('create')}>
            ＋ Add family
          </button>
        </div>
      </div>
      <p className="text-ink-subtle mb-6 text-xs">
        Creating a family record does not send invitations or confirm attendance.
      </p>
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-5 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      <dl className="mb-7 grid gap-4 sm:grid-cols-3">
        {[
          ['Active families', summary.active],
          ['Archived families', summary.archived],
          ['Active families without events', summary.unassigned],
        ].map(([label, value]) => (
          <div key={label} className="card p-5">
            <dt className="text-ink-subtle text-xs uppercase">{label}</dt>
            <dd className="display text-plum mt-3 text-3xl">{value}</dd>
          </div>
        ))}
      </dl>
      {!data.families.length ? (
        <section className="card px-5 py-16 text-center">
          <span
            aria-hidden="true"
            className="bg-plum-soft text-plum mx-auto mb-6 flex size-16 items-center justify-center rounded-xl text-3xl"
          >
            ❧
          </span>
          <h2 className="display text-plum text-3xl">Every celebration begins with your people</h2>
          <p className="text-ink-muted mx-auto mt-4 max-w-lg text-sm leading-relaxed">
            Add the households you’re inviting, then choose which celebrations they’ll join.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <button disabled={busy} className="btn-primary" onClick={() => open('create')}>
              Add your first family
            </button>
            <button disabled={busy} className="btn-secondary" onClick={() => open('import')}>
              Import from CSV
            </button>
          </div>
        </section>
      ) : (
        <>
          <section
            className="card mb-6 grid items-end gap-4 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-4"
            aria-label="Family filters"
          >
            <label className="event-label">
              Search families
              <input
                type="search"
                className="event-input"
                placeholder="Family, contact, phone, or email"
                value={filters.search}
                onChange={(e) => update({ search: e.target.value })}
              />
            </label>
            <label className="event-label">
              Assigned event filter
              <select
                className="event-input"
                value={filters.eventId}
                onChange={(e) => update({ eventId: e.target.value })}
              >
                <option value="">All events</option>
                {data.events.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                    {e.state === 'DRAFT'
                      ? ' (Draft)'
                      : e.state === 'CANCELLED'
                        ? ' (Cancelled)'
                        : ''}
                  </option>
                ))}
              </select>
            </label>
            <label className="event-label">
              Tag filter
              <select
                className="event-input"
                value={filters.tag}
                onChange={(e) => update({ tag: e.target.value })}
              >
                <option value="">All tags</option>
                {tags.map((tag) => (
                  <option key={tag} value={tag}>
                    {tag}
                  </option>
                ))}
              </select>
            </label>
            <label className="event-label">
              Family status filter
              <select
                className="event-input"
                value={filters.state}
                onChange={(e) => update({ state: e.target.value })}
              >
                <option value="ACTIVE">Active</option>
                <option value="ARCHIVED">Archived</option>
                <option value="">All families</option>
              </select>
            </label>
            <button
              className="btn-secondary text-xs"
              aria-pressed={filters.unassigned}
              onClick={() => update({ unassigned: !filters.unassigned })}
            >
              No events assigned
            </button>
            {changed && (
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2 xl:col-span-3">
                <p className="text-ink-muted text-xs">
                  Active filters:{' '}
                  {[
                    filters.search ? `Search: ${filters.search}` : '',
                    data.events.find((e) => e.id === filters.eventId)?.name,
                    filters.tag,
                    filters.state === 'ARCHIVED'
                      ? 'Archived'
                      : !filters.state
                        ? 'All families'
                        : '',
                    filters.unassigned ? 'No events assigned' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <button
                  className="text-plum min-h-11 text-xs font-semibold underline"
                  onClick={() => {
                    setFilters(emptyFamilyFilters)
                    setLimit(30)
                  }}
                >
                  Clear filters
                </button>
              </div>
            )}
          </section>
          <p className="text-ink-subtle mb-4 text-xs">
            Showing {visible.length} of {filtered.length} families · Recently updated first
          </p>
          {!visible.length ? (
            <div className="card p-10 text-center">
              <h2 className="display text-plum text-2xl">No matching families</h2>
              <button className="btn-secondary mt-5" onClick={() => setFilters(emptyFamilyFilters)}>
                Clear filters
              </button>
            </div>
          ) : (
            <FamilyList
              families={visible}
              events={data.events}
              busy={busy}
              onDetails={(f) => open('details', f)}
              onEdit={(f) => open('edit', f)}
            />
          )}{' '}
          {filtered.length > limit && (
            <button className="btn-secondary mt-5" onClick={() => setLimit(limit + 30)}>
              Show more families
            </button>
          )}
        </>
      )}
      {panel && (
        <FamilyDialog
          title={
            panel === 'create'
              ? 'Add new family'
              : panel === 'edit'
                ? 'Edit family'
                : panel === 'duplicate'
                  ? 'Possible duplicate household'
                  : panel === 'state'
                    ? selected?.state === 'ACTIVE'
                      ? 'Archive this family?'
                      : 'Restore this family?'
                    : panel === 'import'
                      ? 'Import families from CSV'
                      : panel === 'export'
                        ? 'Export family contacts'
                        : selected?.familyName || 'Family details'
          }
          drawer={panel === 'create' || panel === 'edit'}
          wide={panel === 'import'}
          busy={busy}
          onClose={close}
        >
          {error && (
            <p
              id="family-error"
              role="alert"
              className="mx-5 mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {panel === 'create' || panel === 'edit' ? (
            <FamilyForm
              key={`${panel}-${selected?.id || createId}`}
              initial={pending}
              events={data.events}
              busy={busy}
              editing={panel === 'edit'}
              field={field}
              onSave={(input) => void save(input)}
              onClose={close}
            />
          ) : panel === 'duplicate' ? (
            <>
              <div className="space-y-4 p-5 sm:p-7">
                <p className="text-ink-muted text-sm">
                  The phone or email matches existing households. Shared contact details may be
                  intentional. Records are never automatically merged or overwritten.
                </p>
                {matches.map((m) => (
                  <div key={m.id} className="border-border bg-surface-low rounded-lg border p-4">
                    <p className="font-semibold break-words">{m.familyName}</p>
                    <p className="text-ink-muted mt-2 text-xs break-words">
                      {m.contactName} · {m.phone} · {m.email || 'No email'}
                    </p>
                    <button
                      disabled={busy}
                      className="text-plum min-h-11 text-xs underline"
                      onClick={() => setReview(review === m.id ? '' : m.id)}
                    >
                      Review existing record<span className="sr-only"> {m.familyName}</span>
                    </button>
                    {review === m.id && (
                      <div className="border-border mt-2 border-t pt-3">
                        <p className="text-ink-muted mb-3 text-xs">
                          This is the existing record. Saving separately will not change it.
                        </p>
                        {data.families.find((f) => f.id === m.id) ? (
                          <FamilyEvents
                            family={data.families.find((f) => f.id === m.id)!}
                            events={data.events}
                          />
                        ) : (
                          <p className="text-xs">
                            Refresh the families list to view its latest details.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <div className="event-actions">
                <button
                  disabled={busy}
                  className="btn-secondary"
                  onClick={() => setPanel(selected ? 'edit' : 'create')}
                >
                  Go back and review
                </button>
                <button
                  disabled={busy}
                  className="btn-primary"
                  onClick={() => void save(pending, true)}
                >
                  {busy ? 'Saving…' : 'Save as separate family'}
                </button>
              </div>
            </>
          ) : panel === 'import' ? (
            <FamilyImport busy={busy} setBusy={setBusy} onClose={close} />
          ) : panel === 'export' ? (
            <>
              <div className="space-y-5 p-5 sm:p-7">
                <p className="text-ink-muted text-sm">
                  Download family contacts, tags, assigned event names, and status. Internal notes
                  and private invitation credentials are excluded.
                </p>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="radio"
                    name="export-scope"
                    checked={exportScope === 'active'}
                    onChange={() => setExportScope('active')}
                  />
                  All active families ({summary.active})
                </label>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    type="radio"
                    name="export-scope"
                    checked={exportScope === 'filtered'}
                    onChange={() => setExportScope('filtered')}
                  />
                  Current filtered list ({filtered.length})
                </label>
              </div>
              <div className="event-actions">
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Cancel
                </button>
                <button disabled={busy} className="btn-primary" onClick={() => void exportFile()}>
                  {busy ? 'Preparing…' : 'Download CSV'}
                </button>
              </div>
            </>
          ) : panel === 'details' && selected ? (
            <>
              <div className="space-y-5 p-5 sm:p-7">
                <span className="bg-teal-soft text-teal inline-block rounded-full px-3 py-1 text-xs">
                  {selected.state === 'ACTIVE' ? 'Active' : 'Archived'}
                </span>
                <dl className="grid gap-5 text-sm sm:grid-cols-2">
                  {[
                    ['Contact person', selected.contactName],
                    ['Phone', selected.phone],
                    ['Email', selected.email || 'Not provided'],
                    ['Tags', selected.tags.join(' · ') || 'No tags'],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-ink-subtle text-xs uppercase">{label}</dt>
                      <dd className="mt-2 break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                <h3 className="display text-plum text-xl">Assigned events</h3>
                <FamilyEvents family={selected} events={data.events} />
                {onViewRsvp ? (
                  <button className="btn-secondary mt-4" onClick={() => onViewRsvp(selected.id)}>
                    View family RSVP
                  </button>
                ) : (
                  <Link
                    className="btn-secondary mt-4"
                    href={`/app/families?familyId=${selected.id}`}
                  >
                    View family RSVP
                  </Link>
                )}
                <div>
                  <h3 className="display text-plum text-xl">Internal notes</h3>
                  <p className="text-ink-muted mt-3 text-sm break-words whitespace-pre-wrap">
                    {selected.notes || 'No internal notes.'}
                  </p>
                </div>
                <p className="bg-teal-soft text-teal rounded-lg p-4 text-xs">
                  Private invitation sharing and family RSVP are available. Family counts are not
                  attendance counts.
                </p>
              </div>
              <div className="event-actions">
                <button
                  disabled={busy}
                  className="btn-secondary"
                  onClick={() => open('state', selected)}
                >
                  {selected.state === 'ACTIVE' ? 'Archive family' : 'Restore family'}
                </button>
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Done
                </button>
                <Link
                  className="btn-secondary inline-flex items-center"
                  href={`/app/invitation?familyId=${selected.id}`}
                >
                  Share invitation
                </Link>
                {selected.state === 'ACTIVE' && (
                  <button
                    disabled={busy}
                    className="btn-primary"
                    onClick={() => open('edit', selected)}
                  >
                    Edit family
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4 p-5 sm:p-7">
                <p className="text-ink-muted text-sm leading-relaxed">
                  {selected?.state === 'ACTIVE'
                    ? `Archiving “${selected.familyName}” keeps its details and event assignments while removing it from the active planning list. You can restore it later.`
                    : `Restore “${selected?.familyName}” to the active planning list with its saved details and event assignments.`}
                </p>
              </div>
              <div className="event-actions">
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  {selected?.state === 'ACTIVE' ? 'Keep active' : 'Cancel'}
                </button>
                <button
                  disabled={busy}
                  className="btn-primary"
                  onClick={() => void save(selected!, false, true)}
                >
                  {busy
                    ? 'Saving…'
                    : selected?.state === 'ACTIVE'
                      ? 'Archive family'
                      : 'Restore family'}
                </button>
              </div>
            </>
          )}
        </FamilyDialog>
      )}
    </div>
  )
}
