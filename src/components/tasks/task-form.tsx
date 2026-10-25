'use client'
import { useState } from 'react'
import {
  taskStatuses,
  taskPriorities,
  type TaskInput,
  type TaskMember,
  type TaskEvent,
} from '@/lib/task-validation'
export const blankTask: TaskInput = {
  title: '',
  description: '',
  category: '',
  eventId: '',
  assigneeUserId: '',
  dueDate: '',
  dueTime: '',
  priority: 'MEDIUM',
  status: 'TODO',
}
export function TaskForm({
  initial,
  members,
  events,
  timeZone,
  busy,
  editing,
  onSave,
  onClose,
  field,
}: {
  initial: TaskInput
  members: TaskMember[]
  events: TaskEvent[]
  timeZone: string
  busy: boolean
  editing: boolean
  onSave: (data: TaskInput) => void
  onClose: () => void
  field: string
}) {
  const [input, setInput] = useState(initial)
  function text(
    key: 'title' | 'category' | 'dueDate' | 'dueTime',
    label: string,
    type = 'text',
    max = 160,
  ) {
    return (
      <label className="event-label">
        {label}
        <input
          className="event-input"
          name={key}
          type={type}
          value={input[key]}
          maxLength={max}
          required={key === 'title'}
          aria-invalid={field === key}
          aria-describedby={field === key ? 'task-error' : undefined}
          onChange={(e) => setInput({ ...input, [key]: e.target.value })}
        />
      </label>
    )
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSave(input)
      }}
    >
      <fieldset disabled={busy} className="space-y-5 p-5 sm:p-7">
        <p className="bg-teal-soft text-teal rounded-lg p-4 text-xs leading-relaxed">
          Assigning a task updates your shared workspace. No emails or notifications are sent.
        </p>
        {text('title', 'Task title *')}
        {text('category', 'Category (optional)', 'text', 80)}
        <label className="event-label">
          Linked event
          <select
            className="event-input"
            value={input.eventId}
            aria-invalid={field === 'eventId'}
            onChange={(e) => setInput({ ...input, eventId: e.target.value })}
          >
            <option value="">Wedding overall</option>
            {events
              .filter((e) => e.state !== 'CANCELLED' || e.id === input.eventId)
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                  {e.state === 'CANCELLED' ? ' (Cancelled)' : ''}
                </option>
              ))}
            {input.eventId && !events.some((e) => e.id === input.eventId) && (
              <option value={input.eventId}>Unavailable event</option>
            )}
          </select>
        </label>
        <label className="event-label">
          Assignee
          <select
            className="event-input"
            value={input.assigneeUserId}
            aria-invalid={field === 'assigneeUserId'}
            onChange={(e) => setInput({ ...input, assigneeUserId: e.target.value })}
          >
            <option value="">Unassigned</option>
            {members
              .filter((m) => m.active || m.userId === input.assigneeUserId)
              .map((m) => (
                <option key={m.userId} value={m.userId}>
                  {m.name}
                  {m.active ? '' : ' (Former member)'}
                </option>
              ))}
            {input.assigneeUserId && !members.some((m) => m.userId === input.assigneeUserId) && (
              <option value={input.assigneeUserId}>Former member</option>
            )}
          </select>
        </label>
        <div>
          <div className="grid gap-4 sm:grid-cols-2">
            {text('dueDate', 'Due date (optional)', 'date')}
            {text('dueTime', 'Due time (optional)', 'time')}
          </div>
          <p className="text-ink-subtle mt-3 text-xs">
            Time zone: {timeZone}. A date without a time is due at 23:59.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="event-label">
            Priority
            <select
              className="event-input"
              value={input.priority}
              onChange={(e) =>
                setInput({ ...input, priority: e.target.value as TaskInput['priority'] })
              }
            >
              {Object.entries(taskPriorities).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="event-label">
            Status
            <select
              className="event-input"
              value={input.status}
              onChange={(e) =>
                setInput({ ...input, status: e.target.value as TaskInput['status'] })
              }
            >
              {Object.entries(taskStatuses).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="event-label">
          Notes (optional)
          <textarea
            className="event-input min-h-32"
            maxLength={3000}
            value={input.description}
            onChange={(e) => setInput({ ...input, description: e.target.value })}
          />
        </label>
      </fieldset>
      <div className="event-actions">
        <button disabled={busy} className="btn-secondary" type="button" onClick={onClose}>
          Cancel
        </button>
        <button disabled={busy} className="btn-primary" type="submit">
          {busy ? 'Saving…' : editing ? 'Save changes' : 'Create task'}
        </button>
      </div>
    </form>
  )
}
