// @vitest-environment node
// Opt-in: LIFAFA_RUN_DB_TESTS=1 node --env-file=.env.local node_modules/vitest/vitest.mjs run tests/unit/rsvp-mongodb.test.ts
// Uses and drops only a uniquely named temporary database; never writes the app database.
import { beforeAll, beforeEach, afterAll, describe, it, expect, vi } from 'vitest'
import { MongoClient, ObjectId, type Db } from 'mongodb'
import { randomBytes, randomUUID } from 'node:crypto'
const mock = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mock.database }))
import { guestRsvp, mutateRsvp, rsvpWorkspace } from '@/lib/rsvp/service'
import { invitationTokenHash } from '@/lib/invitations/tokens'
const suite = process.env['LIFAFA_RUN_DB_TESTS'] === '1' ? describe : describe.skip
suite('RSVP MongoDB transactions and authorization', () => {
  let client: MongoClient, db: Db
  const uid = new ObjectId(),
    wid = new ObjectId(),
    fid = new ObjectId(),
    otherFid = new ObjectId(),
    eid = new ObjectId(),
    draftId = new ObjectId(),
    otherEvent = new ObjectId(),
    capId = new ObjectId(),
    token = randomBytes(32).toString('base64url')
  const entry = (extra = {}) => ({
    eventId: eid.toHexString(),
    version: 0,
    response: 'ATTENDING',
    adults: 2,
    children: 1,
    message: 'See you there',
    confirmLarge: true,
    confirmDecline: true,
    ...extra,
  })
  const submit = (extra = {}, key = randomUUID()) =>
    mutateRsvp({ token }, { responses: [entry(extra)] }, key, null)
  beforeAll(async () => {
    client = await new MongoClient(process.env['MONGODB_URI']!).connect()
    db = client.db(`lifafa_rsvp_test_${randomUUID().replaceAll('-', '').slice(0, 16)}`)
    mock.database.mockResolvedValue({ client, db })
    await db
      .collection('familyEventRsvps')
      .createIndex({ weddingId: 1, familyId: 1, eventId: 1 }, { unique: true })
  }, 30000)
  beforeEach(async () => {
    for (const name of [
      'users',
      'weddings',
      'weddingMemberships',
      'families',
      'events',
      'familyEventRsvps',
      'capabilityTokens',
      'rsvpMutationReceipts',
    ])
      await db.collection(name).deleteMany({})
    await db.collection('users').insertOne({ _id: uid, name: 'Test manager' })
    await db.collection('weddings').insertOne({
      _id: wid,
      lifecycle: 'ACTIVE',
      invitationPublished: true,
      timeZone: 'Asia/Kolkata',
      rsvp: { state: 'OPEN', deadlineDate: '2000-01-01' },
    })
    await db.collection('weddingMemberships').insertOne({
      userId: uid,
      weddingId: wid,
      status: 'ACTIVE',
      role: 'ADMIN',
      occupiesActiveSlot: true,
    })
    await db.collection('families').insertMany([
      {
        _id: fid,
        weddingId: wid,
        state: 'ACTIVE',
        displayName: 'Test family',
        notes: 'PRIVATE NOTES',
        phoneE164: '+12025550100',
      },
      { _id: otherFid, weddingId: new ObjectId(), state: 'ACTIVE', displayName: 'Other wedding' },
    ])
    await db.collection('events').insertMany([
      { _id: eid, weddingId: wid, name: 'Haldi', state: 'PUBLISHED', position: 0 },
      { _id: draftId, weddingId: wid, name: 'Private draft', state: 'DRAFT', position: 1 },
      { _id: otherEvent, weddingId: new ObjectId(), name: 'Foreign event', state: 'PUBLISHED' },
    ])
    await db.collection('familyEventRsvps').insertMany(
      [eid, draftId].map((eventId) => ({
        weddingId: wid,
        familyId: fid,
        eventId,
        response: 'AWAITING',
        adults: 0,
        children: 0,
        version: 0,
      })),
    )
    await db.collection('capabilityTokens').insertOne({
      _id: capId,
      weddingId: wid,
      resourceId: fid,
      resourceType: 'FAMILY',
      type: 'FAMILY_INVITATION',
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
  it('exposes only assigned published responses and no private notes or manager IDs', async () => {
    const data = await guestRsvp(token)
    expect(data.responses).toHaveLength(1)
    expect(data.responses[0]?.eventName).toBe('Haldi')
    expect(JSON.stringify(data)).not.toContain('PRIVATE')
    expect(JSON.stringify(data)).not.toContain(uid.toHexString())
  })
  it('retries idempotently without double counting and rejects key reuse', async () => {
    const key = randomUUID()
    await submit({}, key)
    await submit({}, key)
    expect((await guestRsvp(token)).responses[0]).toMatchObject({
      adults: 2,
      children: 1,
      version: 1,
    })
    expect(await db.collection('familyEventRsvps').countDocuments({ eventId: eid })).toBe(1)
    await expect(submit({ adults: 4 }, key)).rejects.toMatchObject({ status: 409 })
  })
  it('allows only one of two concurrent stale edits to commit', async () => {
    const results = await Promise.allSettled([submit({ adults: 3 }), submit({ adults: 8 })])
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1)
    expect(results.filter((r) => r.status === 'rejected')).toHaveLength(1)
    expect((await guestRsvp(token)).responses[0]?.version).toBe(1)
  })
  it('rejects draft, foreign, and unassigned event submissions', async () => {
    for (const id of [draftId, otherEvent, new ObjectId()])
      await expect(submit({ eventId: id.toHexString() })).rejects.toMatchObject({ status: 409 })
    expect((await guestRsvp(token)).responses[0]?.response).toBe('AWAITING')
  })
  it('rejects revoked, rotated, expired, archived-family and unpublished links', async () => {
    for (const state of ['REVOKED', 'ROTATED']) {
      await db.collection('capabilityTokens').updateOne({ _id: capId }, { $set: { state } })
      await expect(submit()).rejects.toMatchObject({ status: 404 })
    }
    await db
      .collection('capabilityTokens')
      .updateOne({ _id: capId }, { $set: { state: 'ACTIVE', expiresAt: new Date(0) } })
    await expect(submit()).rejects.toMatchObject({ status: 404 })
    await db.collection('capabilityTokens').updateOne({ _id: capId }, { $unset: { expiresAt: 1 } })
    await db.collection('families').updateOne({ _id: fid }, { $set: { state: 'ARCHIVED' } })
    await expect(submit()).rejects.toMatchObject({ status: 404 })
    await db.collection('families').updateOne({ _id: fid }, { $set: { state: 'ACTIVE' } })
    await db
      .collection('weddings')
      .updateOne({ _id: wid }, { $set: { invitationPublished: false } })
    await expect(submit()).rejects.toMatchObject({ status: 404 })
  })
  it('keeps past deadlines informational; explicit closure blocks guests but permits manual corrections', async () => {
    await submit()
    await mutateRsvp(
      { userId: uid.toHexString() },
      { action: 'settings', deadline: '2000-01-01', closed: true },
      randomUUID(),
      '"0"',
    )
    await expect(submit({ version: 1 })).rejects.toMatchObject({ status: 409 })
    expect((await guestRsvp(token)).settings.closed).toBe(true)
    await mutateRsvp(
      { userId: uid.toHexString() },
      {
        familyId: fid.toHexString(),
        source: 'PHONE',
        responses: [entry({ version: 1, adults: 5 })],
      },
      randomUUID(),
      null,
    )
    expect((await guestRsvp(token)).responses[0]?.adults).toBe(5)
  })
  it('enforces Admin-only closure and optimistic settings versions', async () => {
    await db
      .collection('weddingMemberships')
      .updateOne({ userId: uid }, { $set: { role: 'ORGANISER' } })
    await expect(
      mutateRsvp(
        { userId: uid.toHexString() },
        { action: 'settings', deadline: '2027-02-05', closed: true },
        randomUUID(),
        '"0"',
      ),
    ).rejects.toMatchObject({ status: 403 })
    await mutateRsvp(
      { userId: uid.toHexString() },
      { action: 'settings', deadline: '2027-02-05', closed: false },
      randomUUID(),
      '"0"',
    )
    await expect(
      mutateRsvp(
        { userId: uid.toHexString() },
        { action: 'settings', deadline: '2027-02-06', closed: false },
        randomUUID(),
        '"0"',
      ),
    ).rejects.toMatchObject({ status: 409 })
  })
  it('archives into read-only mode while preserving guest viewing', async () => {
    await submit()
    await db.collection('weddings').updateOne({ _id: wid }, { $set: { lifecycle: 'ARCHIVED' } })
    expect((await guestRsvp(token)).settings.closed).toBe(true)
    expect((await rsvpWorkspace(uid.toHexString())).readOnly).toBe(true)
    await expect(submit({ version: 1 })).rejects.toMatchObject({ status: 403 })
    await expect(
      mutateRsvp(
        { userId: uid.toHexString() },
        { familyId: fid.toHexString(), source: 'MANUAL', responses: [entry({ version: 1 })] },
        randomUUID(),
        null,
      ),
    ).rejects.toMatchObject({ status: 403 })
  })
  it('requires decline confirmation and resets counts only after confirmation', async () => {
    await submit()
    await expect(
      submit({ version: 1, response: 'DECLINED', adults: 0, children: 0, confirmDecline: false }),
    ).rejects.toMatchObject({ status: 422 })
    await submit({ version: 1, response: 'DECLINED', adults: 0, children: 0 })
    expect((await guestRsvp(token)).responses[0]).toMatchObject({
      response: 'DECLINED',
      adults: 0,
      children: 0,
    })
  })
  it('flags confirmed large responses and resets review after count changes', async () => {
    await submit({ adults: 20, children: 0 })
    let data = await rsvpWorkspace(uid.toHexString())
    expect(data.families.find((f) => f.id === fid.toHexString())?.responses[0]?.needsReview).toBe(
      true,
    )
    await mutateRsvp(
      { userId: uid.toHexString() },
      { action: 'review', familyId: fid.toHexString(), eventId: eid.toHexString(), version: 1 },
      randomUUID(),
      null,
    )
    data = await rsvpWorkspace(uid.toHexString())
    expect(data.families.find((f) => f.id === fid.toHexString())?.responses[0]?.needsReview).toBe(
      false,
    )
    await submit({ adults: 21, children: 0, version: 2 })
    expect(
      (await rsvpWorkspace(uid.toHexString())).families.find((f) => f.id === fid.toHexString())
        ?.responses[0]?.needsReview,
    ).toBe(true)
  })
  it('rejects removed memberships and cross-wedding families', async () => {
    await expect(
      mutateRsvp(
        { userId: uid.toHexString() },
        { familyId: otherFid.toHexString(), source: 'MANUAL', responses: [entry()] },
        randomUUID(),
        null,
      ),
    ).rejects.toMatchObject({ status: 404 })
    await db
      .collection('weddingMemberships')
      .updateOne({ userId: uid }, { $set: { status: 'REMOVED' } })
    await expect(rsvpWorkspace(uid.toHexString())).rejects.toMatchObject({ status: 403 })
  })
  it('cancellation rejects pending guest writes and leaves response history unchanged', async () => {
    await submit()
    await db.collection('events').updateOne({ _id: eid }, { $set: { state: 'CANCELLED' } })
    await expect(submit({ version: 1 })).rejects.toMatchObject({ status: 409 })
    expect(await db.collection('familyEventRsvps').findOne({ eventId: eid })).toMatchObject({
      response: 'ATTENDING',
      adults: 2,
      version: 1,
    })
  })
  it('rolls back all event updates when one submitted version is stale', async () => {
    await db.collection('events').updateOne({ _id: draftId }, { $set: { state: 'PUBLISHED' } })
    await expect(
      mutateRsvp(
        { token },
        { responses: [entry(), entry({ eventId: draftId.toHexString(), version: 3 })] },
        randomUUID(),
        null,
      ),
    ).rejects.toMatchObject({ status: 409 })
    expect(await db.collection('familyEventRsvps').findOne({ eventId: eid })).toMatchObject({
      response: 'AWAITING',
      version: 0,
    })
  })
  it('preserves initially closed RSVP until an Admin explicitly opens it', async () => {
    await db.collection('weddings').updateOne({ _id: wid }, { $set: { rsvp: { state: 'CLOSED' } } })
    expect((await guestRsvp(token)).settings.closed).toBe(true)
    await expect(submit()).rejects.toMatchObject({ status: 409 })
    await mutateRsvp(
      { userId: uid.toHexString() },
      { action: 'settings', deadline: '', closed: false },
      randomUUID(),
      '"0"',
    )
    await submit()
    expect((await guestRsvp(token)).responses[0]?.response).toBe('ATTENDING')
  })
})
