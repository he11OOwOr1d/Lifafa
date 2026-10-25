import { NextResponse } from 'next/server'
import { FamilyError } from '@/lib/family-validation'
export async function familyBody(request: Request, max = 16384) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new FamilyError('Invalid request origin.', 403)
  const text = await request.text()
  if (new TextEncoder().encode(text).length > max)
    throw new FamilyError('Request is too large.', 413)
  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new FamilyError('Invalid request.')
  }
}
export function familyError(error: unknown) {
  return NextResponse.json(
    {
      error:
        error instanceof FamilyError
          ? error.message
          : 'Families are temporarily unavailable. Please try again.',
      field: error instanceof FamilyError ? error.field : undefined,
      duplicates: error instanceof FamilyError ? error.duplicates : undefined,
    },
    { status: error instanceof FamilyError ? error.status : 503 },
  )
}
