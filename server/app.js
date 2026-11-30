import 'dotenv/config'
import express from 'express'
import mongoose from 'mongoose'
import cors from 'cors'
import helmet from 'helmet'
import rateLimit from 'express-rate-limit'
import cookieParser from 'cookie-parser'
import enrollmentRoutes from './routes/enrollments.js'
import adminAuthRoutes from './routes/adminAuth.js'
import adminRoutes from './routes/admin.js'
import { connectDatabase } from './database.js'

const app = express()
const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',').map((origin) => origin.trim()).filter(Boolean)
const proxyHops = Number(process.env.TRUST_PROXY_HOPS || 0)
if (!Number.isInteger(proxyHops) || proxyHops < 0 || proxyHops > 3) throw new Error('TRUST_PROXY_HOPS debe ser un entero entre 0 y 3.')
if (process.env.NODE_ENV === 'production' && proxyHops === 0) throw new Error('En producción configurá TRUST_PROXY_HOPS según la cadena real del proxy.')
if (process.env.NODE_ENV === 'production' && !process.env.FRONTEND_URL) throw new Error('En producción configurá FRONTEND_URL con el origen exacto de la aplicación.')

app.disable('x-powered-by')
app.set('trust proxy', proxyHops)
app.use(helmet())
app.use(cors({ origin: allowedOrigins, credentials: true, methods: ['GET', 'POST', 'PATCH'], allowedHeaders: ['Content-Type'] }))

const publicApiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 100, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Demasiadas solicitudes. Probá nuevamente en unos minutos.' } })
const enrollmentLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 8, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Se alcanzó el límite de solicitudes. Probá nuevamente más tarde.' } })
const adminLoginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 6, standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Demasiados intentos de acceso. Probá nuevamente en 15 minutos.' } })

app.use('/api', async (_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  try { await connectDatabase(); next() } catch (error) { next(error) }
})
app.use('/api', publicApiLimiter)
app.post('/api/enrollments', enrollmentLimiter)
app.use('/api/admin/login', adminLoginLimiter)
app.use(express.json({ limit: '64kb', strict: true }))
app.use(cookieParser())
app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected' }))
app.use('/api/enrollments', enrollmentRoutes)
app.use('/api/admin', adminAuthRoutes)
app.use('/api/admin', adminRoutes)
app.use((_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }))
app.use((error, _req, res, _next) => {
  if (error?.type === 'entity.parse.failed') return res.status(400).json({ error: 'El JSON enviado no es válido.' })
  if (error?.code === 11000) return res.status(409).json({ error: 'No se pudo asignar el número de solicitud. Reintentá el envío.' })
  if (error?.name === 'ValidationError') return res.status(400).json({ error: 'Algunos datos no son válidos.' })
  console.error('API error:', error?.name || 'Error', error?.code || '')
  return res.status(500).json({ error: 'No pudimos procesar la solicitud. Intentá nuevamente.' })
})

export default app
