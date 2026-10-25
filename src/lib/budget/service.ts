import { createHash } from 'node:crypto'
import { ObjectId, type Db, type ClientSession, type Document } from 'mongodb'
import { weddingDatabase } from '@/lib/weddings'
import {
  BudgetError,
  validateExpense,
  moneyPaise,
  budgetTotals,
  starterCategories,
  type Expense,
  type BudgetData,
} from '@/lib/budget-validation'
async function context(db: Db, userId: string, session?: ClientSession) {
  if (!ObjectId.isValid(userId)) throw new BudgetError('Sign in required.', 401)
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
  if (!member) throw new BudgetError('Active wedding membership required.', 403)
  const wedding = await db
    .collection('weddings')
    .findOne({ _id: member['weddingId'], lifecycle: { $in: ['DRAFT', 'ACTIVE'] } }, options)
  if (!wedding) throw new BudgetError('This wedding is unavailable or read-only.', 403)
  return { member, wedding }
}
function serialize(e: Document, categories: Map<string, string>): Expense {
  return {
    id: e['_id'].toHexString(),
    categoryId: e['categoryId'].toHexString(),
    category: categories.get(e['categoryId'].toHexString()) || 'Archived category',
    description: e['description'],
    vendorName: e['vendorName'] || '',
    estimatedAmountPaise: e['estimatedAmountPaise'] ?? null,
    actualAmountPaise: e['actualAmountPaise'] ?? null,
    paidAmountPaise: e['paidAmountPaise'],
    dueDate: e['dueDate'] || '',
    status: e['status'],
    notes: e['notes'] || '',
    version: e['version'] ?? 0,
    createdAt: e['createdAt'].toISOString(),
    updatedAt: e['updatedAt'].toISOString(),
  }
}
export async function budgetWorkspace(userId: string): Promise<BudgetData> {
  const { db } = await weddingDatabase()
  const { wedding } = await context(db, userId)
  const [rows, categories] = await Promise.all([
    db
      .collection('expenses')
      .find({ weddingId: wedding._id })
      .sort({ createdAt: -1, _id: -1 })
      .limit(2000)
      .toArray(),
    db
      .collection('budgetCategories')
      .find({ weddingId: wedding._id, state: 'ACTIVE' })
      .sort({ position: 1, _id: 1 })
      .limit(2000)
      .toArray(),
  ])
  const names = new Map(categories.map((c) => [c._id.toHexString(), c['name'] as string]))
  const expenses = rows.map((e) => serialize(e, names))
  const budget = wedding['estimatedBudgetPaise'] ?? null
  return {
    budget,
    version: wedding['budgetVersion'] ?? 0,
    expenses,
    categories: categories.map((c) => ({ id: c._id.toHexString(), name: c['name'] })),
    totals: budgetTotals(budget, expenses),
  }
}
export async function mutateBudget(
  userId: string,
  body: unknown,
  action: 'budget' | 'save' | 'delete',
  expenseId: string | undefined,
  ifMatch: string | null,
  requestKey: string | null,
) {
  const b = body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  if (!requestKey || !/^[a-f0-9-]{36}$/i.test(requestKey))
    throw new BudgetError('A valid request key is required.')
  let version: number | undefined
  if (action === 'budget' || expenseId) {
    if (!ifMatch || !/^"\d+"$/.test(ifMatch))
      throw new BudgetError('Refresh the budget before making this change.', 428)
    version = Number(ifMatch.slice(1, -1))
    if (!Number.isSafeInteger(version)) throw new BudgetError('Invalid version.')
  }
  const id = action === 'budget' ? null : (expenseId ?? b['id'])
  if (action !== 'budget' && (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)))
    throw new BudgetError('Invalid expense identifier.')
  if (action === 'delete' && !expenseId) throw new BudgetError('Expense not found.', 404)
  const input = action === 'save' ? validateExpense(body) : null
  const budget =
    action === 'budget' ? moneyPaise(b['estimatedBudgetPaise'], 'estimatedBudgetPaise') : null
  const fingerprint = createHash('sha256')
    .update(JSON.stringify({ action, id, version, input, budget }))
    .digest('hex')
  const { db, client } = await weddingDatabase()
  const session = client.startSession()
  try {
    return await session.withTransaction(async () => {
      const { member, wedding } = await context(db, userId, session)
      const receipts = db.collection<{ _id: string; fingerprint: string; createdAt: Date }>(
          'budgetMutationReceipts',
        ),
        receiptId = `${wedding._id}:${userId}:${requestKey}`
      const receipt = await receipts.findOne({ _id: receiptId }, { session })
      if (receipt) {
        if (receipt.fingerprint !== fingerprint)
          throw new BudgetError('This request key was already used for another change.', 409)
        return { ok: true }
      }
      await db
        .collection('weddingMemberships')
        .updateOne({ _id: member._id }, { $inc: { budgetWriteFence: 1 } }, { session })
      await db
        .collection('weddings')
        .updateOne({ _id: wedding._id }, { $inc: { budgetWriteFence: 1 } }, { session })
      const now = new Date()
      if (action === 'budget') {
        if (version !== (wedding['budgetVersion'] ?? 0))
          throw new BudgetError(
            'The wedding budget changed. Close this panel and refresh before editing.',
            409,
          )
        await db
          .collection('weddings')
          .updateOne(
            { _id: wedding._id },
            {
              $set: {
                estimatedBudgetPaise: budget,
                budgetUpdatedAt: now,
                budgetUpdatedBy: member['userId'],
              },
              $inc: { budgetVersion: 1 },
            },
            { session },
          )
      } else {
        const expenses = db.collection('expenses'),
          scope = { _id: new ObjectId(id as string), weddingId: wedding._id },
          previous = await expenses.findOne(scope, { session })
        if (expenseId && !previous) throw new BudgetError('Expense not found.', 404)
        if (!expenseId && previous)
          throw new BudgetError('This expense was already created. Refresh the list.', 409)
        if (previous && version !== (previous['version'] ?? 0))
          throw new BudgetError(
            'This expense changed. Close this panel and refresh before editing.',
            409,
          )
        if (action === 'delete') await expenses.deleteOne(scope, { session })
        else {
          const normalizedName = input!.category.toLowerCase()
          const categories = db.collection('budgetCategories')
          let category = await categories.findOne(
            { weddingId: wedding._id, normalizedName, state: 'ACTIVE' },
            { session },
          )
          if (!category) {
            if (
              (await categories.countDocuments(
                { weddingId: wedding._id, state: 'ACTIVE' },
                { session },
              )) >= 2000
            )
              throw new BudgetError('The category limit has been reached.', 409)
            const categoryId = new ObjectId()
            await categories.insertOne(
              {
                _id: categoryId,
                weddingId: wedding._id,
                name: input!.category,
                normalizedName,
                kind: starterCategories.some((n) => n.toLowerCase() === normalizedName)
                  ? 'STARTER'
                  : 'CUSTOM',
                position: now.getTime(),
                state: 'ACTIVE',
                createdAt: now,
                updatedAt: now,
              },
              { session },
            )
            category = { _id: categoryId }
          }
          const { category: categoryName, ...data } = input!
          void categoryName
          const updated = {
            ...data,
            categoryId: category._id,
            updatedAt: now,
            updatedBy: member['userId'],
          }
          if (previous)
            await expenses.updateOne(scope, { $set: updated, $inc: { version: 1 } }, { session })
          else {
            if ((await expenses.countDocuments({ weddingId: wedding._id }, { session })) >= 2000)
              throw new BudgetError('A wedding can have up to 2,000 expenses.', 409)
            await expenses.insertOne(
              { ...scope, ...updated, version: 0, createdAt: now, createdBy: member['userId'] },
              { session },
            )
          }
        }
      }
      await receipts.insertOne({ _id: receiptId, fingerprint, createdAt: now }, { session })
      return { ok: true }
    })
  } finally {
    await session.endSession()
  }
}
