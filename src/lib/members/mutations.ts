import { ObjectId } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import { MemberError } from './service'

type Receipt = { _id: string; fingerprint: string; createdAt: Date }
export async function updateMember(
  actorId: string,
  memberId: string,
  action: 'role' | 'remove',
  body: unknown,
  ifMatch: string | null,
  requestKey: string | null,
) {
  if (!ObjectId.isValid(memberId)) throw new MemberError('Member not found.', 404)
  if (!ifMatch || !/^"\d+"$/.test(ifMatch))
    throw new MemberError('Reload the team before making this change.', 428)
  const version = Number(ifMatch.slice(1, -1))
  if (!Number.isSafeInteger(version)) throw new MemberError('Invalid member version.')
  const role = body && typeof body === 'object' ? (body as Record<string, unknown>)['role'] : null
  if (action === 'role' && role !== 'ADMIN' && role !== 'ORGANISER')
    throw new MemberError('Choose Admin or Organiser.')
  if (action === 'remove' && (!requestKey || !/^[a-f0-9-]{36}$/i.test(requestKey)))
    throw new MemberError('A valid removal request key is required.')
  const { client, db } = await weddingDatabase()
  const fingerprint = `${memberId}:${version}:remove`
  const receiptId = `${actorId}:${requestKey}`
  const receipts = db.collection<Receipt>('memberMutationReceipts')
  const transaction = client.startSession()
  let self = false
  try {
    await transaction.withTransaction(async () => {
      if (action === 'remove') {
        const receipt = await receipts.findOne({ _id: receiptId }, { session: transaction })
        if (receipt) {
          if (receipt.fingerprint !== fingerprint)
            throw new MemberError('This request key was already used for another removal.', 409)
          return
        }
      }
      const members = db.collection('weddingMemberships')
      const actor = await members.findOne(
        { userId: new ObjectId(actorId), status: 'ACTIVE', occupiesActiveSlot: true },
        { session: transaction },
      )
      if (!actor || actor['role'] !== 'ADMIN')
        throw new MemberError('Only Admins can manage members.', 403)
      // All membership changes write this shared document, preventing concurrent
      // Admin demotions/removals from each observing a different remaining Admin.
      const locked = await db
        .collection('weddings')
        .updateOne(
          { _id: actor['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } },
          { $inc: { membershipVersion: 1 } },
          { session: transaction },
        )
      if (!locked.matchedCount) throw new MemberError('This wedding is unavailable.', 403)
      const target = await members.findOne(
        { _id: new ObjectId(memberId), weddingId: actor['weddingId'], status: 'ACTIVE' },
        { session: transaction },
      )
      if (!target) throw new MemberError('Member not found.', 404)
      if ((target['version'] ?? 0) !== version)
        throw new MemberError('This member changed. Reload the team and try again.', 412)
      if (target['role'] === 'ADMIN' && (action === 'remove' || role !== 'ADMIN')) {
        const admins = await members.countDocuments(
          { weddingId: actor['weddingId'], status: 'ACTIVE', role: 'ADMIN' },
          { session: transaction },
        )
        if (admins <= 1)
          throw new MemberError('Keep at least one Admin. Promote another member first.', 409)
      }
      const now = new Date()
      self = target['userId'].toHexString() === actorId
      await members.updateOne(
        { _id: target._id },
        {
          $set:
            action === 'remove'
              ? {
                  status: 'REMOVED',
                  occupiesActiveSlot: false,
                  removedAt: now,
                  removedBy: new ObjectId(actorId),
                  updatedAt: now,
                }
              : { role, updatedAt: now },
          $inc: { version: 1 },
        },
        { session: transaction },
      )
      if (action === 'remove' || (target['role'] === 'ADMIN' && role !== 'ADMIN')) {
        const user = await db
          .collection('users')
          .findOne({ _id: target['userId'] }, { session: transaction })
        await db
          .collection('memberInvitations')
          .updateMany(
            {
              weddingId: actor['weddingId'],
              state: { $in: ['PENDING', 'SENDING'] },
              $or: [
                { invitedBy: target['userId'] },
                ...(action === 'remove' && user ? [{ email: user['emailCanonical'] }] : []),
              ],
            },
            {
              $set: {
                state: 'REVOKED',
                revokedAt: now,
                revokedBy: new ObjectId(actorId),
                updatedAt: now,
              },
            },
            { session: transaction },
          )
      }
      if (action === 'remove')
        await receipts.insertOne(
          { _id: receiptId, fingerprint, createdAt: now },
          { session: transaction },
        )
    })
  } finally {
    await transaction.endSession()
  }
  return { ok: true, self }
}
