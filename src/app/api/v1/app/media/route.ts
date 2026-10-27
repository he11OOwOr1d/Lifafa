import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { MediaError } from '@/lib/media-validation'
import {
  mediaWorkspace,
  albumPhotos,
  photoImage,
  albumLinks,
  mutateMedia,
} from '@/lib/media/service'
import { beginUpload, finishUpload } from '@/lib/media/uploads'
import { drainCleanup } from '@/lib/media/cleanup'
import { mediaBody, mediaError, mediaHeaders, imageResponse } from '@/lib/media/http'
import { consumeRateLimit } from '@/lib/security'
import { weddingDatabase } from '@/lib/weddings'
import { mediaContext } from '@/lib/media/access'
export const runtime = 'nodejs'
export const maxDuration = 120
export async function GET() {
  const s = await auth()
  if (!s?.user?.id)
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: mediaHeaders })
  try {
    return NextResponse.json(await mediaWorkspace(s.user.id), { headers: mediaHeaders })
  } catch (e) {
    return mediaError(e)
  }
}
export async function POST(request: Request) {
  const s = await auth()
  if (!s?.user?.id)
    return NextResponse.json({ error: 'Sign in required.' }, { status: 401, headers: mediaHeaders })
  try {
    const b = await mediaBody(request),
      actor = { userId: s.user.id },
      albumId = typeof b['albumId'] === 'string' ? b['albumId'] : ''
    let result: unknown
    if (b['action'] === 'photos')
      result = await albumPhotos(
        actor,
        albumId,
        typeof b['cursor'] === 'string' ? b['cursor'] : undefined,
      )
    else if (b['action'] === 'image')
      return imageResponse(await photoImage(actor, albumId, b['photoId'] as string, b['variant']))
    else if (b['action'] === 'links') result = await albumLinks(s.user.id, albumId)
    else if (b['action'] === 'init' || b['action'] === 'finish') {
      const { db } = await weddingDatabase()
      if (!(await consumeRateLimit(db, 'member-photo-upload', s.user.id, 120, 60000)))
        throw new MediaError('Please wait a moment before uploading more photos.', 429)
      result =
        b['action'] === 'init'
          ? await beginUpload(actor, albumId, b)
          : await finishUpload(actor, albumId, b['photoId'] as string)
    } else {
      result = await mutateMedia(
        s.user.id,
        b,
        request.headers.get('If-Match'),
        request.headers.get('Idempotency-Key'),
      )
      if (['deletePhoto', 'deleteAlbum'].includes(b['action'] as string)) {
        const { db } = await weddingDatabase(),
          ctx = await mediaContext(db, actor)
        await drainCleanup(ctx.wedding['_id'], 12)
      }
    }
    return NextResponse.json(result, { headers: mediaHeaders })
  } catch (e) {
    return mediaError(e)
  }
}
