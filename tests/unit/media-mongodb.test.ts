// @vitest-environment node
// Opt-in real transactions, fake R2: LIFAFA_RUN_DB_TESTS=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/unit/media-mongodb.test.ts
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { randomUUID, randomBytes } from 'node:crypto'
import sharp from 'sharp'
const mocks = vi.hoisted(() => ({
  database: vi.fn(),
  put: vi.fn(),
  read: vi.fn(),
  source: vi.fn(),
  remove: vi.fn(),
  url: vi.fn(),
}))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
vi.mock('@/lib/media/storage', () => ({
  uploadUrl: mocks.url,
  sourceBytes: mocks.source,
  putImage: mocks.put,
  readImage: mocks.read,
  deleteImages: mocks.remove,
}))
import {
  mediaWorkspace,
  mutateMedia,
  guestMedia,
  albumPhotos,
  albumLinks,
  photoImage,
} from '@/lib/media/service'
import { beginUpload, finishUpload } from '@/lib/media/uploads'
import { reapUploads, drainCleanup, jobs } from '@/lib/media/cleanup'
import { tokenHash } from '@/lib/media/access'
import { MediaError, PHOTO_RESERVATION } from '@/lib/media-validation'
const suite = process.env['LIFAFA_RUN_DB_TESTS'] === '1' ? describe : describe.skip
suite('media transactions, capabilities and durable storage accounting', () => {
  const test = (name: string, fn: () => Promise<unknown>) => it(name, fn, 30000)
  let client: MongoClient, db: Db, png: Buffer
  const objects = new Map<string, Buffer>(),
    uid = new ObjectId(),
    wid = new ObjectId(),
    aid = new ObjectId(),
    eid = new ObjectId(),
    fid = new ObjectId(),
    familyToken = randomBytes(32).toString('base64url'),
    manager = { userId: uid.toHexString() }
  const albumBody = {
    title: 'Haldi',
    description: 'Memories',
    eventId: '',
    visibility: 'PUBLIC_WITHIN_WEDDING',
  }
  async function mutate(
    action: string,
    extra: Record<string, unknown> = {},
    id = aid,
    key = randomUUID(),
  ) {
    const a = await db.collection('albums').findOne({ _id: id })
    return mutateMedia(
      uid.toHexString(),
      { action, albumId: id.toHexString(), ...extra },
      a ? `"${a['version']}"` : null,
      key,
    )
  }
  async function mint(type = 'ALBUM_VIEW') {
    await mutate('link', { type, operation: 'generate' })
    const link = (await albumLinks(uid.toHexString(), aid.toHexString())).links.find(
      (l) => l.type === type,
    )!
    return {
      token: link.token!,
      kind: type === 'ALBUM_VIEW' ? ('view' as const) : ('upload' as const),
    }
  }
  async function upload(actor = manager, key = new ObjectId().toHexString(), body = png) {
    const init = await beginUpload(actor, aid.toHexString(), {
      uploadId: key,
      size: body.length,
      contentType: 'image/png',
      displayName: 'Guest',
      permission: true,
    })
    const p = await db.collection('photos').findOne({ _id: new ObjectId(init['photoId']) })
    objects.set(p!['sourceKey'], body)
    await finishUpload(actor, aid.toHexString(), init['photoId'])
    return { init, key, photo: await db.collection('photos').findOne({ _id: p!._id }) }
  }
  beforeAll(async () => {
    client = await new MongoClient(process.env['MONGODB_URI']!).connect()
    db = client.db(`lifafa_media_${randomUUID().replaceAll('-', '').slice(0, 16)}`)
    mocks.database.mockResolvedValue({ db, client })
    await db.collection('photos').createIndex({ weddingId: 1, idempotencyKey: 1 }, { unique: true })
    png = await sharp({ create: { width: 80, height: 60, channels: 3, background: '#6d304b' } })
      .png()
      .toBuffer()
  }, 30000)
  beforeEach(async () => {
    vi.clearAllMocks()
    objects.clear()
    vi.stubEnv('INVITATION_TOKEN_SECRET', 'test-media-key'.repeat(5))
    for (const name of [
      'users',
      'weddings',
      'weddingMemberships',
      'albums',
      'photos',
      'events',
      'families',
      'familyEventRsvps',
      'capabilityTokens',
      'mediaCleanupJobs',
      'mediaMutationReceipts',
      'mediaStorage',
    ])
      await db.collection(name).deleteMany({})
    await db.collection('weddings').insertOne({
      _id: wid,
      couple: { brideName: 'Asha', groomName: 'Dev' },
      lifecycle: 'ACTIVE',
      invitationPublished: true,
      storage: { usedBytes: 0, reservedBytes: 0, limitBytes: 2 * 1024 ** 3 },
    })
    await db.collection('weddingMemberships').insertOne({
      userId: uid,
      weddingId: wid,
      status: 'ACTIVE',
      role: 'ORGANISER',
      occupiesActiveSlot: true,
    })
    await db.collection('albums').insertOne({
      _id: aid,
      weddingId: wid,
      ...albumBody,
      storageBucket: process.env['R2_BUCKET_NAME'] || 'unconfigured',
      eventId: null,
      state: 'PUBLISHED',
      position: 0,
      version: 0,
      photoCount: 0,
      usedBytes: 0,
      coverPhotoId: null,
    })
    await db
      .collection('events')
      .insertOne({ _id: eid, weddingId: wid, name: 'Assigned event', state: 'PUBLISHED' })
    await db.collection('families').insertOne({
      _id: fid,
      weddingId: wid,
      state: 'ACTIVE',
      displayName: 'Sharma',
      notes: 'PRIVATE',
    })
    await db
      .collection('familyEventRsvps')
      .insertOne({ weddingId: wid, familyId: fid, eventId: eid })
    await db.collection('capabilityTokens').insertOne({
      weddingId: wid,
      resourceId: fid,
      resourceType: 'FAMILY',
      type: 'FAMILY_INVITATION',
      state: 'ACTIVE',
      tokenHash: tokenHash(familyToken),
    })
    mocks.url.mockResolvedValue('https://example.invalid/signed-upload')
    mocks.source.mockImplementation(async (key) => {
      const b = objects.get(key)
      if (!b) throw new MediaError('Upload not found.', 503)
      return b
    })
    mocks.put.mockImplementation(async (key, body) => {
      objects.set(key, body)
    })
    mocks.read.mockImplementation(async (key) => {
      const b = objects.get(key)
      if (!b) throw new MediaError('Unavailable.', 404)
      return b
    })
    mocks.remove.mockImplementation(async (keys) => {
      for (const key of keys) objects.delete(key)
    })
  }, 30000)
  afterAll(async () => {
    vi.unstubAllEnvs()
    try {
      if (db) await db.dropDatabase()
    } finally {
      await client?.close()
    }
  }, 30000)
  test('keeps uploads invisible until normalized and commits quota exactly once under retry', async () => {
    const key = new ObjectId().toHexString(),
      init = await beginUpload(manager, aid.toHexString(), {
        uploadId: key,
        size: png.length,
        contentType: 'image/png',
        displayName: 'Guest',
        permission: true,
      })
    expect((await albumPhotos(manager, aid.toHexString())).photos).toHaveLength(0)
    expect((await mediaWorkspace(uid.toHexString())).reservedBytes).toBe(PHOTO_RESERVATION)
    const p = await db.collection('photos').findOne({ _id: new ObjectId(init['photoId']) })
    objects.set(p!['sourceKey'], png)
    await finishUpload(manager, aid.toHexString(), init['photoId'])
    await finishUpload(manager, aid.toHexString(), init['photoId'])
    const again = await beginUpload(manager, aid.toHexString(), {
      uploadId: key,
      size: png.length,
      contentType: 'image/png',
      displayName: 'Guest',
      permission: true,
    })
    expect(again).toMatchObject({ complete: true })
    expect((await albumPhotos(manager, aid.toHexString())).photos).toHaveLength(1)
    const w = await mediaWorkspace(uid.toHexString())
    expect(w.reservedBytes).toBe(0)
    expect(w.usedBytes).toBeGreaterThan(0)
    expect(w.albums[0]?.photoCount).toBe(1)
    expect(objects.has(p!['sourceKey'])).toBe(false)
  })
  test('separates viewer and uploader permissions and does not leak paths or private fields', async () => {
    const viewer = await mint(),
      uploader = await mint('ALBUM_UPLOAD')
    await upload()
    expect((await guestMedia(viewer)).albums).toHaveLength(1)
    expect((await guestMedia(uploader)).albums[0]?.coverPhotoId).toBeNull()
    await expect(albumPhotos(uploader, aid.toHexString())).rejects.toMatchObject({ status: 403 })
    await expect(
      beginUpload(viewer, aid.toHexString(), {
        uploadId: new ObjectId().toHexString(),
        size: png.length,
        contentType: 'image/png',
        permission: true,
      }),
    ).rejects.toMatchObject({ status: 403 })
    const dto = JSON.stringify(await albumPhotos(viewer, aid.toHexString()))
    expect(dto).not.toContain('media/')
    expect(dto).not.toContain('PRIVATE')
    expect(dto).not.toContain(uid.toHexString())
  })
  test('filters invitation albums by visibility and assigned published events', async () => {
    const ids = [new ObjectId(), new ObjectId(), new ObjectId()]
    await db.collection('albums').insertMany([
      {
        _id: ids[0]!,
        storageBucket: process.env['R2_BUCKET_NAME'] || 'unconfigured',
        position: 1,
        weddingId: wid,
        title: 'Unlisted',
        state: 'PUBLISHED',
        visibility: 'UNLISTED',
        eventId: null,
      },
      {
        _id: ids[1]!,
        storageBucket: process.env['R2_BUCKET_NAME'] || 'unconfigured',
        position: 2,
        weddingId: wid,
        title: 'Assigned',
        state: 'PUBLISHED',
        visibility: 'PUBLIC_WITHIN_WEDDING',
        eventId: eid,
      },
      {
        _id: ids[2]!,
        storageBucket: process.env['R2_BUCKET_NAME'] || 'unconfigured',
        position: 3,
        weddingId: wid,
        title: 'Other event',
        state: 'PUBLISHED',
        visibility: 'PUBLIC_WITHIN_WEDDING',
        eventId: new ObjectId(),
      },
    ])
    const actor = { token: familyToken, kind: 'invitation' as const }
    expect((await guestMedia(actor)).albums.map((a) => a.title)).toEqual(['Haldi', 'Assigned'])
    await expect(albumPhotos(actor, ids[0]!.toHexString())).rejects.toMatchObject({ status: 404 })
    await db.collection('events').updateOne({ _id: eid }, { $set: { state: 'DRAFT' } })
    expect((await guestMedia(actor)).albums.map((a) => a.title)).toEqual(['Haldi'])
  })
  test('replaces/revokes only the requested link and preserves existing photos', async () => {
    const view = await mint(),
      uploader = await mint('ALBUM_UPLOAD')
    await upload()
    await mutate('link', { type: 'ALBUM_VIEW', operation: 'rotate' })
    await expect(guestMedia(view)).rejects.toMatchObject({ status: 404 })
    expect((await guestMedia(uploader)).albums).toHaveLength(1)
    await mutate('link', { type: 'ALBUM_UPLOAD', operation: 'revoke' })
    await expect(guestMedia(uploader)).rejects.toMatchObject({ status: 404 })
    expect((await albumPhotos(manager, aid.toHexString())).photos).toHaveLength(1)
  })
  test('rechecks capability revocation after processing and never publishes a revoked upload', async () => {
    const uploader = await mint('ALBUM_UPLOAD'),
      key = new ObjectId().toHexString(),
      init = await beginUpload(uploader, aid.toHexString(), {
        uploadId: key,
        size: png.length,
        contentType: 'image/png',
        displayName: '',
        permission: true,
      }),
      p = await db.collection('photos').findOne({ _id: new ObjectId(init['photoId']) })
    objects.set(p!['sourceKey'], png)
    let revoked = false
    mocks.put.mockImplementation(async (k, b) => {
      objects.set(k, b)
      if (!revoked) {
        revoked = true
        await db
          .collection('capabilityTokens')
          .updateMany({ type: 'ALBUM_UPLOAD' }, { $set: { state: 'REVOKED' } })
      }
    })
    await expect(finishUpload(uploader, aid.toHexString(), init['photoId'])).rejects.toMatchObject({
      status: 404,
    })
    expect((await albumPhotos(manager, aid.toHexString())).photos).toHaveLength(0)
    expect((await mediaWorkspace(uid.toHexString())).reservedBytes).toBe(0)
  })
  test('reserves storage atomically under concurrent upload requests', async () => {
    await db
      .collection('weddings')
      .updateOne({ _id: wid }, { $set: { 'storage.limitBytes': PHOTO_RESERVATION } })
    const results = await Promise.allSettled([
      beginUpload(manager, aid.toHexString(), {
        uploadId: new ObjectId().toHexString(),
        size: png.length,
        contentType: 'image/png',
        permission: true,
      }),
      beginUpload(manager, aid.toHexString(), {
        uploadId: new ObjectId().toHexString(),
        size: png.length,
        contentType: 'image/png',
        permission: true,
      }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect((await mediaWorkspace(uid.toHexString())).reservedBytes).toBe(PHOTO_RESERVATION)
  })
  test('releases reservations for malformed photos and expired uploads', async () => {
    await expect(
      upload(manager, new ObjectId().toHexString(), Buffer.from('not an image')),
    ).rejects.toMatchObject({ status: 422 })
    expect((await mediaWorkspace(uid.toHexString())).reservedBytes).toBe(0)
    await beginUpload(manager, aid.toHexString(), {
      uploadId: new ObjectId().toHexString(),
      size: png.length,
      contentType: 'image/png',
      permission: true,
    })
    await db
      .collection('photos')
      .updateMany({ state: 'STAGING' }, { $set: { uploadExpiresAt: new Date(0) } })
    await reapUploads(wid)
    expect((await mediaWorkspace(uid.toHexString())).reservedBytes).toBe(0)
  })
  test('keeps transient failures retryable without new reservations or duplicate photos', async () => {
    const init = await beginUpload(manager, aid.toHexString(), {
      uploadId: new ObjectId().toHexString(),
      size: png.length,
      contentType: 'image/png',
      permission: true,
    })
    await expect(finishUpload(manager, aid.toHexString(), init['photoId'])).rejects.toMatchObject({
      status: 503,
    })
    const p = await db.collection('photos').findOne({ _id: new ObjectId(init['photoId']) })
    expect(p?.['state']).toBe('STAGING')
    objects.set(p!['sourceKey'], png)
    await finishUpload(manager, aid.toHexString(), init['photoId'])
    expect((await mediaWorkspace(uid.toHexString())).reservedBytes).toBe(0)
  })
  test('deletes a photo from delivery before releasing quota after successful cleanup', async () => {
    const { photo } = await upload(),
      viewer = await mint()
    await mutate('deletePhoto', { photoId: photo!._id.toHexString() })
    await expect(
      photoImage(viewer, aid.toHexString(), photo!._id.toHexString(), 'display'),
    ).rejects.toMatchObject({ status: 404 })
    await drainCleanup(wid, 20)
    expect((await mediaWorkspace(uid.toHexString())).usedBytes).toBe(0)
    expect(objects.size).toBe(0)
  })
  test('retries failed storage deletion durably', async () => {
    const { photo } = await upload()
    mocks.remove.mockRejectedValue(new Error('Storage unavailable'))
    await mutate('deletePhoto', { photoId: photo!._id.toHexString() })
    await drainCleanup(wid, 3)
    expect((await db.collection('photos').findOne({ _id: photo!._id }))?.['state']).toBe('DELETING')
    mocks.remove.mockImplementation(async (keys) => {
      for (const k of keys) objects.delete(k)
    })
    await jobs(db).updateMany({ state: 'PENDING' }, { $set: { notBefore: new Date(0) } })
    await drainCleanup(wid, 20)
    expect((await mediaWorkspace(uid.toHexString())).usedBytes).toBe(0)
  })
  test('deletes albums in bounded cleanup batches and revokes both capabilities', async () => {
    const view = await mint(),
      up = await mint('ALBUM_UPLOAD')
    await upload()
    await mutate('deleteAlbum')
    await expect(guestMedia(view)).rejects.toMatchObject({ status: 404 })
    await expect(guestMedia(up)).rejects.toMatchObject({ status: 404 })
    await drainCleanup(wid, 30)
    expect((await mediaWorkspace(uid.toHexString())).albums).toHaveLength(0)
    expect((await mediaWorkspace(uid.toHexString())).usedBytes).toBe(0)
  })
  test('preserves archived viewing but blocks uploads and manager edits', async () => {
    const view = await mint(),
      up = await mint('ALBUM_UPLOAD')
    await upload()
    await db.collection('weddings').updateOne({ _id: wid }, { $set: { lifecycle: 'ARCHIVED' } })
    await db
      .collection('weddingMemberships')
      .updateOne({ userId: uid }, { $set: { occupiesActiveSlot: false } })
    expect((await albumPhotos(view, aid.toHexString())).photos).toHaveLength(1)
    expect((await guestMedia(up)).uploadClosed).toBe(true)
    await expect(
      beginUpload(up, aid.toHexString(), {
        uploadId: new ObjectId().toHexString(),
        size: png.length,
        contentType: 'image/png',
        permission: true,
      }),
    ).rejects.toMatchObject({ status: 403 })
    await expect(mutate('disable')).rejects.toMatchObject({ status: 403 })
  })
  test('detects stale edits and isolates foreign albums and photos', async () => {
    const foreign = new ObjectId()
    await db
      .collection('albums')
      .insertOne({ _id: foreign, weddingId: new ObjectId(), state: 'PUBLISHED' })
    await expect(albumPhotos(manager, foreign.toHexString())).rejects.toMatchObject({ status: 404 })
    await mutate('edit', { ...albumBody, title: 'New title' })
    await expect(
      mutateMedia(
        uid.toHexString(),
        { action: 'disable', albumId: aid.toHexString() },
        '"0"',
        randomUUID(),
      ),
    ).rejects.toMatchObject({ status: 409 })
    await expect(mutate('cover', { photoId: new ObjectId().toHexString() })).rejects.toMatchObject({
      status: 404,
    })
  })
  test('deduplicates manager retries and rejects reused keys with different edits', async () => {
    const key = randomUUID(),
      body = { action: 'edit', albumId: aid.toHexString(), ...albumBody }
    await mutateMedia(uid.toHexString(), body, '"0"', key)
    await mutateMedia(uid.toHexString(), body, '"0"', key)
    expect((await db.collection('albums').findOne({ _id: aid }))?.['version']).toBe(1)
    await expect(
      mutateMedia(uid.toHexString(), { ...body, title: 'Different' }, '"0"', key),
    ).rejects.toMatchObject({ status: 409 })
  })
  test('isolates album metadata, quota, and cleanup between R2 buckets sharing MongoDB', async () => {
    await upload()
    const before = await mediaWorkspace(uid.toHexString())
    expect(before.albums).toHaveLength(1)
    const bucket = process.env['R2_BUCKET_NAME']
    vi.stubEnv('R2_BUCKET_NAME', 'other-isolated-bucket')
    expect((await mediaWorkspace(uid.toHexString())).albums).toHaveLength(0)
    expect((await mediaWorkspace(uid.toHexString())).usedBytes).toBe(0)
    await expect(albumPhotos(manager, aid.toHexString())).rejects.toMatchObject({ status: 404 })
    expect(await drainCleanup(wid, 10)).toBe(0)
    if (bucket) vi.stubEnv('R2_BUCKET_NAME', bucket)
    else vi.stubEnv('R2_BUCKET_NAME', '')
    expect((await mediaWorkspace(uid.toHexString())).usedBytes).toBe(before.usedBytes)
  })
})
