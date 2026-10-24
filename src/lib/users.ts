import type { Document } from 'mongodb'
import clientPromise from '@/lib/mongodb'

type UserRecord = {
  email: string
  emailCanonical?: string
  emailVerified?: Date | null
  passwordHash?: string
  createdAt?: Date
  updatedAt?: Date
}

let userIndexPromise: Promise<string> | undefined

export async function getUsersCollection() {
  const client = await clientPromise
  const users = client
    .db(process.env['MONGODB_DB_NAME'] || 'lifafa')
    .collection<UserRecord & Document>('users')

  userIndexPromise ??= (async () => {
    await users.updateMany({ emailCanonical: { $exists: false }, email: { $type: 'string' } }, [
      { $set: { emailCanonical: { $toLower: { $trim: { input: '$email' } } } } },
    ])
    return users.createIndex(
      { emailCanonical: 1 },
      { unique: true, name: 'users_emailCanonical_unique' },
    )
  })()

  await userIndexPromise.catch((error) => {
    userIndexPromise = undefined
    throw error
  })
  return users
}
