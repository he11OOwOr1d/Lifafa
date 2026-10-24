import { MongoClient } from 'mongodb'

const uri = process.env['MONGODB_URI']

if (!uri) {
  throw new Error('MONGODB_URI must be configured before starting the application.')
}

let clientPromise: Promise<MongoClient>

declare global {
  var lifafaMongoClientPromise: Promise<MongoClient> | undefined
}

if (process.env.NODE_ENV === 'development') {
  if (!global.lifafaMongoClientPromise) {
    global.lifafaMongoClientPromise = new MongoClient(uri, { appName: 'Lifafa' }).connect()
  }
  clientPromise = global.lifafaMongoClientPromise
} else {
  clientPromise = new MongoClient(uri, { appName: 'Lifafa' }).connect()
}

export default clientPromise
