import jwt from 'jsonwebtoken'
import Admin from '../models/Admin.js'

export async function requireAdmin(req, res, next) {
  const token = req.cookies?.colonia_admin
  if (!token) return res.status(401).json({ error: 'Iniciá sesión para continuar.' })
  try {
    const claims = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] })
    const admin = await Admin.findOne({ _id: claims.sub, active: true }).select('name email role permissions active')
    if (!admin) return res.status(401).json({ error: 'La sesión ya no está activa.' })
    req.admin = admin
    const refreshedToken = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '30m' })
    res.cookie('colonia_admin', refreshedToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/api/admin',
      maxAge: 30 * 60 * 1000,
    })
    return next()
  } catch {
    return res.status(401).json({ error: 'La sesión venció. Volvé a ingresar.' })
  }
}

export function requirePermission(permission) {
  return (req, res, next) => {
    if (!req.admin?.permissions?.includes(permission)) return res.status(403).json({ error: 'Tu cuenta no tiene permiso para esta acción.' })
    return next()
  }
}

export function requireMedicalManager(req, res, next) {
  const canManage = req.admin?.permissions?.includes('medical:manage')
    || (req.admin?.role === 'administrator' && req.admin?.permissions?.includes('medical:read'))
  if (!canManage) return res.status(403).json({ error: 'Tu cuenta no tiene permiso para modificar fichas médicas.' })
  return next()
}

export function requireTrustedOrigin(req, res, next) {
  const origin = req.get('origin')
  const allowed = (process.env.FRONTEND_URL || 'http://localhost:5173').split(',').map((item) => item.trim())
  if (!origin || !allowed.includes(origin)) return res.status(403).json({ error: 'Origen de solicitud no autorizado.' })
  return next()
}
