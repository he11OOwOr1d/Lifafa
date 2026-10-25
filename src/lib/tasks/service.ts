import { ObjectId, type Db, type ClientSession, type Document } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import {
  TaskError,
  validateTask,
  taskStatuses,
  type WeddingTask,
  type TaskMember,
  type TaskEvent,
} from '@/lib/task-validation'
async function context(db: Db, userId: string, session?: ClientSession) {
  if (!ObjectId.isValid(userId)) throw new TaskError('Sign in required.', 401)
  const options = session ? { session } : {}
  const member = await db
    .collection('weddingMemberships')
    .findOne(
      {
        userId: new ObjectId(userId),
        status: 'ACTIVE',
        occupiesActiveSlot: true,
        role: { $in: ['ADMIN', 'ORGANISER'] },
      },
      options,
    )
  if (!member) throw new TaskError('Active wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne({ _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } }, options)
  if (!wedding) throw new TaskError('This wedding is unavailable or read-only.', 403)
  return { member, wedding }
}
function serialize(t: Document): WeddingTask {
  return {
    id: t['_id'].toHexString(),
    title: t['title'],
    description: t['description'] || '',
    category: t['category'] || '',
    eventId: t['eventId']?.toHexString() || '',
    assigneeUserId: t['assigneeUserId']?.toHexString() || '',
    dueDate: t['dueDate'] || '',
    dueTime: t['dueTime'] || '',
    priority: t['priority'],
    status: t['status'],
    version: t['version'] ?? 0,
    dueAt: t['dueAt']?.toISOString() ?? null,
    completedAt: t['completedAt']?.toISOString() ?? null,
    createdAt: t['createdAt'].toISOString(),
    updatedAt: t['updatedAt'].toISOString(),
  }
}
export async function taskWorkspace(userId: string) {
  const { db } = await weddingDatabase()
  const { wedding } = await context(db, userId)
  const [rows, members, events] = await Promise.all([
    db.collection('tasks').find({ weddingId: wedding._id }).sort({ _id: 1 }).limit(2000).toArray(),
    db
      .collection('weddingMemberships')
      .aggregate([
        { $match: { weddingId: wedding._id } },
        { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'user' } },
        {
          $project: {
            userId: 1,
            status: 1,
            name: { $arrayElemAt: ['$user.name', 0] },
            email: { $arrayElemAt: ['$user.email', 0] },
          },
        },
      ])
      .toArray(),
    db
      .collection('events')
      .find({ weddingId: wedding._id }, { projection: { name: 1, state: 1 } })
      .limit(25)
      .toArray(),
  ])
  return {
    tasks: rows.map(serialize),
    members: members.map((m) => ({
      userId: m['userId'].toHexString(),
      name: m['name'] || m['email'] || 'Team member',
      active: m['status'] === 'ACTIVE',
    })) as TaskMember[],
    events: events.map((e) => ({
      id: e._id.toHexString(),
      name: e['name'],
      state: e['state'],
    })) as TaskEvent[],
    timeZone: wedding['timeZone'] || 'Asia/Kolkata',
  }
}
export async function mutateTask(
  userId: string,
  body: unknown,
  taskId?: string,
  action: 'save' | 'status' | 'delete' = 'save',
) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  const id = taskId ?? b['id']
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id))
    throw new TaskError('Invalid task identifier.')
  if (action !== 'save' && !taskId) throw new TaskError('Task not found.', 404)
  const { db, client } = await weddingDatabase()
  const session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session)
      // Conflict with concurrent membership, event, and lifecycle mutations.
      await db
        .collection('weddingMemberships')
        .updateOne({ _id: member._id }, { $inc: { taskWriteFence: 1 } }, { session })
      await db
        .collection('weddings')
        .updateOne({ _id: wedding._id }, { $inc: { taskWriteFence: 1 } }, { session })
      const tasks = db.collection('tasks'),
        scope = { _id: new ObjectId(id), weddingId: wedding._id }
      const previous = await tasks.findOne(scope, { session })
      if (taskId && !previous) throw new TaskError('Task not found.', 404)
      if (!taskId && previous)
        throw new TaskError('This task was already created. Refresh the list.', 409)
      if (previous && b['version'] !== (previous['version'] ?? 0))
        throw new TaskError('This task changed. Close this panel and refresh before editing.', 409)
      if (action === 'delete') {
        await tasks.deleteOne({ ...scope, version: previous!['version'] }, { session })
        return { deleted: true }
      }
      const now = new Date()
      if (action === 'status') {
        if (typeof b['status'] !== 'string' || !Object.hasOwn(taskStatuses, b['status']))
          throw new TaskError('Choose a valid task status.')
        const status = b['status']
        await tasks.updateOne(
          scope,
          {
            $set: {
              status,
              completedAt:
                status === 'DONE'
                  ? previous!['status'] === 'DONE'
                    ? previous!['completedAt']
                    : now
                  : null,
              updatedBy: member['userId'],
              updatedAt: now,
            },
            $inc: { version: 1 },
          },
          { session },
        )
      } else {
        const input = validateTask(body, wedding['timeZone'] || 'Asia/Kolkata')
        if (input.assigneeUserId) {
          const assignee = await db
            .collection('weddingMemberships')
            .findOne(
              {
                weddingId: wedding._id,
                userId: new ObjectId(input.assigneeUserId),
                status: 'ACTIVE',
                role: { $in: ['ADMIN', 'ORGANISER'] },
              },
              { session },
            )
          if (!assignee && previous?.['assigneeUserId']?.toHexString() !== input.assigneeUserId)
            throw new TaskError('Choose an active member of this wedding.', 400, 'assigneeUserId')
        }
        if (input.eventId) {
          const event = await db
            .collection('events')
            .findOne({ _id: new ObjectId(input.eventId), weddingId: wedding._id }, { session })
          if (
            !event ||
            (event['state'] === 'CANCELLED' &&
              previous?.['eventId']?.toHexString() !== input.eventId)
          )
            throw new TaskError('Choose an available event from this wedding.', 400, 'eventId')
        }
        const data = {
          ...input,
          eventId: input.eventId ? new ObjectId(input.eventId) : null,
          assigneeUserId: input.assigneeUserId ? new ObjectId(input.assigneeUserId) : null,
          completedAt:
            input.status === 'DONE'
              ? previous?.['status'] === 'DONE'
                ? previous['completedAt']
                : now
              : null,
          updatedAt: now,
          updatedBy: member['userId'],
        }
        if (previous)
          await tasks.updateOne(scope, { $set: data, $inc: { version: 1 } }, { session })
        else {
          if ((await tasks.countDocuments({ weddingId: wedding._id }, { session })) >= 2000)
            throw new TaskError('A wedding can have up to 2,000 tasks.', 409)
          await tasks.insertOne(
            { ...scope, ...data, version: 0, createdAt: now, createdBy: member['userId'] },
            { session },
          )
        }
      }
      const saved = await tasks.findOne(scope, { session })
      return { task: serialize(saved!) }
    })
  } finally {
    await session.endSession()
  }
}
