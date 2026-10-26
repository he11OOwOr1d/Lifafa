// @vitest-environment node
// Opt-in: LIFAFA_RUN_DB_TESTS=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/unit/buffet-mongodb.test.ts
// Creates and drops only a uniquely named temporary database.
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { randomUUID, randomBytes } from 'node:crypto'
const mocks = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
import { buffetWorkspace, mutateBuffet } from '@/lib/buffet/service'
import { guestInvitation } from '@/lib/invitations/service'
import { invitationTokenHash } from '@/lib/invitations/tokens'
import { listEvents, saveEvent } from '@/lib/events/service'
const suite = process.env['LIFAFA_RUN_DB_TESTS'] === '1' ? describe : describe.skip
suite('buffet MongoDB access, concurrency and invitation integration', () => {
  let db: Db, client: MongoClient
  const uid = new ObjectId(),
    wid = new ObjectId(),
    eid = new ObjectId(),
    fid = new ObjectId(),
    draftId = new ObjectId(),
    foreignId = new ObjectId(),
    token = randomBytes(32).toString('base64url')
  const menu = {
    sections: [
      {
        id: new ObjectId().toHexString(),
        title: 'Drinks',
        dishes: [
          { id: new ObjectId().toHexString(), name: 'Jaljeera' },
          { id: new ObjectId().toHexString(), name: 'Rose sherbet' },
        ],
      },
      {
        id: new ObjectId().toHexString(),
        title: 'Desserts',
        dishes: [{ id: new ObjectId().toHexString(), name: 'Kulfi' }],
      },
    ],
  }
  const save = (value = menu, version = 0, key = randomUUID()) =>
    mutateBuffet(uid.toHexString(), eid.toHexString(), 'save', value, `"${version}"`, key)
  beforeAll(async () => {
    client = await new MongoClient(process.env['MONGODB_URI']!).connect()
    db = client.db(`lifafa_menu_${randomUUID().replaceAll('-', '').slice(0, 16)}`)
    mocks.database.mockResolvedValue({ db, client })
  }, 30000)
  beforeEach(async () => {
    for (const name of [
      'weddings',
      'weddingMemberships',
      'events',
      'families',
      'familyEventRsvps',
      'capabilityTokens',
      'buffetMutationReceipts',
    ])
      await db.collection(name).deleteMany({})
    await db
      .collection('weddings')
      .insertOne({
        _id: wid,
        lifecycle: 'ACTIVE',
        timeZone: 'Asia/Kolkata',
        invitationPublished: true,
        couple: { brideName: 'Asha', groomName: 'Dev' },
      })
    await db
      .collection('weddingMemberships')
      .insertOne({
        userId: uid,
        weddingId: wid,
        status: 'ACTIVE',
        occupiesActiveSlot: true,
        role: 'ORGANISER',
      })
    await db.collection('events').insertMany([
      {
        _id: eid,
        weddingId: wid,
        name: 'Haldi',
        state: 'PUBLISHED',
        version: 0,
        buffet: { enabled: false, sections: [] },
      },
      { _id: draftId, weddingId: wid, name: 'Draft dinner', state: 'DRAFT', version: 0 },
      {
        _id: foreignId,
        weddingId: new ObjectId(),
        name: 'Other wedding',
        state: 'PUBLISHED',
        version: 0,
      },
    ])
    await db
      .collection('families')
      .insertOne({
        _id: fid,
        weddingId: wid,
        state: 'ACTIVE',
        displayName: 'Sharma family',
        notes: 'PRIVATE',
      })
    await db
      .collection('familyEventRsvps')
      .insertMany(
        [eid, draftId].map((eventId) => ({
          weddingId: wid,
          familyId: fid,
          eventId,
          response: 'ATTENDING',
          adults: 2,
          children: 1,
          version: 3,
        })),
      )
    await db
      .collection('capabilityTokens')
      .insertOne({
        weddingId: wid,
        resourceId: fid,
        type: 'FAMILY_INVITATION',
        resourceType: 'FAMILY',
        state: 'ACTIVE',
        tokenHash: invitationTokenHash(token),
      })
  }, 30000)
  afterAll(async () => {
    try {
      if (db) await db.dropDatabase()
    } finally {
      await client?.close()
    }
  }, 30000)
  it('saves ordered sections and dishes and projects only guest-safe text', async () => {
    await save()
    const manager = await buffetWorkspace(uid.toHexString(), eid.toHexString())
    expect(manager.menu).toEqual(menu)
    const doc = await db.collection('events').findOne({ _id: eid })
    expect(doc?.['buffet'].sections.map((s: { position: number }) => s.position)).toEqual([0, 1])
    const invitation = await guestInvitation(token)
    expect(invitation?.events).toHaveLength(1)
    expect(invitation?.events[0]?.buffet).toEqual({
      sections: [
        { title: 'Drinks', dishes: ['Jaljeera', 'Rose sherbet'] },
        { title: 'Desserts', dishes: ['Kulfi'] },
      ],
    })
    expect(JSON.stringify(invitation)).not.toContain(menu.sections[0]!.id)
    expect(JSON.stringify(invitation)).not.toContain('PRIVATE')
  })
  it('deduplicates retries and rejects reused keys with a different payload', async () => {
    const key = randomUUID()
    await save(menu, 0, key)
    await save(menu, 0, key)
    expect((await buffetWorkspace(uid.toHexString(), eid.toHexString())).event.version).toBe(1)
    await expect(save({ sections: [...menu.sections].reverse() }, 0, key)).rejects.toMatchObject({
      status: 409,
    })
  })
  it('serializes competing menu saves and preserves the winning menu', async () => {
    const results = await Promise.allSettled([
      save(),
      save({ sections: [...menu.sections].reverse() }),
    ])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1)
    expect((await buffetWorkspace(uid.toHexString(), eid.toHexString())).event.version).toBe(1)
  })
  it('detects concurrent event metadata changes without overwriting them', async () => {
    await db
      .collection('events')
      .updateOne({ _id: eid }, { $set: { name: 'Updated Haldi' }, $inc: { version: 1 } })
    await expect(save()).rejects.toMatchObject({ status: 409 })
    expect((await buffetWorkspace(uid.toHexString(), eid.toHexString())).event.name).toBe(
      'Updated Haldi',
    )
  })
  it('removes only the menu and preserves event details, assignments and RSVP history', async () => {
    await save()
    await mutateBuffet(uid.toHexString(), eid.toHexString(), 'remove', {}, '"1"', randomUUID())
    expect((await buffetWorkspace(uid.toHexString(), eid.toHexString())).menu.sections).toEqual([])
    expect((await guestInvitation(token))?.events[0]?.buffet).toBeUndefined()
    expect(await db.collection('familyEventRsvps').findOne({ eventId: eid })).toMatchObject({
      response: 'ATTENDING',
      adults: 2,
      children: 1,
      version: 3,
    })
    expect(await db.collection('events').findOne({ _id: eid })).toMatchObject({
      name: 'Haldi',
      state: 'PUBLISHED',
    })
  })
  it('keeps draft menus private and shows changes once the assigned event is published', async () => {
    await mutateBuffet(uid.toHexString(), draftId.toHexString(), 'save', menu, '"0"', randomUUID())
    expect((await guestInvitation(token))?.events).toHaveLength(1)
    await db.collection('events').updateOne({ _id: draftId }, { $set: { state: 'PUBLISHED' } })
    expect(
      (await guestInvitation(token))?.events.find((e) => e.name === 'Draft dinner')?.buffet,
    ).toBeDefined()
    await db.collection('familyEventRsvps').deleteOne({ eventId: draftId })
    expect((await guestInvitation(token))?.events).toHaveLength(1)
  })
  it('blocks cross-wedding access, inactive members and unsupported roles', async () => {
    await expect(buffetWorkspace(uid.toHexString(), foreignId.toHexString())).rejects.toMatchObject(
      { status: 404 },
    )
    await expect(
      mutateBuffet(uid.toHexString(), foreignId.toHexString(), 'save', menu, '"0"', randomUUID()),
    ).rejects.toMatchObject({ status: 404 })
    await db
      .collection('weddingMemberships')
      .updateOne({ userId: uid }, { $set: { role: 'VIEWER' } })
    await expect(save()).rejects.toMatchObject({ status: 403 })
    await db
      .collection('weddingMemberships')
      .updateOne({ userId: uid }, { $set: { role: 'ADMIN', status: 'REMOVED' } })
    await expect(save()).rejects.toMatchObject({ status: 403 })
  })
  it('blocks writes to cancelled events and archived weddings while preserving reads', async () => {
    await save()
    await db.collection('events').updateOne({ _id: eid }, { $set: { state: 'CANCELLED' } })
    expect((await buffetWorkspace(uid.toHexString(), eid.toHexString())).readOnly).toBe(true)
    await expect(save(menu, 1)).rejects.toMatchObject({ status: 403 })
    await db.collection('events').updateOne({ _id: eid }, { $set: { state: 'PUBLISHED' } })
    await db.collection('weddings').updateOne({ _id: wid }, { $set: { lifecycle: 'ARCHIVED' } })
    await db
      .collection('weddingMemberships')
      .updateOne({ userId: uid }, { $set: { occupiesActiveSlot: false } })
    expect((await buffetWorkspace(uid.toHexString(), eid.toHexString())).readOnly).toBe(true)
    expect(
      (await listEvents(uid.toHexString(), true)).find((e) => e.id === eid.toHexString())?.buffet,
    ).toBeDefined()
    await expect(save(menu, 1)).rejects.toMatchObject({ status: 403 })
    await expect(
      saveEvent(uid.toHexString(), { version: 1, name: 'Changed' }, eid.toHexString()),
    ).rejects.toMatchObject({ status: 403 })
    expect((await guestInvitation(token))?.events[0]?.buffet).toBeDefined()
  })
})
