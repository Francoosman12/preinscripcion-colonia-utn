import mongoose from 'mongoose'

let connectionPromise

export async function connectDatabase() {
  if (!process.env.MONGODB_URI) throw new Error('Falta MONGODB_URI.')
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET debe tener al menos 32 caracteres.')
  if (mongoose.connection.readyState === 1) return mongoose.connection
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
      .then(() => mongoose.connection)
      .catch((error) => { connectionPromise = undefined; throw error })
  }
  return connectionPromise
}
