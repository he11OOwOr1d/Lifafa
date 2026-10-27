import { ObjectId, type Db } from 'mongodb'
export const storageBucket = () => process.env['R2_BUCKET_NAME'] || 'unconfigured'
export const quotaKey = (weddingId: ObjectId, bucket = storageBucket()) => `${bucket}:${weddingId}`
export const quotaTable = (db: Db) =>
  db.collection<{
    _id: string
    weddingId: ObjectId
    storageBucket: string
    usedBytes: number
    reservedBytes: number
    limitBytes: number
  }>('mediaStorage')
