import { NextResponse } from 'next/server'
import { MediaError } from '@/lib/media-validation'
export const mediaHeaders = {
  'Cache-Control': 'no-store, private',
  'Referrer-Policy': 'no-referrer',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
  'X-Content-Type-Options': 'nosniff',
}
export async function mediaBody(request: Request) {
  if (request.headers.get('origin') !== new URL(request.url).origin)
    throw new MediaError('Invalid request origin.', 403)
  const raw = await request.text()
  if (new TextEncoder().encode(raw).length > 32768) throw new MediaError('Request too large.', 413)
  try {
    const b = JSON.parse(raw)
    if (!b || typeof b !== 'object' || Array.isArray(b)) throw Error()
    return b as Record<string, unknown>
  } catch {
    throw new MediaError('Invalid photo request.')
  }
}
export function mediaError(e: unknown) {
  return NextResponse.json(
    {
      error:
        e instanceof MediaError ? e.message : 'Photos are temporarily unavailable. Please retry.',
    },
    { status: e instanceof MediaError ? e.status : 503, headers: mediaHeaders },
  )
}
export function imageResponse(bytes: Uint8Array) {
  return new Response(bytes as BodyInit, {
    headers: {
      ...mediaHeaders,
      'Content-Type': 'image/webp',
      'Content-Disposition': 'inline; filename="photo.webp"',
    },
  })
}
