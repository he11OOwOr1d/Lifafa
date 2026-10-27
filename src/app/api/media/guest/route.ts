import { NextResponse } from 'next/server'
import { MediaError } from '@/lib/media-validation'
import { guestMedia, albumPhotos, photoImage } from '@/lib/media/service'
import { beginUpload, finishUpload } from '@/lib/media/uploads'
import { mediaBody, mediaError, mediaHeaders, imageResponse } from '@/lib/media/http'
import { consumeRateLimit } from '@/lib/security'
import { weddingDatabase } from '@/lib/weddings'
export const runtime = 'nodejs'
export const maxDuration = 120
export async function POST(request: Request) {
  try {
    const b = await mediaBody(request),
      token = request.headers.get('authorization')?.replace(/^Bearer /, '') || ''
    if (
      !/^[A-Za-z0-9_-]{43}$/.test(token) ||
      !['view', 'upload', 'invitation'].includes(b['kind'] as string)
    )
      throw new MediaError('This private link is currently unavailable.', 404)
    const actor = { token, kind: b['kind'] as 'view' | 'upload' | 'invitation' },
      albumId = typeof b['albumId'] === 'string' ? b['albumId'] : ''
    const { db } = await weddingDatabase(),
      ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local',
      upload = ['init', 'finish'].includes(b['action'] as string)
    if (
      !(await consumeRateLimit(
        db,
        upload ? 'guest-media-upload' : 'guest-media-read',
        ip,
        upload ? 120 : 600,
        60000,
      ))
    )
      throw new MediaError('Please wait a moment and try again.', 429)
    let result: unknown
    if (b['action'] === 'load') result = await guestMedia(actor)
    else if (b['action'] === 'photos')
      result = await albumPhotos(
        actor,
        albumId,
        typeof b['cursor'] === 'string' ? b['cursor'] : undefined,
      )
    else if (b['action'] === 'image')
      return imageResponse(await photoImage(actor, albumId, b['photoId'] as string, b['variant']))
    else if (b['action'] === 'init') result = await beginUpload(actor, albumId, b)
    else if (b['action'] === 'finish')
      result = await finishUpload(actor, albumId, b['photoId'] as string)
    else throw new MediaError('Unknown photo action.')
    return NextResponse.json(result, { headers: mediaHeaders })
  } catch (e) {
    return mediaError(e)
  }
}
