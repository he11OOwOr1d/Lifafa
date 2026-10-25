'use client'
import Link from 'next/link'
import { useEffect, useState } from 'react'
import {
  taskSummary,
  filterTasks,
  emptyTaskFilters,
  taskDueLabel,
  assigneeLabel,
  type WeddingTask,
  type TaskMember,
} from '@/lib/task-validation'
export function TaskSummaryCard({
  tasks,
  members,
  timeZone,
  initialNow,
}: {
  tasks: WeddingTask[]
  members: TaskMember[]
  timeZone: string
  initialNow: string
}) {
  const [now, setNow] = useState(() => new Date(initialNow))
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const summary = taskSummary(tasks, timeZone, now),
    upcoming = filterTasks(tasks, { ...emptyTaskFilters }, '', now)
      .filter((t) => t.status !== 'DONE')
      .slice(0, 3)
  return (
    <section id="tasks" className="card min-w-0 p-6 xl:col-span-5">
      <h2 className="display text-plum border-border border-b pb-3 text-xl">Tasks</h2>
      {tasks.length ? (
        <>
          <div className="mt-5 grid grid-cols-3 gap-2 text-center text-xs">
            <Link href="/app/tasks?dueToday=true" className="bg-surface-low rounded-lg p-3">
              <strong className="display block text-2xl">{summary.dueToday}</strong>Due today
            </Link>
            <Link href="/app/tasks?overdue=true" className="rounded-lg bg-red-50 p-3 text-red-800">
              <strong className="display block text-2xl">{summary.overdue}</strong>Overdue
            </Link>
            <Link href="/app/tasks?status=DONE" className="bg-teal-soft text-teal rounded-lg p-3">
              <strong className="display block text-2xl">{summary.completed}</strong>Completed
            </Link>
          </div>
          {upcoming.length ? (
            <ul className="mt-4 space-y-3">
              {upcoming.map((t) => (
                <li key={t.id}>
                  <Link href="/app/tasks" className="bg-surface-low block rounded-lg p-3">
                    <p className="text-ink text-sm font-semibold break-words">{t.title}</p>
                    <p className="text-ink-muted mt-1 text-xs">
                      {taskDueLabel(t)} · {assigneeLabel(t.assigneeUserId, members)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-teal mt-5 text-sm">
              Every task is complete. Enjoy a little room to celebrate.
            </p>
          )}
        </>
      ) : (
        <>
          <h3 className="display text-plum mt-5 text-2xl">Make room for every little detail</h3>
          <p className="text-ink-muted mt-3 text-sm">
            Give responsibilities a place, from booking the venue to packing the essentials.
          </p>
        </>
      )}
      <Link href="/app/tasks" className="btn-secondary mt-5 inline-flex">
        {tasks.length ? 'View tasks' : 'Add your first task'} →
      </Link>
    </section>
  )
}
