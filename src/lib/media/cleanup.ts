import { randomUUID } from 'node:crypto'
import { ObjectId, type Db, type Document, type ClientSession } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import { storageBucket, quotaTable, quotaKey } from './scope'
import { deleteImages } from './storage'
type Job = {
  storageBucket: string
  _id: string
  kind: 'OBJECTS' | 'ALBUM'
  weddingId: ObjectId
  albumId: ObjectId
  keys: string[]
  state: string
  notBefore: Date
  leaseUntil: Date | null
  lease: string | null
  photoId?: ObjectId
  releaseBytes?: number
}
export const jobs = (db: Db) => db.collection<Job>('mediaCleanupJobs')
export async function queueObjects(
  db: Db,
  id: string,
  weddingId: ObjectId,
  albumId: ObjectId,
  keys: string[],
  notBefore: Date,
  session?: ClientSession,
  extra: { photoId?: ObjectId; releaseBytes?: number } = {},
) {
  await jobs(db).updateOne(
    { _id: id },
    {
      $setOnInsert: {
        kind: 'OBJECTS',
        storageBucket: storageBucket(),
        weddingId,
        albumId,
        keys: [...new Set(keys)],
        state: 'PENDING',
        notBefore,
        leaseUntil: null,
        lease: null,
        ...extra,
      },
    },
    { upsert: true, ...(session ? { session } : {}) },
  )
}
export async function abandonPhoto(db: Db, photo: Document, error: string, session: ClientSession) {
  if (!['STAGING', 'PROCESSING'].includes(photo['state'])) return
  if (photo['reservationHeld'])
    await quotaTable(db).updateOne(
      { _id: quotaKey(photo['weddingId'], photo['storageBucket']) },
      { $inc: { reservedBytes: -photo['reservedBytes'] } },
      { session },
    )
  await db
    .collection('photos')
    .updateOne(
      { _id: photo['_id'] },
      { $set: { state: 'FAILED', reservationHeld: false, error, updatedAt: new Date() } },
      { session },
    )
  // The delayed source job also catches a late reuse of a still-valid signed PUT URL.
  await queueObjects(
    db,
    `source:${photo['_id']}`,
    photo['weddingId'],
    photo['albumId'],
    [photo['sourceKey']],
    new Date(Math.max(Date.now(), photo['urlExpiresAt']?.getTime() || 0) + 30000),
    session,
  )
}
export async function markPhotoDeleted(db: Db, photo: Document, session: ClientSession) {
  if (photo['state'] !== 'READY') return
  await db
    .collection('photos')
    .updateOne(
      { _id: photo['_id'], state: 'READY' },
      { $set: { state: 'DELETING', deletedAt: new Date() } },
      { session },
    )
  await db
    .collection('albums')
    .updateOne({ _id: photo['albumId'] }, { $inc: { photoCount: -1 } }, { session })
  await db
    .collection('albums')
    .updateOne(
      { _id: photo['albumId'], coverPhotoId: photo['_id'] },
      { $set: { coverPhotoId: null } },
      { session },
    )
  await queueObjects(
    db,
    `delete:${photo['_id']}`,
    photo['weddingId'],
    photo['albumId'],
    [photo['displayKey'], photo['thumbnailKey']],
    new Date(),
    session,
    { photoId: photo['_id'], releaseBytes: photo['normalizedBytes'] },
  )
}
export async function reapUploads(weddingId?: ObjectId) {
  const { db, client } = await weddingDatabase(),
    now = new Date(),
    expired = await db
      .collection('photos')
      .find({
        storageBucket: storageBucket(),
        ...(weddingId ? { weddingId } : {}),
        $or: [
          { state: 'STAGING', uploadExpiresAt: { $lt: now } },
          { state: 'PROCESSING', leaseUntil: { $lt: now } },
        ],
      })
      .limit(30)
      .toArray()
  for (const p of expired) {
    const session = client.startSession()
    try {
      await session.withTransaction(async () => {
        const current = await db.collection('photos').findOne({ _id: p['_id'] }, { session })
        if (!current || !['STAGING', 'PROCESSING'].includes(current['state'])) return
        const expiry =
          current['state'] === 'PROCESSING' ? current['leaseUntil'] : current['uploadExpiresAt']
        if (expiry > new Date()) return
        await db
          .collection('weddings')
          .updateOne({ _id: current['weddingId'] }, { $inc: { mediaWriteFence: 1 } }, { session })
        await abandonPhoto(
          db,
          current,
          'This upload session expired. Please select the photo again.',
          session,
        )
      })
    } finally {
      await session.endSession()
    }
  }
  return expired.length
}
export async function drainCleanup(weddingId?: ObjectId, limit = 8) {
  const { db, client } = await weddingDatabase()
  let count = 0
  const start = Date.now()
  for (let i = 0; i < limit && Date.now() - start < 35000; i++) {
    const lease = randomUUID(),
      now = new Date(),
      job = await jobs(db).findOneAndUpdate(
        {
          storageBucket: storageBucket(),
          ...(weddingId ? { weddingId } : {}),
          $or: [
            { state: 'PENDING', notBefore: { $lte: now } },
            { state: 'RUNNING', leaseUntil: { $lt: now } },
          ],
        },
        { $set: { state: 'RUNNING', lease, leaseUntil: new Date(Date.now() + 600000) } },
        { sort: { notBefore: 1 }, returnDocument: 'after' },
      )
    if (!job) break
    try {
      if (job.kind === 'ALBUM') {
        const photos = await db
          .collection('photos')
          .find({
            weddingId: job.weddingId,
            albumId: job.albumId,
            state: { $in: ['READY', 'STAGING', 'PROCESSING'] },
          })
          .limit(25)
          .toArray()
        for (const p of photos) {
          const session = client.startSession()
          try {
            await session.withTransaction(async () => {
              const current = await db.collection('photos').findOne({ _id: p['_id'] }, { session })
              if (!current) return
              await db
                .collection('weddings')
                .updateOne({ _id: job.weddingId }, { $inc: { mediaWriteFence: 1 } }, { session })
              await db
                .collection('albums')
                .updateOne({ _id: job.albumId }, { $inc: { writeFence: 1 } }, { session })
              if (current['state'] === 'READY') await markPhotoDeleted(db, current, session)
              else await abandonPhoto(db, current, 'This album is no longer available.', session)
            })
          } finally {
            await session.endSession()
          }
        }
        await jobs(db).updateOne(
          { _id: job['_id'], lease },
          {
            $set: {
              state: photos.length ? 'PENDING' : 'DONE',
              notBefore: new Date(),
              lease: null,
              leaseUntil: null,
            },
          },
        )
      } else {
        await deleteImages(job.keys)
        const session = client.startSession()
        try {
          await session.withTransaction(async () => {
            const current = await jobs(db).findOne(
              { _id: job['_id'], lease, state: 'RUNNING' },
              { session },
            )
            if (!current) return
            if (job.photoId && job.releaseBytes) {
              const photo = await db
                .collection('photos')
                .findOne({ _id: job.photoId, state: 'DELETING' }, { session })
              if (photo) {
                await quotaTable(db).updateOne(
                  { _id: quotaKey(job.weddingId, job.storageBucket) },
                  { $inc: { usedBytes: -job.releaseBytes } },
                  { session },
                )
                await db
                  .collection('albums')
                  .updateOne(
                    { _id: job.albumId },
                    { $inc: { usedBytes: -job.releaseBytes } },
                    { session },
                  )
                await db
                  .collection('photos')
                  .updateOne({ _id: job.photoId }, { $set: { state: 'DELETED' } }, { session })
              }
            }
            await jobs(db).updateOne(
              { _id: job['_id'], lease },
              { $set: { state: 'DONE', lease: null, leaseUntil: null } },
              { session },
            )
          })
        } finally {
          await session.endSession()
        }
      }
      count++
    } catch {
      await jobs(db).updateOne(
        { _id: job['_id'], lease },
        {
          $set: {
            state: 'PENDING',
            notBefore: new Date(Date.now() + 300000),
            lease: null,
            leaseUntil: null,
          },
        },
      )
    }
  }
  return count
}
