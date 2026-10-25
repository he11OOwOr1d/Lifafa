'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { TaskDialog } from './task-dialog'
import { TaskForm, blankTask } from './task-form'
import { TaskCard } from './task-card'
import {
  emptyTaskFilters,
  filterTasks,
  overdue,
  taskSummary,
  taskStatuses,
  taskPriorities,
  taskDueLabel,
  assigneeLabel,
  type TaskInput,
  type WeddingTask,
  type TaskMember,
  type TaskEvent,
  type TaskStatus,
  type TaskFilters,
} from '@/lib/task-validation'
export function TasksWorkspace({
  tasks,
  members,
  events,
  timeZone,
  userId,
  initialNow,
  initialFilters = emptyTaskFilters,
}: {
  tasks: WeddingTask[]
  members: TaskMember[]
  events: TaskEvent[]
  timeZone: string
  userId: string
  initialNow: string
  initialFilters?: TaskFilters
}) {
  const router = useRouter()
  const [now, setNow] = useState(() => new Date(initialNow))
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const [filters, setFilters] = useState(initialFilters),
    [limit, setLimit] = useState(30)
  const [panel, setPanel] = useState<'create' | 'edit' | 'details' | 'delete' | null>(null),
    [selected, setSelected] = useState<WeddingTask | null>(null),
    [createId, setCreateId] = useState('')
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [field, setField] = useState(''),
    [notice, setNotice] = useState('')
  useEffect(() => {
    if (error) document.getElementById('task-error')?.scrollIntoView?.({ block: 'center' })
  }, [error])
  function open(kind: NonNullable<typeof panel>, task?: WeddingTask) {
    setSelected(task ?? null)
    setPanel(kind)
    setError('')
    setField('')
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
  function changeFilters(patch: Partial<TaskFilters>) {
    setFilters({ ...filters, ...patch })
    setLimit(30)
  }
  async function mutate(
    action: 'save' | 'status' | 'delete',
    task: WeddingTask | null,
    data: Partial<TaskInput> = {},
  ) {
    if (busy) return
    setBusy(true)
    setError('')
    setField('')
    try {
      const response = await fetch(
        `/api/v1/app/tasks${task ? `/${task.id}` : ''}${action === 'status' ? '/status' : ''}`,
        {
          method: action === 'delete' ? 'DELETE' : action === 'status' || !task ? 'POST' : 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, id: createId, version: task?.version }),
        },
      )
      const result = await response.json()
      if (!response.ok) {
        setError(result.error || 'Unable to update this task.')
        setField(result.field || '')
        if (response.status === 409 || response.status === 404) router.refresh()
        return
      }
      setPanel(null)
      setNotice(
        action === 'delete'
          ? 'Task deleted.'
          : action === 'status'
            ? data.status === 'DONE'
              ? 'Task completed.'
              : 'Task status updated.'
            : 'Task saved. No notifications were sent.',
      )
      router.refresh()
    } catch {
      setError('Unable to connect. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const summary = taskSummary(tasks, timeZone, now),
    filtered = filterTasks(tasks, filters, userId, now, timeZone),
    visible = filtered.slice(0, limit)
  const groups = [
    { label: 'Overdue', rows: visible.filter((t) => overdue(t, now)), color: 'text-red-800' },
    {
      label: 'Upcoming & in progress',
      rows: visible.filter((t) => t.status !== 'DONE' && !overdue(t, now)),
      color: 'text-plum',
    },
    {
      label: 'Completed tasks',
      rows: visible.filter((t) => t.status === 'DONE'),
      color: 'text-teal',
    },
  ]
  const applied = Object.entries(filters).filter(([, v]) => Boolean(v))
  function filterSelect(
    key: 'status' | 'priority' | 'eventId' | 'assignee',
    label: string,
    options: { value: string; label: string }[],
  ) {
    return (
      <label className="event-label">
        {label}
        <select
          className="event-input"
          value={filters[key]}
          onChange={(e) => changeFilters({ [key]: e.target.value })}
        >
          <option value="">All {label.toLowerCase()}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="text-teal mb-3 text-xs font-semibold tracking-widest uppercase">
            Workspace responsibilities
          </p>
          <h1 className="display text-plum text-4xl sm:text-5xl">Every little detail, together</h1>
          <p className="text-ink-muted mt-3 text-sm">
            Keep responsibilities clear and your celebration moving.
          </p>
        </div>
        <button disabled={busy} className="btn-primary" onClick={() => open('create')}>
          ＋ Add task
        </button>
      </div>
      <p className="text-ink-subtle mb-6 text-xs">Time zone: {timeZone}</p>
      {notice && (
        <p role="status" className="bg-teal-soft text-teal mb-5 rounded-lg p-4 text-sm">
          {notice}
        </p>
      )}
      {error && !panel && (
        <p
          id="task-error"
          role="alert"
          className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      <div className="mb-6 flex flex-wrap items-center gap-3 text-xs">
        <span className="bg-surface-low rounded-full px-3 py-2">{summary.open} Open</span>
        <span className="rounded-full bg-red-50 px-3 py-2 text-red-800">
          {summary.overdue} Overdue
        </span>
        <span className="bg-teal-soft text-teal rounded-full px-3 py-2">
          {summary.completed} Completed
        </span>
        <button
          aria-pressed={filters.overdueOnly}
          className="btn-secondary text-xs"
          onClick={() => changeFilters({ overdueOnly: !filters.overdueOnly })}
        >
          Overdue only
        </button>
        <button
          aria-pressed={filters.mine}
          className="btn-secondary text-xs"
          onClick={() => changeFilters({ mine: !filters.mine })}
        >
          Assigned to me
        </button>
      </div>
      <section className="card mb-7 space-y-4 p-4 sm:p-5" aria-label="Task filters">
        <label className="event-label">
          <span className="sr-only">Search tasks</span>
          <input
            type="search"
            className="event-input"
            placeholder="Search by task title"
            value={filters.search}
            onChange={(e) => changeFilters({ search: e.target.value })}
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {filterSelect(
            'status',
            'Statuses',
            Object.entries(taskStatuses).map(([value, label]) => ({ value, label })),
          )}
          {filterSelect('assignee', 'Assignees', [
            { value: 'none', label: 'Unassigned' },
            ...members.map((m) => ({
              value: m.userId,
              label: `${m.name}${m.active ? '' : ' (Former member)'}`,
            })),
          ])}
          {filterSelect('eventId', 'Events', [
            { value: 'none', label: 'Wedding overall' },
            ...events.map((e) => ({
              value: e.id,
              label: `${e.name}${e.state === 'CANCELLED' ? ' (Cancelled)' : ''}`,
            })),
          ])}
          {filterSelect(
            'priority',
            'Priorities',
            Object.entries(taskPriorities).map(([value, label]) => ({ value, label })),
          )}
        </div>
        {applied.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-ink-muted text-xs">
              Active filters:{' '}
              {applied
                .map(([key, value]) =>
                  key === 'search'
                    ? `Title: ${value}`
                    : key === 'mine'
                      ? 'Assigned to me'
                      : key === 'overdueOnly'
                        ? 'Overdue'
                        : key === 'dueToday'
                          ? 'Due today'
                          : key === 'assignee'
                            ? assigneeLabel(String(value), members)
                            : key === 'eventId'
                              ? value === 'none'
                                ? 'Wedding overall'
                                : events.find((e) => e.id === value)?.name || 'Event'
                              : key === 'status'
                                ? taskStatuses[value as TaskStatus]
                                : taskPriorities[value as keyof typeof taskPriorities],
                )
                .join(' · ')}
            </p>
            <button
              className="text-plum min-h-11 text-xs font-semibold underline"
              onClick={() => {
                setFilters(emptyTaskFilters)
                setLimit(30)
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
      {!tasks.length ? (
        <section className="card px-5 py-16 text-center">
          <span
            aria-hidden="true"
            className="bg-plum-soft text-plum mx-auto mb-6 flex size-16 items-center justify-center rounded-xl text-3xl"
          >
            ✓
          </span>
          <h2 className="display text-plum text-3xl">Make room for every little detail</h2>
          <p className="text-ink-muted mx-auto mt-4 max-w-lg text-sm leading-relaxed">
            From booking the venue to packing the wedding essentials, give every task a place.
          </p>
          <button className="btn-primary mt-7" onClick={() => open('create')}>
            ＋ Add your first task
          </button>
        </section>
      ) : !filtered.length ? (
        <div className="card p-10 text-center">
          <h2 className="display text-plum text-2xl">No matching tasks</h2>
          <p className="text-ink-muted mt-3 text-sm">Try another search or clear your filters.</p>
          <button className="btn-secondary mt-5" onClick={() => setFilters(emptyTaskFilters)}>
            Clear filters
          </button>
        </div>
      ) : (
        <>
          <p className="text-ink-subtle mb-4 text-xs">
            Showing {visible.length} of {filtered.length} tasks · Sorted by due date
          </p>
          <div className="space-y-7">
            {groups
              .filter((g) => g.rows.length)
              .map((g) => (
                <section key={g.label} aria-label={g.label}>
                  <h2 className={`display mb-3 text-2xl ${g.color}`}>
                    {g.label} <span className="font-sans text-xs">{g.rows.length}</span>
                  </h2>
                  <div className="space-y-3">
                    {g.rows.map((task) => (
                      <TaskCard
                        key={task.id}
                        task={task}
                        members={members}
                        events={events}
                        now={now}
                        busy={busy}
                        onOpen={() => open('details', task)}
                        onStatus={(status) => void mutate('status', task, { status })}
                        onDelete={() => open('delete', task)}
                      />
                    ))}
                  </div>
                </section>
              ))}
          </div>
          {filtered.length > limit && (
            <button className="btn-secondary mt-6" onClick={() => setLimit(limit + 30)}>
              Show more tasks
            </button>
          )}
        </>
      )}
      {panel && (
        <TaskDialog
          title={
            panel === 'create'
              ? 'Add new task'
              : panel === 'edit'
                ? 'Edit task'
                : panel === 'delete'
                  ? 'Delete this task?'
                  : selected?.title || 'Task details'
          }
          drawer={panel === 'create' || panel === 'edit'}
          busy={busy}
          onClose={close}
        >
          {error && (
            <p
              id="task-error"
              role="alert"
              className="mx-5 mt-5 rounded-lg bg-red-50 p-4 text-sm text-red-800"
            >
              {error}
            </p>
          )}
          {panel === 'create' || panel === 'edit' ? (
            <TaskForm
              key={`${panel}-${selected?.id || createId}`}
              initial={selected ?? blankTask}
              members={members}
              events={events}
              timeZone={timeZone}
              busy={busy}
              editing={panel === 'edit'}
              onSave={(data) => void mutate('save', selected, data)}
              onClose={close}
              field={field}
            />
          ) : panel === 'details' && selected ? (
            <>
              <div className="space-y-6 p-5 sm:p-7">
                <div className="flex flex-wrap gap-3">
                  <span className="bg-teal-soft text-teal rounded-full px-3 py-1 text-xs">
                    {taskStatuses[selected.status]}
                  </span>
                  <span className="bg-surface-low rounded-full px-3 py-1 text-xs">
                    {taskPriorities[selected.priority]} priority
                  </span>
                </div>
                <dl className="grid gap-5 text-sm sm:grid-cols-2">
                  {[
                    ['Assignee', assigneeLabel(selected.assigneeUserId, members)],
                    [
                      'Linked event',
                      selected.eventId
                        ? events.find((e) => e.id === selected.eventId)?.name || 'Unavailable event'
                        : 'Wedding overall',
                    ],
                    ['Category', selected.category || 'No category'],
                    [
                      'Due date',
                      `${taskDueLabel(selected)}${overdue(selected, now) ? ' · Overdue' : ''}`,
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-ink-subtle text-xs uppercase">{label}</dt>
                      <dd className="mt-2 break-words">{value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="text-ink-subtle text-xs">Time zone: {timeZone}</p>
                <div>
                  <h3 className="display text-plum text-xl">Notes</h3>
                  <p className="text-ink-muted mt-3 text-sm break-words whitespace-pre-wrap">
                    {selected.description || 'No notes added yet.'}
                  </p>
                </div>
                {selected.completedAt && (
                  <p className="text-teal text-xs">
                    Completed{' '}
                    {new Intl.DateTimeFormat('en-IN', {
                      timeZone,
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    }).format(new Date(selected.completedAt))}
                  </p>
                )}
                <label className="event-label">
                  Task status
                  <select
                    className="event-input"
                    disabled={busy}
                    value={selected.status}
                    onChange={(e) =>
                      void mutate('status', selected, { status: e.target.value as TaskStatus })
                    }
                  >
                    {Object.entries(taskStatuses).map(([v, l]) => (
                      <option key={v} value={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="event-actions">
                <button
                  disabled={busy}
                  className="min-h-11 px-3 text-sm text-red-800 underline"
                  onClick={() => open('delete', selected)}
                >
                  Delete task
                </button>
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Done
                </button>
                <button
                  disabled={busy}
                  className="btn-primary"
                  onClick={() => open('edit', selected)}
                >
                  Edit task
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="space-y-4 p-5 sm:p-7">
                <p className="text-ink-muted text-sm leading-relaxed">
                  Deleting “{selected?.title}” permanently removes it from the wedding workspace for
                  everyone.
                </p>
                <p className="text-ink-subtle text-xs">This cannot be undone.</p>
              </div>
              <div className="event-actions">
                <button disabled={busy} className="btn-secondary" onClick={close}>
                  Keep task
                </button>
                <button
                  disabled={busy}
                  className="min-h-11 rounded-lg bg-red-800 px-5 text-sm font-semibold text-white"
                  onClick={() => void mutate('delete', selected)}
                >
                  {busy ? 'Deleting…' : 'Delete task'}
                </button>
              </div>
            </>
          )}
        </TaskDialog>
      )}
    </div>
  )
}
