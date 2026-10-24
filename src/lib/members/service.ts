import { randomBytes } from 'node:crypto'
import { ObjectId, type ClientSession, type Db } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import { consumeRateLimit, hashValue, hashPassword } from '@/lib/security'
import { createEmailSender } from '@/lib/email'
import { getUsersCollection } from '@/lib/users'

export class MemberError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message)
  }
}
let indexes: Promise<unknown> | undefined
async function database() {
  const connection = await weddingDatabase()
  indexes ??= connection.db
    .collection('memberInvitations')
    .createIndex({ tokenHash: 1 }, { unique: true })
    .catch((error) => {
      indexes = undefined
      throw error
    })
  await indexes
  await connection.db
    .collection('memberInvitations')
    .createIndex(
      { weddingId: 1, requestKey: 1 },
      { unique: true, partialFilterExpression: { requestKey: { $type: 'string' } } },
    )
  return connection
}
async function activeContext(userId: string) {
  const { db } = await database()
  const member = await db
    .collection('weddingMemberships')
    .findOne({ userId: new ObjectId(userId), status: 'ACTIVE', occupiesActiveSlot: true })
  if (!member) throw new MemberError('Wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne({ _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } })
  if (!wedding) throw new MemberError('This wedding is unavailable.', 403)
  return { db, member, wedding }
}
export async function memberOverview(userId: string) {
  const { db, member } = await activeContext(userId)
  const members = await db
    .collection('weddingMemberships')
    .aggregate([
      { $match: { weddingId: member['weddingId'], status: 'ACTIVE' } },
      { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
      {
        $project: {
          role: 1,
          version: { $ifNull: ['$version', 0] },
          email: { $arrayElemAt: ['$user.email', 0] },
          name: { $arrayElemAt: ['$user.name', 0] },
        },
      },
    ])
    .toArray()
  const invitations =
    member['role'] === 'ADMIN'
      ? await db
          .collection('memberInvitations')
          .find(
            { weddingId: member['weddingId'] },
            { projection: { email: 1, role: 1, state: 1, expiresAt: 1 } },
          )
          .sort({ createdAt: -1 })
          .limit(30)
          .toArray()
      : []
  return {
    role: member['role'],
    currentMemberId: member._id.toHexString(),
    members: members.map((m) => ({
      id: m['_id'].toHexString(),
      email: m['email'],
      name: m['name'] || null,
      role: m['role'],
      version: m['version'],
    })),
    invitations: invitations.map((i) => ({
      id: i._id.toHexString(),
      email: i['email'],
      role: i['role'],
      state: i['state'] === 'PENDING' && i['expiresAt'] < new Date() ? 'EXPIRED' : i['state'],
    })),
  }
}
export async function inviteMember(
  userId: string,
  body: unknown,
  baseUrl: string,
  requestKey: string,
) {
  if (!/^[a-f0-9-]{36}$/i.test(requestKey))
    throw new MemberError('A valid invitation request key is required.')
  const { db, member, wedding } = await activeContext(userId)
  if (member['role'] !== 'ADMIN') throw new MemberError('Only Admins can invite members.', 403)
  const input = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const email = typeof input['email'] === 'string' ? input['email'].trim().toLowerCase() : ''
  const role = input['role']
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    (role !== 'ADMIN' && role !== 'ORGANISER')
  )
    throw new MemberError('Enter a valid email and choose Admin or Organiser.')
  if (!(await consumeRateLimit(db, 'member-invite', userId, 10, 60 * 60_000)))
    throw new MemberError('Too many invitations. Please try again later.', 429)
  const previous = await db
    .collection('memberInvitations')
    .findOne({ weddingId: member['weddingId'], requestKey })
  if (previous) {
    if (previous['email'] !== email || previous['role'] !== role)
      throw new MemberError('This request key was already used for another invitation.', 409)
    if (previous['state'] === 'PENDING' || previous['state'] === 'ACCEPTED') return { ok: true }
    throw new MemberError(
      'This invitation is processing or failed. Try a new invitation request.',
      409,
    )
  }
  const existingUser = await db.collection('users').findOne({ emailCanonical: email })
  if (
    existingUser &&
    (await db
      .collection('weddingMemberships')
      .findOne({ weddingId: member['weddingId'], userId: existingUser._id, status: 'ACTIVE' }))
  )
    throw new MemberError('This person is already a member.', 409)
  const sendEmail = createEmailSender()
  const token = randomBytes(32).toString('hex')
  const now = new Date()
  const record = {
    requestKey,
    weddingId: member['weddingId'],
    invitedBy: new ObjectId(userId),
    email,
    role,
    tokenHash: hashValue(token),
    state: 'SENDING',
    expiresAt: new Date(now.getTime() + 24 * 60 * 60_000),
    createdAt: now,
    updatedAt: now,
  }
  let inserted
  try {
    inserted = await db.collection('memberInvitations').insertOne(record)
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      throw new MemberError('This invitation is already processing. Please retry shortly.', 409)
    throw error
  }
  const url = new URL('/join', baseUrl)
  url.hash = token
  // Plain text prevents user-controlled wedding names from becoming HTML.
  const text = `You’re invited to ${wedding['title']} on Lifafa as ${role === 'ADMIN' ? 'an Admin' : 'an Organiser'}.\n\nOpen this link to join the wedding. If you’re new to Lifafa, add your name and choose a password. If you already have an account, sign in with ${email}:\n${url.toString()}\n\nThis single-use link verifies your email when accepted and expires in 24 hours. If you did not expect this invitation, ignore it.`
  try {
    await sendEmail({
      to: email,
      subject: 'You’re invited to a Lifafa wedding space',
      text,
    })
    await db
      .collection('memberInvitations')
      .updateOne(
        { _id: inserted.insertedId, state: 'SENDING' },
        { $set: { state: 'PENDING', updatedAt: new Date() } },
      )
  } catch (error) {
    await db
      .collection('memberInvitations')
      .updateOne(
        { _id: inserted.insertedId, state: 'SENDING' },
        { $set: { state: 'FAILED', updatedAt: new Date() } },
      )
    throw error
  }
  return { ok: true }
}
function invitationToken(body: unknown) {
  const token = body && typeof body === 'object' ? (body as Record<string, unknown>)['token'] : null
  if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token))
    throw new MemberError('This invitation link is invalid.')
  return token
}

async function availableInvitation(db: Db, token: string, session?: ClientSession) {
  const options = session ? { session } : {}
  const invite = await db
    .collection('memberInvitations')
    .findOne(
      { tokenHash: hashValue(token), state: 'PENDING', expiresAt: { $gt: new Date() } },
      options,
    )
  if (!invite) throw new MemberError('This invitation is expired, already used, or invalid.', 410)
  const inviter = await db.collection('weddingMemberships').findOne(
    {
      userId: invite['invitedBy'],
      weddingId: invite['weddingId'],
      role: 'ADMIN',
      status: 'ACTIVE',
      occupiesActiveSlot: true,
    },
    options,
  )
  const wedding = await db
    .collection('weddings')
    .findOne({ _id: invite['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } }, options)
  if (!inviter || !wedding || !['ADMIN', 'ORGANISER'].includes(invite['role']))
    throw new MemberError('This invitation is no longer available.', 410)
  return { invite, wedding }
}

export async function previewInvitation(body: unknown, ipAddress: string) {
  const token = invitationToken(body)
  const { db } = await database()
  if (!(await consumeRateLimit(db, 'member-preview-ip', ipAddress, 60, 15 * 60_000)))
    throw new MemberError('Too many attempts. Please try again later.', 429)
  const { invite, wedding } = await availableInvitation(db, token)
  const [user, inviter] = await Promise.all([
    db.collection('users').findOne({ emailCanonical: invite['email'] }, { projection: { _id: 1 } }),
    db
      .collection('users')
      .findOne({ _id: invite['invitedBy'] }, { projection: { name: 1, email: 1 } }),
  ])
  return {
    email: invite['email'],
    role: invite['role'],
    weddingTitle: wedding['title'],
    invitedBy: inviter?.['name'] || inviter?.['email'] || 'Your wedding Admin',
    existingAccount: Boolean(user),
  }
}

async function joinInvitation(db: Db, session: ClientSession, userId: string, token: string) {
  const { invite } = await availableInvitation(db, token, session)
  await db
    .collection('weddings')
    .updateOne({ _id: invite['weddingId'] }, { $inc: { membershipVersion: 1 } }, { session })
  const now = new Date()
  const user = await db.collection('users').findOne({ _id: new ObjectId(userId) }, { session })
  if (!user || user['emailCanonical'] !== invite['email'])
    throw new MemberError(
      'Sign in with the exact email address that received this invitation.',
      403,
    )
  if (
    await db
      .collection('weddingMemberships')
      .findOne({ userId: user._id, occupiesActiveSlot: true }, { session })
  )
    throw new MemberError('You already belong to an active wedding. You cannot join another.', 409)
  await db.collection('weddingMemberships').updateOne(
    { weddingId: invite['weddingId'], userId: user._id },
    {
      $set: {
        role: invite['role'],
        status: 'ACTIVE',
        occupiesActiveSlot: true,
        joinedAt: now,
        updatedAt: now,
      },
      $setOnInsert: { createdAt: now },
      $inc: { version: 1 },
      $unset: { removedAt: '', removedBy: '' },
    },
    { upsert: true, session },
  )
  await db
    .collection('users')
    .updateOne({ _id: user._id }, { $set: { emailVerified: now, updatedAt: now } }, { session })
  await db
    .collection('memberInvitations')
    .updateOne(
      { _id: invite._id, state: 'PENDING' },
      { $set: { state: 'ACCEPTED', acceptedBy: user._id, acceptedAt: now, updatedAt: now } },
      { session },
    )
}

export async function acceptInvitation(userId: string, body: unknown) {
  const token = invitationToken(body)
  const { client, db } = await database()
  if (!(await consumeRateLimit(db, 'member-accept', userId, 20, 15 * 60_000)))
    throw new MemberError('Too many attempts. Please try again later.', 429)
  const session = client.startSession()
  try {
    await session.withTransaction(() => joinInvitation(db, session, userId, token))
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      throw new MemberError('You already belong to an active wedding.', 409)
    throw error
  } finally {
    await session.endSession()
  }
  return { ok: true }
}

export async function registerInvitedMember(body: unknown, ipAddress: string) {
  const token = invitationToken(body)
  const input = body as Record<string, unknown>
  const name = typeof input['name'] === 'string' ? input['name'].trim() : ''
  const password = typeof input['password'] === 'string' ? input['password'] : ''
  if (!name || name.length > 100 || password.length < 12 || password.length > 128)
    throw new MemberError(
      'Enter your name (up to 100 characters) and a password of 12–128 characters.',
    )
  const { client, db } = await database()
  if (!(await consumeRateLimit(db, 'invite-signup-ip', ipAddress, 10, 60 * 60_000)))
    throw new MemberError('Too many account attempts. Please try again later.', 429)
  await availableInvitation(db, token)
  await getUsersCollection()
  const passwordHash = await hashPassword(password)
  const session = client.startSession()
  let email = ''
  try {
    await session.withTransaction(async () => {
      const { invite } = await availableInvitation(db, token, session)
      await db
        .collection('weddings')
        .updateOne({ _id: invite['weddingId'] }, { $inc: { membershipVersion: 1 } }, { session })
      email = invite['email']
      if (await db.collection('users').findOne({ emailCanonical: email }, { session }))
        throw new MemberError(
          'An account already exists for this invitation. Sign in to join.',
          409,
        )
      const now = new Date()
      const user = await db.collection('users').insertOne(
        {
          name,
          email,
          emailCanonical: email,
          passwordHash,
          emailVerified: now,
          createdAt: now,
          updatedAt: now,
        },
        { session },
      )
      await joinInvitation(db, session, user.insertedId.toHexString(), token)
    })
  } catch (error) {
    if ((error as { code?: number }).code === 11000)
      throw new MemberError('An account already exists for this invitation. Sign in to join.', 409)
    throw error
  } finally {
    await session.endSession()
  }
  return { ok: true, email }
}
