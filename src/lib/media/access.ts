import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { ObjectId, type Db, type ClientSession, type Document } from 'mongodb'
import { storageBucket } from './scope'
import { MediaError, mediaId } from '@/lib/media-validation'
export type MediaActor =
  { userId: string } | { token: string; kind: 'view' | 'upload' | 'invitation' }
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex')
export function albumToken(cap: Document) {
  const secret =
    process.env['INVITATION_TOKEN_SECRET'] ||
    process.env['AUTH_SECRET'] ||
    process.env['NEXTAUTH_SECRET']
  if (!secret || secret.length < 32)
    throw new MediaError('Sharing configuration is unavailable.', 503)
  return createHmac('sha256', secret)
    .update(
      `lifafa:album-link:v1:${cap['type']}:${cap['_id']}:${cap['nonce']}:${cap['weddingId']}:${cap['resourceId']}`,
    )
    .digest('base64url')
}
export function recoverToken(cap: Document) {
  const token = albumToken(cap),
    hash = tokenHash(token)
  return typeof cap['tokenHash'] === 'string' &&
    hash.length === cap['tokenHash'].length &&
    timingSafeEqual(Buffer.from(hash), Buffer.from(cap['tokenHash']))
    ? token
    : null
}
export async function mediaContext(
  db: Db,
  actor: MediaActor,
  albumId?: string,
  session?: ClientSession,
) {
  const options = session ? { session } : {}
  let member: Document | null = null,
    cap: Document | null = null,
    family: Document | null = null,
    wedding: Document | null = null
  if ('userId' in actor) {
    if (!ObjectId.isValid(actor.userId)) throw new MediaError('Sign in required.', 401)
    member = await db.collection('weddingMemberships').findOne(
      {
        userId: new ObjectId(actor.userId),
        status: 'ACTIVE',
        role: { $in: ['ADMIN', 'ORGANISER'] },
      },
      { ...options, sort: { occupiesActiveSlot: -1, createdAt: -1 } },
    )
    if (!member) throw new MediaError('Active wedding membership required.', 403)
    wedding = await db
      .collection('weddings')
      .findOne(
        { _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE', 'ARCHIVED'] } },
        options,
      )
    if (!wedding || (wedding['lifecycle'] !== 'ARCHIVED' && member['occupiesActiveSlot'] !== true))
      throw new MediaError('Wedding unavailable.', 403)
  } else {
    if (!/^[A-Za-z0-9_-]{43}$/.test(actor.token))
      throw new MediaError('This private link is currently unavailable.', 404)
    cap = await db.collection('capabilityTokens').findOne(
      {
        tokenHash: tokenHash(actor.token),
        type:
          actor.kind === 'view'
            ? 'ALBUM_VIEW'
            : actor.kind === 'upload'
              ? 'ALBUM_UPLOAD'
              : 'FAMILY_INVITATION',
        resourceType: actor.kind === 'invitation' ? 'FAMILY' : 'ALBUM',
        state: 'ACTIVE',
      },
      options,
    )
    if (!cap || (cap['expiresAt'] && cap['expiresAt'] <= new Date()))
      throw new MediaError('This private link is currently unavailable.', 404)
    wedding = await db.collection('weddings').findOne(
      {
        _id: cap['weddingId'],
        lifecycle: { $in: ['ACTIVE', 'ARCHIVED'] },
        ...(actor.kind === 'invitation' ? { invitationPublished: true } : {}),
      },
      options,
    )
    if (!wedding) throw new MediaError('This private link is currently unavailable.', 404)
    if (actor.kind === 'invitation') {
      family = await db
        .collection('families')
        .findOne({ _id: cap['resourceId'], weddingId: wedding['_id'], state: 'ACTIVE' }, options)
      if (!family) throw new MediaError('This private link is currently unavailable.', 404)
    } else if (albumId && cap['resourceId'].toHexString() !== albumId.toLowerCase())
      throw new MediaError('This private link is currently unavailable.', 404)
  }
  const target = albumId
    ? new ObjectId(mediaId(albumId, 'album'))
    : cap && 'kind' in actor && actor.kind !== 'invitation'
      ? cap['resourceId']
      : null
  const album = target
    ? await db.collection('albums').findOne(
        {
          _id: target,
          weddingId: wedding!['_id'],
          storageBucket: storageBucket(),
          state: { $ne: 'DELETED' },
        },
        options,
      )
    : null
  if (target && !album) throw new MediaError('Album currently unavailable.', 404)
  if (!member && album) {
    if (album['state'] !== 'PUBLISHED')
      throw new MediaError('This private link is currently unavailable.', 404)
    if (family) {
      if (
        album['visibility'] !== 'PUBLIC_WITHIN_WEDDING' ||
        !(await eventAllowed(db, wedding!, family, album, session))
      )
        throw new MediaError('Album currently unavailable.', 404)
    }
  }
  return { member, cap, family, wedding: wedding!, album }
}
export async function eventAllowed(
  db: Db,
  wedding: Document,
  family: Document,
  album: Document,
  session?: ClientSession,
) {
  if (!album['eventId']) return true
  const options = session ? { session } : {}
  const event = await db
    .collection('events')
    .findOne({ _id: album['eventId'], weddingId: wedding['_id'], state: 'PUBLISHED' }, options)
  if (!event) return false
  return !!(await db
    .collection('familyEventRsvps')
    .findOne(
      { weddingId: wedding['_id'], familyId: family['_id'], eventId: event['_id'] },
      options,
    ))
}
export function writable(ctx: Awaited<ReturnType<typeof mediaContext>>, upload = false) {
  if (ctx.wedding['lifecycle'] === 'ARCHIVED')
    throw new MediaError('This wedding is archived. Uploads and editing are closed.', 403)
  if (!ctx.member && !upload) throw new MediaError('Management access required.', 403)
  if (upload && !ctx.member && ctx.album?.['state'] !== 'PUBLISHED')
    throw new MediaError('Uploads are currently unavailable.', 403)
}
export async function fence(
  db: Db,
  ctx: Awaited<ReturnType<typeof mediaContext>>,
  session: ClientSession,
) {
  await db
    .collection('weddings')
    .updateOne({ _id: ctx.wedding['_id'] }, { $inc: { mediaWriteFence: 1 } }, { session })
  if (ctx.member)
    await db
      .collection('weddingMemberships')
      .updateOne({ _id: ctx.member['_id'] }, { $inc: { mediaWriteFence: 1 } }, { session })
  if (ctx.album)
    await db
      .collection('albums')
      .updateOne({ _id: ctx.album['_id'] }, { $inc: { writeFence: 1 } }, { session })
  if (ctx.cap)
    await db
      .collection('capabilityTokens')
      .updateOne({ _id: ctx.cap['_id'] }, { $inc: { mediaWriteFence: 1 } }, { session })
  if (ctx.family)
    await db
      .collection('families')
      .updateOne({ _id: ctx.family['_id'] }, { $inc: { mediaWriteFence: 1 } }, { session })
}
