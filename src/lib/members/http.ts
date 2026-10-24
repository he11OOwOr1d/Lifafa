import { NextResponse } from 'next/server'
import { MemberError } from './service'
import { EmailError } from '@/lib/email'
export function memberError(error: unknown) {
  const knownError = error instanceof MemberError || error instanceof EmailError
  return NextResponse.json(
    {
      error: knownError
        ? error.message
        : 'Member setup is temporarily unavailable. Please try again.',
    },
    { status: knownError ? error.status : 503 },
  )
}
export async function memberBody(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new MemberError('Invalid request origin.', 403)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > 8192)
    throw new MemberError('Request is too large.', 413)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new MemberError('Invalid request.')
  }
}
