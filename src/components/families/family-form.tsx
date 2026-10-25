'use client'
import { useState } from 'react'
import type { FamilyInput, FamilyEvent } from '@/lib/family-validation'
export const blankFamily: FamilyInput = {
  familyName: '',
  contactName: '',
  phone: '',
  email: '',
  tags: [],
  notes: '',
  eventIds: [],
}
export function FamilyForm({
  initial,
  events,
  busy,
  editing,
  field,
  onSave,
  onClose,
}: {
  initial: FamilyInput
  events: FamilyEvent[]
  busy: boolean
  editing: boolean
  field: string
  onSave: (input: FamilyInput) => void
  onClose: () => void
}) {
  const [input, setInput] = useState(initial),
    [tags, setTags] = useState(initial.tags.join(', '))
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSave({
          ...input,
          tags: tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        })
      }}
    >
      <fieldset disabled={busy} className="space-y-5 p-5 sm:p-7">
        <p className="bg-teal-soft text-teal rounded-lg p-4 text-xs leading-relaxed">
          Saving creates a household record. It does not send an invitation or count the contact
          person as attending.
        </p>
        {(
          [
            { key: 'familyName', label: 'Family/salutation name *', max: 160 },
            { key: 'contactName', label: 'Contact person *', max: 120 },
            { key: 'phone', label: 'Phone with country calling code *', max: 40 },
            { key: 'email', label: 'Email (optional)', max: 254 },
          ] as const
        ).map((f) => (
          <label key={f.key} className="event-label">
            {f.label}
            <input
              className="event-input"
              type={f.key === 'email' ? 'email' : f.key === 'phone' ? 'tel' : 'text'}
              required={f.key !== 'email'}
              placeholder={f.key === 'phone' ? '+919876543210' : undefined}
              maxLength={f.max}
              value={input[f.key]}
              aria-invalid={field === f.key}
              onChange={(e) => setInput({ ...input, [f.key]: e.target.value })}
            />
          </label>
        ))}
        <label className="event-label">
          Tags (comma separated)
          <input
            className="event-input"
            maxLength={500}
            value={tags}
            placeholder="Bride’s side, Relatives"
            aria-invalid={field === 'tags'}
            onChange={(e) => setTags(e.target.value)}
          />
        </label>
        <fieldset className="space-y-3">
          <legend className="display text-plum mb-3 text-xl">Invited events</legend>
          {events.length ? (
            events.map((event) => {
              const checked = input.eventIds.includes(event.id),
                cancelled = event.state === 'CANCELLED'
              return (
                <label
                  key={event.id}
                  className="border-border bg-surface-low flex min-h-11 items-start gap-3 rounded-lg border p-3 text-sm"
                >
                  <input
                    type="checkbox"
                    className="mt-1 size-4 shrink-0"
                    disabled={cancelled || busy}
                    checked={checked}
                    onChange={(e) =>
                      setInput({
                        ...input,
                        eventIds: e.target.checked
                          ? [...input.eventIds, event.id]
                          : input.eventIds.filter((id) => id !== event.id),
                      })
                    }
                  />
                  <span className="min-w-0 break-words">
                    {event.name}
                    <span className="text-ink-subtle mt-1 block text-xs">
                      {cancelled
                        ? 'Cancelled — cannot be newly assigned'
                        : event.state === 'DRAFT'
                          ? 'Draft — publish before sharing'
                          : 'Published'}
                    </span>
                  </span>
                </label>
              )
            })
          ) : (
            <p className="text-ink-muted text-sm">
              No events yet. Add them in Events, then assign this family.
            </p>
          )}
          <p className="text-ink-subtle text-xs">
            {input.eventIds.length
              ? 'Draft events can be selected for planning; publish them before sharing.'
              : 'Assign an event before sharing. You can save this family now.'}
          </p>
        </fieldset>
        <label className="event-label">
          Internal notes (team only)
          <textarea
            className="event-input min-h-28"
            maxLength={2000}
            value={input.notes}
            onChange={(e) => setInput({ ...input, notes: e.target.value })}
          />
        </label>
        <p className="text-ink-subtle text-xs">Notes are visible only to your planning team.</p>
      </fieldset>
      <div className="event-actions">
        <button disabled={busy} className="btn-secondary" type="button" onClick={onClose}>
          Cancel
        </button>
        <button disabled={busy} className="btn-primary" type="submit">
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Add family'}
        </button>
      </div>
    </form>
  )
}
