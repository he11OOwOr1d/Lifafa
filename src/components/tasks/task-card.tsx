'use client'
import {
  taskStatuses,
  taskPriorities,
  overdue,
  taskDueLabel,
  assigneeLabel,
  type WeddingTask,
  type TaskMember,
  type TaskEvent,
  type TaskStatus,
} from '@/lib/task-validation'
export function TaskCard({
  task,
  members,
  events,
  now,
  busy,
  onOpen,
  onStatus,
  onDelete,
}: {
  task: WeddingTask
  members: TaskMember[]
  events: TaskEvent[]
  now: Date
  busy: boolean
  onOpen: () => void
  onStatus: (status: TaskStatus) => void
  onDelete: () => void
}) {
  const late = overdue(task, now),
    event = events.find((e) => e.id === task.eventId)
  return (
    <article
      className={`card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5 ${task.status === 'DONE' ? 'bg-surface-low' : ''}`}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <input
          type="checkbox"
          className="mt-1 size-5 shrink-0 accent-[#4a2835]"
          checked={task.status === 'DONE'}
          disabled={busy}
          aria-label={`${task.status === 'DONE' ? 'Reopen' : 'Complete'} ${task.title}`}
          onChange={() => onStatus(task.status === 'DONE' ? 'TODO' : 'DONE')}
        />
        <div className="min-w-0">
          <button
            className={`text-ink text-left text-sm font-semibold break-words ${task.status === 'DONE' ? 'line-through' : ''}`}
            disabled={busy}
            onClick={onOpen}
          >
            {task.title}
          </button>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2 py-1 text-[10px] font-semibold ${task.priority === 'HIGH' ? 'bg-red-50 text-red-800' : 'bg-surface-low text-ink-muted'}`}
            >
              {taskPriorities[task.priority]} priority
            </span>
            {task.category && (
              <span className="bg-teal-soft text-teal rounded-full px-2 py-1 text-[10px] break-words">
                {task.category}
              </span>
            )}
          </div>
          <p className={`mt-2 text-xs ${late ? 'text-red-800' : 'text-ink-muted'}`}>
            {taskDueLabel(task)}
            {late ? ' · Overdue' : ''}
          </p>
          <p className="text-ink-subtle mt-2 text-xs break-words">
            {task.eventId
              ? `${event?.name || 'Unavailable event'}${event?.state === 'CANCELLED' ? ' (Cancelled)' : ''}`
              : 'Wedding overall'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <label className="sr-only" htmlFor={`status-${task.id}`}>
          Status for {task.title}
        </label>
        <select
          id={`status-${task.id}`}
          className="bg-teal-soft text-teal min-h-11 max-w-36 rounded-md px-2 text-xs"
          value={task.status}
          disabled={busy}
          onChange={(e) => onStatus(e.target.value as TaskStatus)}
        >
          {Object.entries(taskStatuses).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <span className="text-ink-muted max-w-40 text-xs break-words">
          {assigneeLabel(task.assigneeUserId, members)}
        </span>
        <button
          className="text-ink-subtle min-h-11 px-2 text-xs underline"
          disabled={busy}
          aria-label={`Delete ${task.title}`}
          onClick={onDelete}
        >
          Delete
        </button>
      </div>
    </article>
  )
}
