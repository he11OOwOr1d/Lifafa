'use client'
import { useState } from 'react'
import { FamiliesWorkspace } from '@/components/families/families-workspace'
import type { FamilyData } from '@/lib/family-validation'
import type { ManagerRsvp } from '@/lib/rsvp-validation'
import { RsvpWorkspace } from './rsvp-workspace'
export function FamiliesHub({
  families,
  rsvp,
  initialFamilyId,
}: {
  families: FamilyData
  rsvp: ManagerRsvp
  initialFamilyId: string
}) {
  const [tab, setTab] = useState('rsvp'),
    [familyId, setFamilyId] = useState(initialFamilyId),
    [current, setCurrent] = useState(rsvp),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('')
  async function attendance(id = '') {
    setBusy(true)
    setError('')
    try {
      const response = await fetch('/api/v1/app/rsvp', { cache: 'no-store' }),
        data = await response.json()
      if (!response.ok) throw new Error(data.error || 'Unable to load responses.')
      setCurrent(data)
      setFamilyId(id)
      setTab('rsvp')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <nav aria-label="Family views" className="mb-7 flex flex-wrap gap-3">
        <button
          className={tab === 'rsvp' ? 'btn-primary' : 'btn-secondary'}
          aria-pressed={tab === 'rsvp'}
          disabled={busy}
          onClick={() => void attendance()}
        >
          Attendance & RSVP
        </button>
        {!current.readOnly && (
          <button
            className={tab === 'registry' ? 'btn-primary' : 'btn-secondary'}
            aria-pressed={tab === 'registry'}
            disabled={busy}
            onClick={() => {
              setTab('registry')
              setError('')
            }}
          >
            Family registry
          </button>
        )}
      </nav>
      {busy && (
        <p role="status" className="text-ink-muted mb-5 text-sm">
          Loading attendance…
        </p>
      )}
      {error && (
        <p role="alert" className="mb-5 text-sm text-red-800">
          {error} Please try opening Attendance & RSVP again.
        </p>
      )}
      {tab === 'rsvp' ? (
        <RsvpWorkspace
          key={`${JSON.stringify(current)}:${familyId}`}
          initialData={current}
          initialFamilyId={familyId}
        />
      ) : (
        <FamiliesWorkspace data={families} onViewRsvp={(id) => void attendance(id)} />
      )}
    </>
  )
}
