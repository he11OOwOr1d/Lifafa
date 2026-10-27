import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { reapUploads, drainCleanup } from '@/lib/media/cleanup'
export const runtime = 'nodejs'
export const maxDuration = 120
export async function GET(request: Request) {
  const secret = process.env['CRON_SECRET'],
    expected = secret ? `Bearer ${secret}` : '',
    supplied = request.headers.get('authorization') || ''
  if (
    !expected ||
    Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
  )
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 })
  return NextResponse.json(
    { expired: await reapUploads(), cleaned: await drainCleanup(undefined, 80) },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}
