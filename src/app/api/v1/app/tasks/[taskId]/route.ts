import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { mutateTask, taskWorkspace } from '@/lib/tasks/service'
import { taskBody, taskError } from '@/lib/tasks/http'
import { TaskError } from '@/lib/task-validation'
export const runtime = 'nodejs'
type Context = { params: Promise<{ taskId: string }> }
export async function GET(_request: Request, context: Context) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { taskId } = await context.params
    const data = await taskWorkspace(session.user.id)
    const task = data.tasks.find((t) => t.id === taskId)
    if (!task) throw new TaskError('Task not found.', 404)
    return NextResponse.json({ task })
  } catch (error) {
    return taskError(error)
  }
}
async function mutate(request: Request, context: Context, action: 'save' | 'delete') {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { taskId } = await context.params
    return NextResponse.json(
      await mutateTask(session.user.id, await taskBody(request), taskId, action),
    )
  } catch (error) {
    return taskError(error)
  }
}
export async function PATCH(request: Request, context: Context) {
  return mutate(request, context, 'save')
}
export async function DELETE(request: Request, context: Context) {
  return mutate(request, context, 'delete')
}
