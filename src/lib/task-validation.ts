import { localInstant } from '@/lib/event-validation'
export const taskStatuses = { TODO: 'To do', DOING: 'In progress', DONE: 'Done' } as const
export const taskPriorities = { LOW: 'Low', MEDIUM: 'Medium', HIGH: 'High' } as const
export type TaskStatus = keyof typeof taskStatuses
export type TaskPriority = keyof typeof taskPriorities
export type TaskInput = {
  title: string
  description: string
  category: string
  eventId: string
  assigneeUserId: string
  dueDate: string
  dueTime: string
  priority: TaskPriority
  status: TaskStatus
}
export type WeddingTask = TaskInput & {
  id: string
  version: number
  dueAt: string | null
  completedAt: string | null
  createdAt: string
  updatedAt: string
}
export type TaskMember = { userId: string; name: string; active: boolean }
export type TaskEvent = { id: string; name: string; state: string }
export class TaskError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field?: string,
  ) {
    super(message)
  }
}
export function validateTask(body: unknown, timeZone: string) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  function text(key: string, max: number) {
    const v = b[key] ?? ''
    if (typeof v !== 'string' || v.length > max)
      throw new TaskError(`Enter ${key} using at most ${max} characters.`, 400, key)
    return v.trim()
  }
  const input: TaskInput = {
    title: text('title', 160),
    description: text('description', 3000),
    category: text('category', 80),
    eventId: text('eventId', 24),
    assigneeUserId: text('assigneeUserId', 24),
    dueDate: text('dueDate', 10),
    dueTime: text('dueTime', 5),
    priority: (b['priority'] ?? 'MEDIUM') as TaskPriority,
    status: (b['status'] ?? 'TODO') as TaskStatus,
  }
  if (!input.title) throw new TaskError('Give your task a title.', 400, 'title')
  if (!Object.hasOwn(taskStatuses, input.status))
    throw new TaskError('Choose a valid task status.', 400, 'status')
  if (!Object.hasOwn(taskPriorities, input.priority))
    throw new TaskError('Choose a valid priority.', 400, 'priority')
  for (const key of ['eventId', 'assigneeUserId'] as const)
    if (input[key] && !/^[a-f0-9]{24}$/i.test(input[key]))
      throw new TaskError('Choose a valid event or team member.', 400, key)
  if (input.dueTime && !input.dueDate)
    throw new TaskError('Add a due date for this time.', 400, 'dueDate')
  let dueAt: Date | null = null
  if (input.dueDate)
    try {
      dueAt = localInstant(input.dueDate, input.dueTime || '23:59', timeZone)
    } catch {
      throw new TaskError(
        'Choose a valid due date and time in the wedding time zone.',
        400,
        'dueDate',
      )
    }
  return { ...input, dueAt }
}
export function overdue(task: WeddingTask, now: Date) {
  return task.status !== 'DONE' && Boolean(task.dueAt && new Date(task.dueAt) < now)
}
export function localDay(instant: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant)
}
export function taskSummary(tasks: WeddingTask[], timeZone: string, now: Date) {
  return {
    dueToday: tasks.filter(
      (t) =>
        t.status !== 'DONE' &&
        t.dueAt &&
        localDay(new Date(t.dueAt), timeZone) === localDay(now, timeZone),
    ).length,
    overdue: tasks.filter((t) => overdue(t, now)).length,
    completed: tasks.filter((t) => t.status === 'DONE').length,
    open: tasks.filter((t) => t.status !== 'DONE').length,
  }
}
export type TaskFilters = {
  search: string
  status: string
  priority: string
  eventId: string
  assignee: string
  overdueOnly: boolean
  mine: boolean
  dueToday: boolean
}
export const emptyTaskFilters: TaskFilters = {
  search: '',
  status: '',
  priority: '',
  eventId: '',
  assignee: '',
  overdueOnly: false,
  mine: false,
  dueToday: false,
}
export function filterTasks(
  tasks: WeddingTask[],
  filters: TaskFilters,
  userId: string,
  now: Date,
  timeZone = 'Asia/Kolkata',
) {
  const search = filters.search.trim().toLocaleLowerCase()
  return tasks
    .filter(
      (t) =>
        (!search || t.title.toLocaleLowerCase().includes(search)) &&
        (!filters.status || t.status === filters.status) &&
        (!filters.priority || t.priority === filters.priority) &&
        (!filters.eventId ||
          (filters.eventId === 'none' ? !t.eventId : t.eventId === filters.eventId)) &&
        (!filters.assignee ||
          (filters.assignee === 'none'
            ? !t.assigneeUserId
            : t.assigneeUserId === filters.assignee)) &&
        (!filters.overdueOnly || overdue(t, now)) &&
        (!filters.mine || t.assigneeUserId === userId) &&
        (!filters.dueToday ||
          (t.status !== 'DONE' &&
            t.dueAt &&
            localDay(new Date(t.dueAt), timeZone) === localDay(now, timeZone))),
    )
    .sort(
      (a, b) => (a.dueAt || '9999').localeCompare(b.dueAt || '9999') || a.id.localeCompare(b.id),
    )
}
export function taskDueLabel(task: WeddingTask) {
  return task.dueDate
    ? `${new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${task.dueDate}T12:00Z`))} · ${task.dueTime || 'End of day'}`
    : 'No due date'
}
export function assigneeLabel(id: string, members: TaskMember[]) {
  if (!id) return 'Unassigned'
  const member = members.find((m) => m.userId === id)
  return member ? `${member.name}${member.active ? '' : ' (Former member)'}` : 'Former member'
}
