import { NextResponse } from 'next/server'
import { EventError } from '@/lib/event-validation'
export async function eventBody(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new EventError('Invalid request origin.', 403)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > 16384)
    throw new EventError('Request is too large.', 413)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new EventError('Invalid request.')
  }
}
export function eventError(error: unknown) {
  return NextResponse.json(
    {
      error:
        error instanceof EventError
          ? error.message
          : 'Events are temporarily unavailable. Please try again.',
      field: error instanceof EventError ? error.field : undefined,
    },
    { status: error instanceof EventError ? error.status : 503 },
  )
}
