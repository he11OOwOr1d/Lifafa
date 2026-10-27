import { randomUUID } from 'node:crypto'
import { ObjectId, type Document } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import {
  MediaError,
  mediaId,
  validateUpload,
  PHOTO_RESERVATION,
  WEDDING_PHOTO_LIMIT,
} from '@/lib/media-validation'
import { mediaContext, writable, fence, type MediaActor } from './access'
import { storageBucket, quotaTable, quotaKey } from './scope'
import { uploadUrl, sourceBytes, putImage, deleteImages } from './storage'
import { normalizePhoto } from './images'
import { queueObjects, jobs, abandonPhoto, reapUploads, drainCleanup } from './cleanup'
function owner(actor: MediaActor, ctx: Awaited<ReturnType<typeof mediaContext>>) {
  if ('userId' in actor) return `member:${actor.userId}`
  if (actor.kind !== 'upload') throw new MediaError('An upload link is required.', 403)
  return `cap:${ctx.cap!['_id']}`
}
export async function beginUpload(actor: MediaActor, albumId: string, body: unknown) {
  const input = validateUpload(body),
    { db, client } = await weddingDatabase(),
    initial = await mediaContext(db, actor, mediaId(albumId, 'album'))
  writable(initial, true)
  owner(actor, initial)
  await reapUploads(initial.wedding['_id'])
  await drainCleanup(initial.wedding['_id'], 2)
  const session = client.startSession()
  let result: Document
  try {
    result = await session.withTransaction(async () => {
      const ctx = await mediaContext(db, actor, albumId, session)
      writable(ctx, true)
      const actorId = owner(actor, ctx)
      await fence(db, ctx, session)
      const idempotencyKey = `${storageBucket()}:${actorId}:${input.id}`,
        previous = await db
          .collection('photos')
          .findOne({ weddingId: ctx.wedding['_id'], idempotencyKey }, { session })
      if (previous) {
        if (
          !previous['albumId'].equals(ctx.album!['_id']) ||
          previous['sourceBytes'] !== input.size ||
          previous['contentType'] !== input.contentType ||
          previous['displayName'] !== input.displayName
        )
          throw new MediaError('This upload identifier belongs to another selection.', 409)
        if (previous['state'] === 'READY')
          return { complete: true, photoId: previous['_id'].toHexString() }
        if (previous['state'] === 'FAILED')
          throw new MediaError(
            previous['error'] || 'Please remove and select this photo again.',
            422,
          )
        if (previous['state'] === 'PROCESSING')
          return { processing: true, photoId: previous['_id'].toHexString() }
        if (previous['state'] !== 'STAGING')
          throw new MediaError('Please remove and select this photo again.', 422)
        return previous
      }
      const w = await quotaTable(db).findOne({ _id: quotaKey(ctx.wedding['_id']) }, { session }),
        limit =
          w?.limitBytes ||
          (ctx.wedding['storage']?.limitBytes > 0
            ? ctx.wedding['storage'].limitBytes
            : WEDDING_PHOTO_LIMIT),
        reservation = Math.max(PHOTO_RESERVATION, input.size)
      if ((w?.usedBytes || 0) + (w?.reservedBytes || 0) + reservation > limit)
        throw new MediaError('This wedding’s photo storage is full. Please contact the hosts.', 409)
      const now = new Date(),
        id = new ObjectId(),
        sourceKey = `media/${ctx.wedding['_id']}/${ctx.album!['_id']}/${id}/staging-${randomUUID()}`
      const photo = {
        _id: id,
        weddingId: ctx.wedding['_id'],
        albumId: ctx.album!['_id'],
        owner: actorId,
        idempotencyKey,
        state: 'STAGING',
        sourceKey,
        sourceBytes: input.size,
        contentType: input.contentType,
        displayName: input.displayName,
        storageBucket: storageBucket(),
        reservedBytes: reservation,
        reservationHeld: true,
        urlExpiresAt: new Date(Date.now() + 180000),
        uploadExpiresAt: new Date(Date.now() + 1800000),
        createdAt: now,
        updatedAt: now,
      }
      await db.collection('photos').insertOne(photo, { session })
      await quotaTable(db).updateOne(
        { _id: quotaKey(ctx.wedding['_id']) },
        {
          $setOnInsert: {
            weddingId: ctx.wedding['_id'],
            storageBucket: storageBucket(),
            usedBytes: 0,
            reservedBytes: 0,
            limitBytes: limit,
          },
        },
        { upsert: true, session },
      )
      await quotaTable(db).updateOne(
        { _id: quotaKey(ctx.wedding['_id']) },
        { $inc: { reservedBytes: reservation } },
        { session },
      )
      await queueObjects(
        db,
        `source:${id}`,
        ctx.wedding['_id'],
        ctx.album!['_id'],
        [sourceKey],
        new Date(Date.now() + 1860000),
        session,
      )
      return photo
    })
  } finally {
    await session.endSession()
  }
  if (result['complete'] || result['processing'])
    return {
      complete: result['complete'] === true,
      processing: result['processing'] === true,
      photoId: result['photoId'],
    }
  // Extend a retry's signed URL while preserving its immutable key and reservation.
  const url = await uploadUrl(result['sourceKey'], input.size, input.contentType)
  await db
    .collection('photos')
    .updateOne(
      { _id: result['_id'], state: 'STAGING' },
      { $max: { urlExpiresAt: new Date(Date.now() + 180000) } },
    )
  await jobs(db).updateOne(
    { _id: `source:${result['_id']}` },
    { $max: { notBefore: new Date(Date.now() + 240000) } },
  )
  return { photoId: result['_id'].toHexString(), url, contentType: input.contentType }
}
export async function finishUpload(actor: MediaActor, albumId: string, photoId: string) {
  const { db, client } = await weddingDatabase(),
    session = client.startSession(),
    id = new ObjectId(mediaId(photoId, 'photo')),
    lease = randomUUID()
  let claimed: Document
  try {
    claimed = await session.withTransaction(async () => {
      const ctx = await mediaContext(db, actor, mediaId(albumId, 'album'), session)
      writable(ctx, true)
      const actorId = owner(actor, ctx)
      await fence(db, ctx, session)
      const photo = await db
        .collection('photos')
        .findOne(
          { _id: id, weddingId: ctx.wedding['_id'], albumId: ctx.album!['_id'], owner: actorId },
          { session },
        )
      if (!photo) throw new MediaError('Upload currently unavailable.', 404)
      if (photo['state'] === 'READY') return { complete: true }
      if (photo['state'] === 'FAILED')
        throw new MediaError(photo['error'] || 'Please select the photo again.', 422)
      if (photo['state'] === 'PROCESSING')
        throw new MediaError('This photo is still processing. Please retry shortly.', 409)
      if (photo['state'] !== 'STAGING' || photo['uploadExpiresAt'] < new Date())
        throw new MediaError('This upload session expired. Please select the photo again.', 422)
      const prefix = `media/${ctx.wedding['_id']}/${ctx.album!['_id']}/${id}/${lease}`,
        displayKey = `${prefix}/display.webp`,
        thumbnailKey = `${prefix}/thumbnail.webp`,
        leaseUntil = new Date(Date.now() + 600000)
      await db.collection('photos').updateOne(
        { _id: id },
        {
          $set: {
            state: 'PROCESSING',
            lease,
            leaseUntil,
            attemptDisplayKey: displayKey,
            attemptThumbnailKey: thumbnailKey,
          },
        },
        { session },
      )
      await queueObjects(
        db,
        `attempt:${id}:${lease}`,
        ctx.wedding['_id'],
        ctx.album!['_id'],
        [displayKey, thumbnailKey],
        new Date(leaseUntil.getTime() + 30000),
        session,
      )
      return { ...photo, displayKey, thumbnailKey }
    })
  } finally {
    await session.endSession()
  }
  if (claimed['complete']) return { ok: true }
  try {
    const normalized = await normalizePhoto(
      await sourceBytes(claimed['sourceKey'], claimed['sourceBytes']),
    )
    const writes = await Promise.allSettled([
      putImage(claimed['displayKey'], normalized.display),
      putImage(claimed['thumbnailKey'], normalized.thumbnail),
    ])
    if (writes.some((result) => result.status === 'rejected'))
      throw new MediaError('Photo processing is temporarily unavailable. Please retry.', 503)
    const commit = client.startSession()
    try {
      await commit.withTransaction(async () => {
        const ctx = await mediaContext(db, actor, albumId, commit)
        writable(ctx, true)
        owner(actor, ctx)
        await fence(db, ctx, commit)
        const current = await db
          .collection('photos')
          .findOne({ _id: id, state: 'PROCESSING', lease }, { session: commit })
        if (!current) throw new MediaError('This upload session is no longer available.', 409)
        const bytes = normalized.display.length + normalized.thumbnail.length
        await db.collection('photos').updateOne(
          { _id: id, lease },
          {
            $set: {
              state: 'READY',
              reservationHeld: false,
              displayKey: claimed['displayKey'],
              thumbnailKey: claimed['thumbnailKey'],
              width: normalized.width,
              height: normalized.height,
              normalizedBytes: bytes,
              readyAt: new Date(),
              updatedAt: new Date(),
            },
            $unset: { lease: 1, leaseUntil: 1, attemptDisplayKey: 1, attemptThumbnailKey: 1 },
          },
          { session: commit },
        )
        await quotaTable(db).updateOne(
          { _id: quotaKey(ctx.wedding['_id']) },
          { $inc: { reservedBytes: -current['reservedBytes'], usedBytes: bytes } },
          { session: commit },
        )
        await db
          .collection('albums')
          .updateOne(
            { _id: ctx.album!['_id'] },
            { $inc: { photoCount: 1, usedBytes: bytes } },
            { session: commit },
          )
        // The first successful photo is a fallback cover; explicit cover choices are preserved.
        await db
          .collection('albums')
          .updateOne(
            { _id: ctx.album!['_id'], coverPhotoId: null },
            { $set: { coverPhotoId: id } },
            { session: commit },
          )
        await jobs(db).updateOne(
          { _id: `attempt:${id}:${lease}` },
          { $set: { state: 'DONE' } },
          { session: commit },
        )
        await jobs(db).updateOne(
          { _id: `source:${id}` },
          {
            $set: {
              notBefore: new Date(Math.max(Date.now(), current['urlExpiresAt'].getTime()) + 30000),
            },
          },
          { session: commit },
        )
      })
    } finally {
      await commit.endSession()
    }
    try {
      await deleteImages([claimed['sourceKey']])
    } catch {
      /* Durable source cleanup remains queued. */
    }
    return { ok: true }
  } catch (e) {
    const error =
        e instanceof MediaError
          ? e
          : new MediaError('Photo processing is temporarily unavailable. Please retry.', 503),
      failure = client.startSession()
    try {
      await failure.withTransaction(async () => {
        await jobs(db).updateOne(
          { _id: `attempt:${id}:${lease}` },
          { $set: { state: 'PENDING', notBefore: new Date() } },
          { session: failure },
        )
        const current = await db
          .collection('photos')
          .findOne({ _id: id, state: 'PROCESSING', lease }, { session: failure })
        if (!current) return
        await db
          .collection('weddings')
          .updateOne(
            { _id: current['weddingId'] },
            { $inc: { mediaWriteFence: 1 } },
            { session: failure },
          )
        if (error.status >= 500)
          await db
            .collection('photos')
            .updateOne(
              { _id: id, lease },
              { $set: { state: 'STAGING' }, $unset: { lease: 1, leaseUntil: 1 } },
              { session: failure },
            )
        else await abandonPhoto(db, current, error.message, failure)
      })
    } finally {
      await failure.endSession()
    }
    if (error.status < 500) {
      try {
        await deleteImages([claimed['sourceKey']])
      } catch {
        // Keep the delayed cleanup job to retry and catch late signed URL reuse.
      }
    }
    await drainCleanup(claimed['weddingId'], 2)
    throw error
  }
}
