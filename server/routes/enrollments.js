import { Router } from 'express'
import { enrollmentPayload } from '../validators/enrollment.js'
import Enrollment from '../models/Enrollment.js'
import { createEnrollment, publicEnrollmentStatus, publicEnrollmentSummary } from '../services/enrollments.js'

const router = Router()

router.post('/', async (req, res, next) => {
  const parsed = enrollmentPayload.safeParse(req.body)
  if (!parsed.success) {
    return res.status(400).json({
      error: 'Revisá los datos del formulario.',
      fields: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    })
  }
  try {
    const enrollment = await createEnrollment(parsed.data)
    return res.status(201).json({ enrollment: publicEnrollmentSummary(enrollment) })
  } catch (error) {
    return next(error)
  }
})

router.get('/:enrollmentNumber', async (req, res, next) => {
  try {
    if (!/^UTN26-[A-F0-9]{32}$/i.test(req.params.enrollmentNumber)) return res.status(404).json({ error: 'No encontramos esa preinscripción.' })
    const enrollment = await Enrollment.findOne({ enrollmentNumber: req.params.enrollmentNumber.toUpperCase() })
      .select('enrollmentNumber status createdAt totalPrice')
      .lean()
    if (!enrollment) return res.status(404).json({ error: 'No encontramos esa preinscripción.' })
    return res.json({ enrollment: publicEnrollmentStatus(enrollment) })
  } catch (error) {
    return next(error)
  }
})

export default router
