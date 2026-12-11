import { Router } from 'express'
import { z } from 'zod'
import Enrollment from '../models/Enrollment.js'
import MedicalRecord from '../models/MedicalRecord.js'
import AdminAudit from '../models/AdminAudit.js'
import AdminSettings from '../models/AdminSettings.js'
import { requireAdmin, requireMedicalManager, requirePermission, requireTrustedOrigin } from '../middleware/adminAuth.js'
import { enrollmentPayload } from '../validators/enrollment.js'
import { createEnrollment, publicEnrollmentSummary } from '../services/enrollments.js'
import { ageGroupDefinitions, findSeasonBirthdays, getArgentinaCurrentDate, groupStudentsByAge, seasonPeriod } from '../services/ageGroups.js'
import { toCsvCell } from '../utils/csv.js'
import { argentinaProvinces } from '../config/argentina.js'

const router = Router()
router.use(requireAdmin)
router.use((req, res, next) => ['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method) ? requireTrustedOrigin(req, res, next) : next())
const states = ['pending_review', 'in_review', 'approved', 'rejected']
const paymentStates = ['pending_payment', 'partial', 'paid']
const statuses = z.object({ status: z.enum(states), administrativeNotes: z.string().trim().max(5000).optional() })
const ageGroupNames = z.array(z.object({
  id: z.enum(['younger', 'middle', 'older']),
  name: z.string().trim().min(1).max(60),
}).strict()).length(ageGroupDefinitions.length).superRefine((groups, ctx) => {
  const ids = new Set(groups.map(({ id }) => id))
  if (ids.size !== ageGroupDefinitions.length || ageGroupDefinitions.some(({ id }) => !ids.has(id))) {
    ctx.addIssue({ code: 'custom', message: 'Deben incluirse los tres grupos de edades.' })
  }
})
const text = (max) => z.string().trim().min(1).max(max)
const optionalText = (max) => z.string().trim().max(max).optional().default('')
const editGuardian = z.object({
  firstName: text(100), lastName: text(100), dni: z.string().regex(/^\d{7,8}$/),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), address: text(200), city: text(100),
  province: z.enum(argentinaProvinces), phone: text(32).min(8), email: z.string().trim().email().max(254),
})
const editStudent = z.object({
  id: z.string().regex(/^[0-9a-fA-F]{24}$/), firstName: text(100), lastName: text(100),
  dni: z.string().regex(/^\d{7,8}$/), birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  address: text(200), city: text(100), province: z.enum(argentinaProvinces),
  gender: optionalText(60), activities: z.array(z.string().trim().min(1).max(80)).max(10), modality: z.enum(['season', 'month']),
  periodStartDate: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/).optional().default(''),
  periodEndDate: z.string().regex(/^$|^\d{4}-\d{2}-\d{2}$/).optional().default(''),
}).superRefine((student, ctx) => {
  if (student.modality !== 'month') return
  if (!student.periodStartDate) ctx.addIssue({ code: 'custom', path: ['periodStartDate'], message: 'Indicá desde qué fecha asistirá.' })
  if (!student.periodEndDate) ctx.addIssue({ code: 'custom', path: ['periodEndDate'], message: 'Indicá hasta qué fecha asistirá.' })
  if (student.periodStartDate && student.periodEndDate && student.periodEndDate < student.periodStartDate) {
    ctx.addIssue({ code: 'custom', path: ['periodEndDate'], message: 'La fecha hasta debe ser igual o posterior a la fecha desde.' })
  }
})
const enrollmentEdit = z.object({ guardian: editGuardian, guardianRelationship: z.enum(['Padre', 'Madre', 'Tutor/a', 'Otro']), students: z.array(editStudent).min(1).max(8) })
const medicalEdit = z.object({
  noMedicalInfo: z.boolean(), insurance: optionalText(120), insuranceNumber: optionalText(60), bloodType: optionalText(5),
  hasAllergies: z.enum(['Sí', 'No']), allergies: optionalText(2000), takesMedication: z.enum(['Sí', 'No']), medications: optionalText(2000),
  hasCondition: z.enum(['Sí', 'No']), conditions: optionalText(2000), treatments: optionalText(2000),
  hasRestriction: z.enum(['Sí', 'No']), restrictions: optionalText(2000), observations: optionalText(4000),
  emergencyName: optionalText(120), emergencyPhone: optionalText(32), emergencyRelationship: optionalText(80),
}).superRefine((record, ctx) => {
  if (record.noMedicalInfo) return
  for (const [answer, field] of [['hasAllergies', 'allergies'], ['takesMedication', 'medications'], ['hasCondition', 'conditions'], ['hasRestriction', 'restrictions']]) {
    if (record[answer] === 'Sí' && !record[field]) ctx.addIssue({ code: 'custom', path: [field], message: 'Completá el detalle correspondiente.' })
  }
})
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const maskDni = (value = '') => value.length < 4 ? '••••' : `${'•'.repeat(Math.max(4, value.length - 4))}${value.slice(-4)}`
const waitForDrainOrClose = (res) => new Promise((resolve) => {
  const cleanup = () => { res.off('drain', cleanup); res.off('close', cleanup); resolve() }
  res.once('drain', cleanup)
  res.once('close', cleanup)
})
const safeEnrollment = (doc, includeFull = false) => ({
  id: String(doc._id),
  enrollmentNumber: doc.enrollmentNumber,
  createdAt: doc.createdAt,
  guardian: { firstName: doc.guardian.firstName, lastName: doc.guardian.lastName, dni: includeFull ? doc.guardian.dni : maskDni(doc.guardian.dni), email: doc.guardian.email, phone: doc.guardian.phone },
  affiliation: doc.affiliation,
  category: doc.category,
  students: doc.students.map((student) => ({
    id: String(student._id), firstName: student.firstName, lastName: student.lastName,
    dni: includeFull ? student.dni : maskDni(student.dni), modality: student.modality,
    selectedMonth: student.selectedMonth, periodStartDate: student.periodStartDate || '', periodEndDate: student.periodEndDate || '', price: student.price,
    ...(includeFull ? {
      birthDate: student.birthDate, address: student.address, city: student.city,
      province: student.province, gender: student.gender || '',
      activities: Array.isArray(student.activities) ? student.activities : [],
    } : {}),
  })),
  totalPrice: doc.totalPrice,
  status: doc.status,
  paymentStatus: paymentStates.includes(doc.paymentStatus) ? doc.paymentStatus : 'pending_payment',
  administrativeNotes: doc.administrativeNotes || '',
  ...(includeFull ? { guardianBirthDate: doc.guardian.birthDate, guardianAddress: doc.guardian.address, guardianCity: doc.guardian.city, guardianProvince: doc.guardian.province, guardianRelationship: doc.guardian.relationship, consents: doc.consents } : {}),
})

router.get('/age-groups', requirePermission('enrollments:read'), async (_req, res, next) => {
  try {
    const referenceDate = getArgentinaCurrentDate()
    const [settings, students] = await Promise.all([
      AdminSettings.findOne({ key: 'age-groups' }).select('ageGroups').lean(),
      (async () => {
        const result = []
        const cursor = Enrollment.find({}).select('students.firstName students.lastName students.birthDate').lean().cursor()
        for await (const enrollment of cursor) result.push(...enrollment.students)
        return result
      })(),
    ])
    const { groups, outsideRange } = groupStudentsByAge(students, settings?.ageGroups || [], referenceDate)
    return res.json({ referenceDate, seasonPeriod, groups, outsideRange, seasonBirthdays: findSeasonBirthdays(students) })
  } catch (error) { return next(error) }
})

router.patch('/age-groups/names', requirePermission('enrollments:manage'), async (req, res, next) => {
  const parsed = ageGroupNames.safeParse(req.body?.groups)
  if (!parsed.success) return res.status(400).json({ error: 'Revisá los nombres de los tres grupos. Cada nombre debe tener entre 1 y 60 caracteres.' })
  try {
    const settings = await AdminSettings.findOneAndUpdate(
      { key: 'age-groups' },
      { $set: { ageGroups: parsed.data } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).select('ageGroups').lean()
    return res.json({ groups: settings.ageGroups })
  } catch (error) { return next(error) }
})

router.get('/dashboard', requirePermission('enrollments:read'), async (_req, res, next) => {
  try {
    const [total, statusGroups, grouped] = await Promise.all([
      Enrollment.countDocuments(),
      Enrollment.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Enrollment.aggregate([
        { $unwind: '$students' },
        { $group: { _id: { category: '$category', modality: '$students.modality', month: '$students.selectedMonth' }, students: { $sum: 1 } } },
      ]),
    ])
    const totals = { students: 0, pending: 0, inReview: 0, approved: 0, rejected: 0, byModality: { season: 0, month: 0 }, byCategory: { general: 0, university: 0 }, byPeriod: {} }
    for (const group of statusGroups) {
      if (group._id === 'pending_review') totals.pending = group.count
      if (group._id === 'in_review') totals.inReview = group.count
      if (group._id === 'approved') totals.approved = group.count
      if (group._id === 'rejected') totals.rejected = group.count
    }
    for (const group of grouped) {
      totals.students += group.students
      totals.byModality[group._id.modality] = (totals.byModality[group._id.modality] || 0) + group.students
      totals.byCategory[group._id.category] = (totals.byCategory[group._id.category] || 0) + group.students
      if (group._id.month) totals.byPeriod[group._id.month] = (totals.byPeriod[group._id.month] || 0) + group.students
    }
    return res.json({ enrollments: total, ...totals, breakdown: grouped.map((group) => ({ ...group._id, students: group.students })) })
  } catch (error) { return next(error) }
})

router.get('/enrollments', requirePermission('enrollments:read'), async (req, res, next) => {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1)
    const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit, 10) || 20))
    const query = {}
    if (states.includes(req.query.status)) query.status = req.query.status
    if (['general', 'university'].includes(req.query.category)) query.category = req.query.category
    if (['season', 'month'].includes(req.query.modality)) query['students.modality'] = req.query.modality
    if (typeof req.query.period === 'string' && req.query.period) query['students.selectedMonth'] = req.query.period
    if (typeof req.query.q === 'string' && req.query.q.trim()) {
      const regex = new RegExp(escapeRegex(req.query.q.trim().slice(0, 80)), 'i')
      query.$or = [{ 'guardian.firstName': regex }, { 'guardian.lastName': regex }, { 'guardian.dni': regex }, { 'students.firstName': regex }, { 'students.lastName': regex }, { 'students.dni': regex }, { enrollmentNumber: regex }]
    }
    const [docs, total] = await Promise.all([
      Enrollment.find(query).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Enrollment.countDocuments(query),
    ])
    return res.json({ items: docs.map((doc) => safeEnrollment(doc)), page, limit, total, pages: Math.ceil(total / limit) })
  } catch (error) { return next(error) }
})

router.get('/enrollments/export.csv', requirePermission('enrollments:read'), async (_req, res, next) => {
  try {
    const rows = [['Número','Fecha','Responsable','Alumnos','Categoría','Modalidad','Período','Total','Estado']]
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="preinscripciones.csv"')
    res.write(`\uFEFF${rows[0].map(toCsvCell).join(',')}\r\n`)
    const cursor = Enrollment.find({}).sort({ createdAt: -1 }).lean().cursor()
    for await (const item of cursor) for (const student of item.students) {
      const row = [item.enrollmentNumber, item.createdAt?.toISOString(), `${item.guardian.firstName} ${item.guardian.lastName}`, `${student.firstName} ${student.lastName}`, item.category, student.modality, student.selectedMonth, student.price.total, item.status]
      if (res.destroyed) break
      if (!res.write(`${row.map(toCsvCell).join(',')}\r\n`)) {
        await waitForDrainOrClose(res)
        if (res.destroyed) break
      }
    }
    if (!res.destroyed) return res.end()
    return undefined
  } catch (error) { if (res.headersSent) return res.destroy(); return next(error) }
})

router.post('/enrollments', requirePermission('enrollments:create'), async (req, res, next) => {
  const parsed = enrollmentPayload.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Revisá los datos del formulario.', fields: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) })
  try {
    const enrollment = await createEnrollment(parsed.data)
    return res.status(201).json({ enrollment: publicEnrollmentSummary(enrollment) })
  } catch (error) { return next(error) }
})

router.get('/enrollments/:id', requirePermission('enrollments:read'), async (req, res, next) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' })
    const enrollment = await Enrollment.findById(req.params.id).lean()
    if (!enrollment) return res.status(404).json({ error: 'No encontramos la preinscripción.' })
    return res.json({ enrollment: safeEnrollment(enrollment, true) })
  } catch (error) { return next(error) }
})

router.get('/enrollments/:id/medical', requirePermission('medical:read'), async (req, res, next) => {
  try {
    if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' })
    const [enrollment, records] = await Promise.all([
      Enrollment.findById(req.params.id).select('students._id students.firstName students.lastName').lean(),
      MedicalRecord.find({ enrollmentId: req.params.id }).lean(),
    ])
    if (!enrollment) return res.status(404).json({ error: 'No encontramos la preinscripción.' })
    const byStudent = new Map(records.map((record) => [String(record.studentId), record]))
    return res.json({ records: enrollment.students.map((student) => ({ studentId: String(student._id), firstName: student.firstName, lastName: student.lastName, medical: byStudent.get(String(student._id)) || null })) })
  } catch (error) { return next(error) }
})

router.patch('/enrollments/:id', requirePermission('enrollments:manage'), async (req, res, next) => {
  if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' })
  const parsed = enrollmentEdit.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Revisá los datos de la ficha.', fields: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) })
  try {
    const enrollment = await Enrollment.findById(req.params.id)
    if (!enrollment) return res.status(404).json({ error: 'No encontramos la preinscripción.' })
    const incomingIds = parsed.data.students.map((student) => student.id)
    const existingIds = enrollment.students.map((student) => String(student._id))
    if (incomingIds.length !== existingIds.length || new Set(incomingIds).size !== incomingIds.length || incomingIds.some((studentId) => !existingIds.includes(studentId))) {
      return res.status(400).json({ error: 'La ficha debe conservar los alumnos asociados a esta solicitud.' })
    }
    Object.assign(enrollment.guardian, parsed.data.guardian, { relationship: parsed.data.guardianRelationship })
    for (const incoming of parsed.data.students) {
      const student = enrollment.students.id(incoming.id)
      const { id: _id, ...fields } = incoming
      Object.assign(student, fields)
    }
    await enrollment.save()
    await AdminAudit.create({ adminId: req.admin._id, enrollmentId: enrollment._id, action: 'enrollment_updated', after: { students: enrollment.students.length } })
    return res.json({ enrollment: safeEnrollment(enrollment.toObject(), true) })
  } catch (error) { return next(error) }
})

router.patch('/enrollments/:id/students/:studentId/medical', requireMedicalManager, async (req, res, next) => {
  if (!/^[0-9a-fA-F]{24}$/.test(req.params.id) || !/^[0-9a-fA-F]{24}$/.test(req.params.studentId)) return res.status(400).json({ error: 'Identificador inválido.' })
  const parsed = medicalEdit.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Revisá los datos de la ficha médica.', fields: parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })) })
  try {
    const enrollment = await Enrollment.findById(req.params.id).select('students._id').lean()
    if (!enrollment) return res.status(404).json({ error: 'No encontramos la preinscripción.' })
    if (!enrollment.students.some((student) => String(student._id) === req.params.studentId)) return res.status(404).json({ error: 'El alumno no pertenece a esta solicitud.' })
    const medical = await MedicalRecord.findOneAndUpdate(
      { enrollmentId: req.params.id, studentId: req.params.studentId },
      { $set: parsed.data, $setOnInsert: { enrollmentId: req.params.id, studentId: req.params.studentId } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean()
    await AdminAudit.create({ adminId: req.admin._id, enrollmentId: req.params.id, action: 'medical_updated', after: { studentId: req.params.studentId } })
    return res.json({ medical })
  } catch (error) { return next(error) }
})

router.patch('/enrollments/:id/status', requirePermission('enrollments:manage'), async (req, res, next) => {
  const parsed = statuses.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'El estado o las observaciones no son válidos.' })
  if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' })
  try {
    const enrollment = await Enrollment.findById(req.params.id)
    if (!enrollment) return res.status(404).json({ error: 'No encontramos la preinscripción.' })
    const previous = { status: enrollment.status }
    enrollment.status = parsed.data.status
    enrollment.administrativeNotes = parsed.data.administrativeNotes ?? enrollment.administrativeNotes ?? ''
    await enrollment.save()
    await AdminAudit.create({ adminId: req.admin._id, enrollmentId: enrollment._id, action: previous.status === enrollment.status ? 'notes_changed' : 'status_changed', before: previous, after: { status: enrollment.status } })
    return res.json({ enrollment: safeEnrollment(enrollment.toObject(), true) })
  } catch (error) { return next(error) }
})

router.patch('/enrollments/:id/payment', requirePermission('enrollments:manage'), async (req, res, next) => {
  if (!/^[0-9a-fA-F]{24}$/.test(req.params.id)) return res.status(400).json({ error: 'Identificador inválido.' })
  const parsed = z.object({ paymentStatus: z.enum(paymentStates) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Seleccioná un estado de pago válido.' })
  try {
    const enrollment = await Enrollment.findById(req.params.id)
    if (!enrollment) return res.status(404).json({ error: 'No encontramos la preinscripción.' })
    const previous = enrollment.paymentStatus || 'pending_payment'
    enrollment.paymentStatus = parsed.data.paymentStatus
    await enrollment.save()
    await AdminAudit.create({ adminId: req.admin._id, enrollmentId: enrollment._id, action: 'payment_status_changed', before: { paymentStatus: previous }, after: { paymentStatus: enrollment.paymentStatus } })
    return res.json({ id: String(enrollment._id), paymentStatus: enrollment.paymentStatus })
  } catch (error) { return next(error) }
})

export default router
