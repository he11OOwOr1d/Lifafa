import { NextResponse } from 'next/server'
import { TaskError } from '@/lib/task-validation'
export async function taskBody(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new TaskError('Invalid request origin.', 403)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > 16384)
    throw new TaskError('Request is too large.', 413)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new TaskError('Invalid request.')
  }
}
export function taskError(error: unknown) {
  return NextResponse.json(
    {
      error:
        error instanceof TaskError
          ? error.message
          : 'Tasks are temporarily unavailable. Please try again.',
      field: error instanceof TaskError ? error.field : undefined,
    },
    { status: error instanceof TaskError ? error.status : 503 },
  )
}
