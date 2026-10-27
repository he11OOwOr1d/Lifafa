import { createHash, randomBytes } from 'node:crypto'
import { ObjectId, type Document } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import {
  MediaError,
  mediaId,
  validateAlbum,
  WEDDING_PHOTO_LIMIT,
  PHOTO_DISPLAY_MAX,
  PHOTO_THUMB_MAX,
  type Album,
  type MediaWorkspace,
  type Photo,
  type GuestMedia,
} from '@/lib/media-validation'
import {
  mediaContext,
  eventAllowed,
  writable,
  fence,
  albumToken,
  recoverToken,
  tokenHash,
  type MediaActor,
} from './access'
import { storageBucket, quotaTable, quotaKey } from './scope'
import { readImage } from './storage'
import { jobs, markPhotoDeleted, drainCleanup, reapUploads } from './cleanup'
export function albumDto(a: Document, eventName = ''): Album {
  return {
    id: a['_id'].toHexString(),
    title: a['title'],
    description: a['description'] || '',
    eventId: a['eventId']?.toHexString() || '',
    visibility: a['visibility'],
    state: a['state'],
    version: a['version'] ?? 0,
    position: a['position'] ?? 0,
    photoCount: a['photoCount'] || 0,
    usedBytes: a['usedBytes'] || 0,
    coverPhotoId: a['coverPhotoId']?.toHexString() || null,
    eventName,
  }
}
function photoDto(p: Document): Photo {
  return {
    id: p['_id'].toHexString(),
    width: p['width'],
    height: p['height'],
    displayName: p['displayName'] || '',
    bytes: p['normalizedBytes'],
  }
}
export async function mediaWorkspace(userId: string): Promise<MediaWorkspace> {
  const { db } = await weddingDatabase(),
    ctx = await mediaContext(db, { userId })
  await reapUploads(ctx.wedding['_id'])
  await drainCleanup(ctx.wedding['_id'], 4)
  const [albums, events, w] = await Promise.all([
    db
      .collection('albums')
      .find({
        weddingId: ctx.wedding['_id'],
        storageBucket: storageBucket(),
        state: { $ne: 'DELETED' },
      })
      .sort({ position: 1, _id: 1 })
      .limit(100)
      .toArray(),
    db
      .collection('events')
      .find({ weddingId: ctx.wedding['_id'] }, { projection: { name: 1, state: 1 } })
      .sort({ position: 1 })
      .limit(25)
      .toArray(),
    quotaTable(db).findOne({ _id: quotaKey(ctx.wedding['_id']) }),
  ])
  return {
    albums: albums.map((a) =>
      albumDto(a, events.find((e) => e['_id'].equals(a['eventId']))?.['name'] || ''),
    ),
    events: events.map((e) => ({ id: e['_id'].toHexString(), name: e['name'], state: e['state'] })),
    readOnly: ctx.wedding['lifecycle'] === 'ARCHIVED',
    usedBytes: w?.usedBytes || 0,
    reservedBytes: w?.reservedBytes || 0,
    limitBytes: w?.limitBytes ? w.limitBytes : WEDDING_PHOTO_LIMIT,
  }
}
export async function guestMedia(actor: MediaActor): Promise<GuestMedia> {
  const { db } = await weddingDatabase(),
    ctx = await mediaContext(db, actor)
  let albums: Document[] = []
  if (ctx.album) albums = [ctx.album]
  else {
    const candidates = await db
      .collection('albums')
      .find({
        weddingId: ctx.wedding['_id'],
        state: 'PUBLISHED',
        visibility: 'PUBLIC_WITHIN_WEDDING',
        storageBucket: storageBucket(),
      })
      .sort({ position: 1, _id: 1 })
      .limit(100)
      .toArray()
    for (const a of candidates)
      if (ctx.family && (await eventAllowed(db, ctx.wedding, ctx.family, a))) albums.push(a)
  }
  return {
    title: `${ctx.wedding['couple']?.brideName || ''} & ${ctx.wedding['couple']?.groomName || ''}`,
    contactName: ctx.wedding['invitation']?.contactName || '',
    contactPhone: ctx.wedding['invitation']?.contactPhone || '',
    albums: albums.map((a) => {
      const dto = albumDto(a)
      if ('kind' in actor && actor.kind === 'upload')
        return { ...dto, photoCount: 0, usedBytes: 0, coverPhotoId: null }
      return dto
    }),
    ...('kind' in actor && actor.kind === 'upload'
      ? { uploadClosed: ctx.wedding['lifecycle'] === 'ARCHIVED' }
      : {}),
  }
}
export async function albumPhotos(actor: MediaActor, albumId: string, cursor?: string) {
  if ('kind' in actor && actor.kind === 'upload')
    throw new MediaError('Viewing access is required.', 403)
  const { db } = await weddingDatabase(),
    ctx = await mediaContext(db, actor, mediaId(albumId, 'album'))
  const rows = await db
    .collection('photos')
    .find({
      weddingId: ctx.wedding['_id'],
      albumId: ctx.album!['_id'],
      state: 'READY',
      ...(cursor ? { _id: { $gt: new ObjectId(mediaId(cursor, 'photo cursor')) } } : {}),
    })
    .sort({ _id: 1 })
    .limit(25)
    .toArray()
  return {
    album: albumDto(ctx.album!),
    photos: rows.slice(0, 24).map(photoDto),
    nextCursor: rows.length > 24 ? rows[23]!['_id'].toHexString() : null,
    readOnly: ctx.wedding['lifecycle'] === 'ARCHIVED',
  }
}
export async function photoImage(
  actor: MediaActor,
  albumId: string,
  photoId: string,
  variant: unknown,
) {
  if ('kind' in actor && actor.kind === 'upload')
    throw new MediaError('Viewing access is required.', 403)
  if (!['display', 'thumbnail'].includes(variant as string))
    throw new MediaError('Choose an image size.')
  const { db } = await weddingDatabase(),
    ctx = await mediaContext(db, actor, mediaId(albumId, 'album'))
  const photo = await db.collection('photos').findOne({
    _id: new ObjectId(mediaId(photoId, 'photo')),
    albumId: ctx.album!['_id'],
    weddingId: ctx.wedding['_id'],
    state: 'READY',
  })
  if (!photo) throw new MediaError('Photo currently unavailable.', 404)
  return readImage(
    variant === 'thumbnail' ? photo['thumbnailKey'] : photo['displayKey'],
    variant === 'thumbnail' ? PHOTO_THUMB_MAX : PHOTO_DISPLAY_MAX,
  )
}
export async function albumLinks(userId: string, albumId: string) {
  const { db } = await weddingDatabase(),
    ctx = await mediaContext(db, { userId }, mediaId(albumId, 'album')),
    caps = await db
      .collection('capabilityTokens')
      .find({
        weddingId: ctx.wedding['_id'],
        resourceType: 'ALBUM',
        resourceId: ctx.album!['_id'],
        type: { $in: ['ALBUM_VIEW', 'ALBUM_UPLOAD'] },
        state: 'ACTIVE',
      })
      .limit(2)
      .toArray()
  return {
    version: ctx.album!['version'] ?? 0,
    published: ctx.album!['state'] === 'PUBLISHED',
    readOnly: ctx.wedding['lifecycle'] === 'ARCHIVED',
    links: ['ALBUM_VIEW', 'ALBUM_UPLOAD'].map((type) => {
      const cap = caps.find((c) => c['type'] === type),
        token = cap ? recoverToken(cap) : null
      return { type, active: !!cap, token, keyChanged: !!cap && !token }
    }),
  }
}
export async function mutateMedia(
  userId: string,
  body: unknown,
  ifMatch: string | null,
  key: string | null,
) {
  if (!key || !/^[a-f0-9-]{36}$/i.test(key))
    throw new MediaError('A valid request key is required.')
  const b = (body || {}) as Record<string, unknown>,
    action = b['action'] as string
  if (
    ![
      'create',
      'edit',
      'publish',
      'disable',
      'deleteAlbum',
      'move',
      'cover',
      'deletePhoto',
      'link',
    ].includes(action)
  )
    throw new MediaError('Unknown album action.')
  const input = ['create', 'edit'].includes(action) ? validateAlbum(b) : null,
    albumId = action === 'create' ? undefined : mediaId(b['albumId'], 'album')
  if (action !== 'create' && (!ifMatch || !/^"\d+"$/.test(ifMatch)))
    throw new MediaError('Reload the latest album before editing.', 428)
  const version = ifMatch ? Number(ifMatch.slice(1, -1)) : 0
  if (!Number.isSafeInteger(version)) throw new MediaError('Invalid album version.')
  if (
    action === 'link' &&
    (!['ALBUM_VIEW', 'ALBUM_UPLOAD'].includes(b['type'] as string) ||
      !['generate', 'rotate', 'revoke'].includes(b['operation'] as string))
  )
    throw new MediaError('Choose a valid link operation.')
  const fingerprint = createHash('sha256')
      .update(JSON.stringify({ body: b, version }))
      .digest('hex'),
    { db, client } = await weddingDatabase(),
    session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const ctx = await mediaContext(db, { userId }, albumId, session)
      writable(ctx)
      await fence(db, ctx, session)
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'mediaMutationReceipts',
        ),
        rid = `${storageBucket()}:${ctx.wedding['_id']}:${userId}:${key}`,
        receipt = await receipts.findOne({ _id: rid }, { session })
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw new MediaError('This request key was used for another change.', 409)
        return { ok: true }
      }
      if (ctx.album && (ctx.album['version'] ?? 0) !== version)
        throw new MediaError('This album changed. Load the latest album before editing.', 409)
      const now = new Date(),
        albums = db.collection('albums'),
        scope = { weddingId: ctx.wedding['_id'], storageBucket: storageBucket() }
      if (input?.eventId) {
        const event = await db
          .collection('events')
          .findOne({ _id: new ObjectId(input.eventId), weddingId: ctx.wedding['_id'] }, { session })
        if (!event || event['state'] === 'CANCELLED')
          throw new MediaError('Choose an available event from this wedding.')
      }
      if (action === 'create') {
        if (
          (await albums.countDocuments({ ...scope, state: { $ne: 'DELETED' } }, { session })) >= 100
        )
          throw new MediaError('A wedding can have up to 100 albums.', 409)
        const last = await albums.find(scope, { session }).sort({ position: -1 }).limit(1).next()
        await albums.insertOne(
          {
            ...scope,
            title: input!.title,
            description: input!.description,
            eventId: input!.eventId ? new ObjectId(input!.eventId) : null,
            visibility: input!.visibility,
            state: 'DRAFT',
            position: (last?.['position'] ?? -1) + 1,
            version: 0,
            photoCount: 0,
            usedBytes: 0,
            coverPhotoId: null,
            createdAt: now,
            updatedAt: now,
            createdBy: ctx.member!['userId'],
            updatedBy: ctx.member!['userId'],
          },
          { session },
        )
      } else {
        const a = ctx.album!,
          where = { _id: a['_id'], ...scope },
          change: Document = { updatedAt: now, updatedBy: ctx.member!['userId'] }
        if (action === 'edit')
          Object.assign(change, {
            title: input!.title,
            description: input!.description,
            eventId: input!.eventId ? new ObjectId(input!.eventId) : null,
            visibility: input!.visibility,
          })
        if (action === 'publish') change['state'] = 'PUBLISHED'
        if (action === 'disable') change['state'] = 'DISABLED'
        if (action === 'deleteAlbum') {
          change['state'] = 'DELETED'
          await db
            .collection('capabilityTokens')
            .updateMany(
              { ...scope, resourceType: 'ALBUM', resourceId: a['_id'], state: 'ACTIVE' },
              { $set: { state: 'REVOKED', revokedAt: now } },
              { session },
            )
          await jobs(db).updateOne(
            { _id: `album:${a['_id']}` },
            {
              $setOnInsert: {
                kind: 'ALBUM',
                ...scope,
                albumId: a['_id'],
                keys: [],
                state: 'PENDING',
                notBefore: now,
                leaseUntil: null,
                lease: null,
              },
            },
            { upsert: true, session },
          )
        }
        if (action === 'move') {
          if (![-1, 1].includes(b['direction'] as number))
            throw new MediaError('Choose a move direction.')
          const list = await albums
              .find({ ...scope, state: { $ne: 'DELETED' } }, { session })
              .sort({ position: 1, _id: 1 })
              .limit(100)
              .toArray(),
            index = list.findIndex((x) => x['_id'].equals(a['_id'])),
            other = list[index + Number(b['direction'])]
          if (!other) throw new MediaError('This album is already at the edge of the list.', 409)
          // Reindex bounded albums to give deterministic ordering even after deletions.
          const reordered = [...list]
          ;[reordered[index], reordered[index + Number(b['direction'])]] = [other, a]
          for (let i = 0; i < reordered.length; i++)
            await albums.updateOne(
              { _id: reordered[i]!['_id'] },
              { $set: { position: i }, $inc: { version: 1 } },
              { session },
            )
        }
        if (action === 'cover' || action === 'deletePhoto') {
          const photo = await db.collection('photos').findOne(
            {
              _id: new ObjectId(mediaId(b['photoId'], 'photo')),
              ...scope,
              albumId: a['_id'],
              state: 'READY',
            },
            { session },
          )
          if (!photo) throw new MediaError('Photo currently unavailable.', 404)
          if (action === 'cover') change['coverPhotoId'] = photo['_id']
          else await markPhotoDeleted(db, photo, session)
        }
        if (action === 'link') {
          if (a['state'] !== 'PUBLISHED')
            throw new MediaError('Publish this album before managing guest links.', 409)
          const capScope = {
              ...scope,
              resourceType: 'ALBUM',
              resourceId: a['_id'],
              type: b['type'],
              state: 'ACTIVE',
            },
            caps = db.collection('capabilityTokens'),
            existing = await caps.findOne(capScope, { session })
          if (b['operation'] === 'generate' && existing)
            throw new MediaError('A link already exists. Choose Replace link to change it.', 409)
          await caps.updateMany(
            capScope,
            {
              $set: { state: b['operation'] === 'revoke' ? 'REVOKED' : 'ROTATED', revokedAt: now },
            },
            { session },
          )
          if (b['operation'] !== 'revoke') {
            const cap = {
              _id: new ObjectId(),
              ...scope,
              resourceType: 'ALBUM',
              resourceId: a['_id'],
              type: b['type'],
              state: 'ACTIVE',
              nonce: randomBytes(32).toString('hex'),
              createdAt: now,
            }
            await caps.insertOne({ ...cap, tokenHash: tokenHash(albumToken(cap)) }, { session })
          }
        }
        await albums.updateOne(
          where,
          { $set: change, ...(action === 'move' ? {} : { $inc: { version: 1 } }) },
          { session },
        )
      }
      await receipts.insertOne({ _id: rid, fingerprint, createdAt: now }, { session })
      return { ok: true }
    })
  } finally {
    await session.endSession()
  }
}
