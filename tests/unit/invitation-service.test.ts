// @vitest-environment node
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest'
import { ObjectId, type Document } from 'mongodb'
const mocks = vi.hoisted(() => ({ database: vi.fn() }))
vi.mock('@/lib/weddings', () => ({ weddingDatabase: mocks.database }))
import {
  mutateInvitation,
  mutateFamilyLink,
  guestInvitation,
  familyLink,
  previewInvitation,
} from '@/lib/invitations/service'
import { defaultInvitation } from '@/lib/invitation-validation'
const uid = new ObjectId(),
  wid = new ObjectId(),
  mid = new ObjectId(),
  fid = new ObjectId(),
  eid = new ObjectId(),
  key = '00000000-0000-4000-8000-000000000001'
let member: Document | null,
  wedding: Document | null,
  family: Document | null,
  cap: Document | null,
  published: number,
  eventRows: Document[],
  assignmentRows: Document[],
  receipt: Document | null
const weddingWrite = vi.fn(),
  familyWrite = vi.fn(),
  capInsert = vi.fn(),
  capUpdate = vi.fn(),
  eventFind = vi.fn()
beforeEach(() => {
  vi.clearAllMocks()
  vi.stubEnv('INVITATION_TOKEN_SECRET', 'test-secret'.repeat(8))
  member = { _id: mid, userId: uid, weddingId: wid, role: 'ADMIN' }
  wedding = {
    _id: wid,
    couple: { brideName: 'Asha', groomName: 'Dev' },
    startDate: new Date('2027-02-14'),
    primaryCity: { displayName: 'Jaipur' },
    lifecycle: 'ACTIVE',
    invitationPublished: true,
    invitation: { ...defaultInvitation, internalSecret: 'NEVER RETURN' },
    invitationVersion: 0,
  }
  family = {
    _id: fid,
    weddingId: wid,
    displayName: 'The Sharma Family',
    state: 'ACTIVE',
    notes: 'PRIVATE NOTES',
    phoneE164: '+12025550101',
    tags: ['SECRET TAG'],
    invitationLinkVersion: 0,
  }
  cap = null
  published = 1
  receipt = null
  eventRows = [
    {
      _id: eid,
      weddingId: wid,
      name: 'Haldi',
      state: 'PUBLISHED',
      date: '2027-02-14',
      startTimeTbc: true,
      venue: { name: 'Garden' },
      privatePlannerNote: 'SECRET',
    },
  ]
  assignmentRows = [{ eventId: eid }]
  const cursor = (rows: Document[]) => ({
    sort: () => ({ limit: () => ({ toArray: async () => rows }) }),
    limit: () => ({ toArray: async () => rows }),
  })
  eventFind.mockImplementation((scope: Document) => {
    expect(scope['weddingId']).toEqual(wid)
    expect(scope['state']).toBe('PUBLISHED')
    return cursor(eventRows)
  })
  capInsert.mockImplementation(async (doc: Document) => {
    cap = doc
  })
  const session = { withTransaction: async (fn: () => unknown) => fn(), endSession: vi.fn() }
  mocks.database.mockResolvedValue({
    client: { startSession: () => session },
    db: {
      collection: (name: string) =>
        name === 'weddingMemberships'
          ? { findOne: async () => member, updateOne: vi.fn() }
          : name === 'weddings'
            ? { findOne: async () => wedding, updateOne: weddingWrite }
            : name === 'families'
              ? {
                  findOne: async (scope: Document) => {
                    expect(scope['weddingId']).toEqual(wid)
                    return family
                  },
                  updateOne: familyWrite,
                }
              : name === 'events'
                ? { countDocuments: async () => published, find: eventFind }
                : name === 'familyEventRsvps'
                  ? {
                      find: (scope: Document) => {
                        expect(scope['weddingId']).toEqual(wid)
                        expect(scope['familyId']).toEqual(fid)
                        return cursor(assignmentRows)
                      },
                    }
                  : name === 'invitationMutationReceipts'
                    ? {
                        findOne: async () => receipt,
                        insertOne: async (doc: Document) => {
                          receipt = doc
                        },
                      }
                    : { findOne: async () => cap, insertOne: capInsert, updateMany: capUpdate },
    },
  })
})
afterEach(() => vi.unstubAllEnvs())
describe('invitation authorization and guest privacy', () => {
  it('requires active membership', async () => {
    member = null
    await expect(
      mutateInvitation(uid.toHexString(), 'save', defaultInvitation, '"0"', key),
    ).rejects.toMatchObject({ status: 403 })
  })
  it('allows Organiser content editing but restricts publication and wedding details to Admins', async () => {
    member!['role'] = 'ORGANISER'
    await mutateInvitation(uid.toHexString(), 'save', defaultInvitation, '"0"', key)
    expect(weddingWrite).toHaveBeenCalled()
    await expect(
      mutateInvitation(uid.toHexString(), 'publish', {}, '"0"', key),
    ).rejects.toMatchObject({ status: 403 })
    await expect(
      mutateInvitation(
        uid.toHexString(),
        'profile',
        { brideName: 'Asha', groomName: 'Dev', weddingDate: '2027-02-14', city: 'Jaipur' },
        '"0"',
        key,
      ),
    ).rejects.toMatchObject({ status: 403 })
  })
  it('requires readiness and optimistic versions for publication', async () => {
    published = 0
    await expect(mutateInvitation(uid.toHexString(), 'publish', {}, '"0"', key)).rejects.toThrow(
      'at least one event',
    )
    published = 1
    wedding!['invitationVersion'] = 1
    await expect(
      mutateInvitation(uid.toHexString(), 'publish', {}, '"0"', key),
    ).rejects.toMatchObject({ status: 409 })
  })
  it('updates profile prerequisites without publishing', async () => {
    await mutateInvitation(
      uid.toHexString(),
      'profile',
      { brideName: 'Asha', groomName: 'Dev', weddingDate: '2027-02-14', city: 'Jaipur' },
      '"0"',
      key,
    )
    expect(weddingWrite.mock.calls.at(-1)?.[1].$set).toMatchObject({
      couple: { brideName: 'Asha', groomName: 'Dev' },
      primaryCity: { displayName: 'Jaipur' },
    })
    expect(weddingWrite.mock.calls.at(-1)?.[1].$set.invitationPublished).toBeUndefined()
  })
  it('generates hashed capabilities with no raw token persisted and replays requests once', async () => {
    await mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'generate', '"0"', key)
    expect(capInsert).toHaveBeenCalledTimes(1)
    expect(cap).toMatchObject({
      weddingId: wid,
      resourceId: fid,
      type: 'FAMILY_INVITATION',
      state: 'ACTIVE',
    })
    expect(cap?.['tokenHash']).toMatch(/^[a-f0-9]{64}$/)
    expect(cap?.['token']).toBeUndefined()
    await mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'generate', '"0"', key)
    expect(capInsert).toHaveBeenCalledTimes(1)
  })
  it('rejects foreign family IDs and families without eligible events', async () => {
    family = null
    await expect(
      mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'generate', '"0"', key),
    ).rejects.toMatchObject({ status: 404 })
    family = { _id: fid, state: 'ARCHIVED' }
    await expect(
      mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'generate', '"0"', key),
    ).rejects.toThrow('Restore')
    family['state'] = 'ACTIVE'
    published = 0
    await expect(
      mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'generate', '"0"', key),
    ).rejects.toThrow('published event')
  })
  it('rotates the old capability and resets manual sent status without deleting RSVP data', async () => {
    cap = { _id: new ObjectId(), state: 'ACTIVE' }
    await mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'rotate', '"0"', key)
    expect(capUpdate.mock.calls[0]?.[1].$set.state).toBe('ROTATED')
    expect(capInsert.mock.calls[0]?.[0].rotatedFromId).toBeDefined()
    expect(familyWrite.mock.calls.at(-1)?.[1].$set.lastMarkedSentAt).toBeNull()
  })
  it('recovers active links only with the matching configured secret', async () => {
    await mutateFamilyLink(uid.toHexString(), fid.toHexString(), 'generate', '"0"', key)
    const recovered = await familyLink(uid.toHexString(), fid.toHexString())
    expect(recovered.urlToken).toMatch(/^[A-Za-z0-9_-]{43}$/)
    vi.stubEnv('INVITATION_TOKEN_SECRET', 'different-secret'.repeat(8))
    expect((await familyLink(uid.toHexString(), fid.toHexString())).keyChanged).toBe(true)
  })
  it('returns a minimal guest DTO containing only assigned published event details', async () => {
    cap = { _id: new ObjectId(), weddingId: wid, resourceId: fid }
    const dto = await guestInvitation('a'.repeat(43))
    expect(dto?.familyName).toBe('The Sharma Family')
    expect(dto?.events).toHaveLength(1)
    const json = JSON.stringify(dto)
    for (const forbidden of [
      'PRIVATE NOTES',
      'SECRET TAG',
      'internalSecret',
      'privatePlannerNote',
      wid.toHexString(),
      fid.toHexString(),
      '+12025550101',
    ])
      expect(json).not.toContain(forbidden)
    expect(eventFind.mock.calls[0]?.[0]._id.$in).toEqual([eid])
  })
  it('fails closed for missing/revoked capabilities, missing family, unpublished wedding, and no visible events', async () => {
    expect(await guestInvitation('bad')).toBeNull()
    expect(await guestInvitation('a'.repeat(43))).toBeNull()
    cap = { weddingId: wid, resourceId: fid }
    family = null
    expect(await guestInvitation('a'.repeat(43))).toBeNull()
    family = { _id: fid, displayName: 'A' }
    wedding = null
    expect(await guestInvitation('a'.repeat(43))).toBeNull()
    wedding = { _id: wid }
    eventRows = []
    expect(await guestInvitation('a'.repeat(43))).toBeNull()
  })
  it('uses tenant-scoped family previews without exposing other events', async () => {
    const preview = await previewInvitation(uid.toHexString(), fid.toHexString())
    expect(preview.familyName).toBe('The Sharma Family')
    expect(eventFind.mock.calls[0]?.[0]._id.$in).toEqual([eid])
  })
})
