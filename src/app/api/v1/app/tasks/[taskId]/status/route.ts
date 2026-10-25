import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { mutateTask } from '@/lib/tasks/service'
import { taskBody, taskError } from '@/lib/tasks/http'
export const runtime = 'nodejs'
export async function POST(request: Request, context: { params: Promise<{ taskId: string }> }) {
  const session = await auth()
  if (!session?.user?.id) return NextResponse.json({ error: 'Sign in required.' }, { status: 401 })
  try {
    const { taskId } = await context.params
    return NextResponse.json(
      await mutateTask(session.user.id, await taskBody(request), taskId, 'status'),
    )
  } catch (error) {
    return taskError(error)
  }
}
