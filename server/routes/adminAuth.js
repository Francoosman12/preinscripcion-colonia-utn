import { Router } from 'express'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import Admin from '../models/Admin.js'
import { requireAdmin, requireTrustedOrigin } from '../middleware/adminAuth.js'

const router = Router()
const loginPayload = z.object({ email: z.string().trim().max(254).email().transform((value) => value.toLowerCase()), password: z.string().min(12).max(72).refine((value) => Buffer.byteLength(value, 'utf8') <= 72) })
const COOKIE_NAME = 'colonia_admin'
const cookieOptions = () => ({ httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', path: '/api/admin', maxAge: 8 * 60 * 60 * 1000 })

router.post('/login', requireTrustedOrigin, async (req, res, next) => {
  const parsed = loginPayload.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Ingresá un correo y una contraseña válidos.' })
  try {
    const admin = await Admin.findOne({ email: parsed.data.email, active: true }).select('+passwordHash name email role permissions active')
    const matches = admin && await bcrypt.compare(parsed.data.password, admin.passwordHash)
    if (!matches) return res.status(401).json({ error: 'El correo o la contraseña son incorrectos.' })
    admin.lastLoginAt = new Date()
    await admin.save()
    const token = jwt.sign({ sub: admin.id }, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '8h' })
    res.cookie(COOKIE_NAME, token, cookieOptions())
    return res.json({ admin: { id: admin.id, name: admin.name, email: admin.email, role: admin.role, permissions: admin.permissions } })
  } catch (error) { return next(error) }
})

router.get('/me', requireAdmin, (req, res) => res.json({ admin: { id: req.admin.id, name: req.admin.name, email: req.admin.email, role: req.admin.role, permissions: req.admin.permissions } }))
router.post('/logout', requireTrustedOrigin, (_req, res) => res.clearCookie(COOKIE_NAME, cookieOptions()).json({ ok: true }))

export default router
