import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { taskWorkspace, mutateTask } from '@/lib/tasks/service'
import { taskBody, taskError } from '@/lib/tasks/http'
import { filterTasks, emptyTaskFilters, TaskError } from '@/lib/task-validation'
export const runtime = 'nodejs'
export async function GET(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const data = await taskWorkspace(session.user.id)
    const p = new URL(request.url).searchParams
    const filtered = filterTasks(
      data.tasks,
      {
        ...emptyTaskFilters,
        search: p.get('search') || '',
        status: p.get('status') || '',
        priority: p.get('priority') || '',
        eventId: p.get('eventId') || '',
        assignee: p.get('assigneeId') || '',
        overdueOnly: p.get('overdue') === 'true',
        mine: p.get('mine') === 'true',
        dueToday: p.get('dueToday') === 'true',
      },
      session.user.id,
      new Date(),
      data.timeZone,
    )
    const cursor = p.get('cursor'),
      start = cursor ? filtered.findIndex((t) => t.id === cursor) + 1 : 0
    if (cursor && !start) throw new TaskError('Invalid task cursor.')
    const tasks = filtered.slice(start, start + 50)
    return NextResponse.json({
      tasks,
      nextCursor: start + tasks.length < filtered.length ? tasks.at(-1)?.id : null,
    })
  } catch (error) {
    return taskError(error)
  }
}
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    return NextResponse.json(await mutateTask(session.user.id, await taskBody(request)), {
      status: 201,
    })
  } catch (error) {
    return taskError(error)
  }
}
