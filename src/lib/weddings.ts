import { ObjectId } from 'mongodb'
import clientPromise from '@/lib/mongodb'

export type WeddingSummary = {
  lifecycle?: 'DRAFT' | 'ACTIVE' | 'ARCHIVED'
  role?: 'ADMIN' | 'ORGANISER'
  timeZone?: string
  title: string
  brideName: string
  groomName: string
  weddingDate: string | null
  city: string
}

let indexes: Promise<unknown> | undefined
export async function weddingDatabase() {
  const client = await clientPromise
  const db = client.db(process.env['MONGODB_DB_NAME'] || 'lifafa')
  indexes ??= Promise.all([
    db.collection('mediaStorage').createIndex({ weddingId: 1, storageBucket: 1 }),
    db
      .collection('albums')
      .createIndex({ weddingId: 1, storageBucket: 1, state: 1, visibility: 1, position: 1 }),
    db.collection('photos').createIndex({ weddingId: 1, idempotencyKey: 1 }, { unique: true }),
    db.collection('photos').createIndex({ weddingId: 1, albumId: 1, state: 1, _id: 1 }),
    db.collection('photos').createIndex({ state: 1, uploadExpiresAt: 1, leaseUntil: 1 }),
    db.collection('mediaCleanupJobs').createIndex({ state: 1, notBefore: 1 }),
    db
      .collection('mediaMutationReceipts')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }),
    db
      .collection('rsvpMutationReceipts')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }),
    db
      .collection('buffetMutationReceipts')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }),
    db.collection('capabilityTokens').createIndex({ tokenHash: 1 }, { unique: true }),
    db
      .collection('capabilityTokens')
      .createIndex({ weddingId: 1, resourceType: 1, resourceId: 1, type: 1, state: 1 }),
    db
      .collection('invitationMutationReceipts')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }),
    db.collection('families').createIndex({ weddingId: 1, state: 1, normalizedDisplayName: 1 }),
    db.collection('families').createIndex({ weddingId: 1, phoneE164: 1 }),
    db.collection('families').createIndex({ weddingId: 1, emailCanonical: 1 }),
    db
      .collection('familyEventRsvps')
      .createIndex({ weddingId: 1, familyId: 1, eventId: 1 }, { unique: true }),
    db.collection('familyImports').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    db
      .collection('familyMutationReceipts')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }),
    db.collection('expenses').createIndex({ weddingId: 1, categoryId: 1, status: 1 }),
    db
      .collection('budgetCategories')
      .createIndex(
        { weddingId: 1, normalizedName: 1 },
        { unique: true, partialFilterExpression: { state: 'ACTIVE' } },
      ),
    db
      .collection('budgetMutationReceipts')
      .createIndex({ createdAt: 1 }, { expireAfterSeconds: 2592000 }),
    db.collection('tasks').createIndex({ weddingId: 1, status: 1, dueAt: 1 }),
    db.collection('tasks').createIndex({ weddingId: 1, assigneeUserId: 1, status: 1 }),
    db.collection('tasks').createIndex({ weddingId: 1, eventId: 1, status: 1 }),
    db.collection('events').createIndex({ weddingId: 1, position: 1 }),
    db.collection('weddingMemberships').createIndex(
      { userId: 1 },
      {
        unique: true,
        partialFilterExpression: { occupiesActiveSlot: true },
        name: 'one_active_wedding_per_user',
      },
    ),
    db.collection('weddingMemberships').createIndex({ weddingId: 1, userId: 1 }, { unique: true }),
  ]).catch((error) => {
    indexes = undefined
    throw error
  })
  await indexes
  return { client, db }
}

export async function currentWedding(
  userId: string,
  includeArchived = false,
): Promise<WeddingSummary | null> {
  if (!ObjectId.isValid(userId)) return null
  const { db } = await weddingDatabase()
  const membership = await db.collection('weddingMemberships').findOne(
    {
      userId: new ObjectId(userId),
      status: 'ACTIVE',
      ...(includeArchived ? {} : { occupiesActiveSlot: true }),
    },
    { sort: { occupiesActiveSlot: -1, createdAt: -1 } },
  )
  if (!membership) return null
  const wedding = await db.collection('weddings').findOne({
    _id: membership['weddingId'],
    lifecycle: { $in: includeArchived ? ['DRAFT', 'ACTIVE', 'ARCHIVED'] : ['DRAFT', 'ACTIVE'] },
  })
  if (!wedding) return null
  return {
    lifecycle: wedding['lifecycle'],
    role: membership['role'],
    timeZone: wedding['timeZone'] || 'Asia/Kolkata',
    title: wedding['title'],
    brideName: wedding['couple'].brideName,
    groomName: wedding['couple'].groomName,
    weddingDate: wedding['startDate'] ? wedding['startDate'].toISOString().slice(0, 10) : null,
    city: wedding['primaryCity']?.displayName || '',
  }
}

export { validateWedding } from './wedding-validation'
