import { z } from 'zod'
import { pricingConfig } from '../config/pricing.js'
import { argentinaProvinces } from '../config/argentina.js'

const nonEmpty = (label, max = 120) => z.string().trim().min(1, `${label} es obligatorio`).max(max, `${label} supera el largo permitido`)
const optionalText = (max = 120) => z.string().trim().max(max, 'El texto supera el largo permitido').optional().default('')
const dni = nonEmpty('El DNI').refine((value) => /^\d{7,8}$/.test(value.replace(/[.\s-]/g, '')), 'Ingresá un DNI válido de 7 u 8 números').transform((value) => value.replace(/[.\s-]/g, ''))
const birthDate = nonEmpty('La fecha de nacimiento').refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.valueOf()) && parsed.toISOString().slice(0, 10) === value && parsed <= new Date()
}, 'Ingresá una fecha de nacimiento válida')
const yesNo = z.enum(['Sí', 'No'])
const activities = z.enum(['Fútbol', 'Hockey', 'Rugby', 'Básquet', 'Vóley', 'Handball', 'Gimnasia', 'Natación (si está disponible)', 'Otra', 'No tiene preferencia'])

const medicalRecord = z.object({
  noMedicalInfo: z.boolean(),
  insurance: optionalText(120),
  insuranceNumber: optionalText(60),
  bloodType: optionalText(5),
  hasAllergies: yesNo,
  allergies: optionalText(2000),
  takesMedication: yesNo,
  medications: optionalText(2000),
  hasCondition: yesNo,
  conditions: optionalText(2000),
  treatments: optionalText(2000),
  hasRestriction: yesNo,
  restrictions: optionalText(2000),
  observations: optionalText(4000),
  emergencyName: optionalText(120),
  emergencyPhone: optionalText(32),
  emergencyRelationship: optionalText(80),
}).superRefine((record, ctx) => {
  if (record.noMedicalInfo) return
  for (const [answer, detail, prompt] of [
    ['hasAllergies', 'allergies', 'Indicá cuáles son las alergias'],
    ['takesMedication', 'medications', 'Indicá qué medicamentos utiliza'],
    ['hasCondition', 'conditions', 'Indicá qué condición debemos conocer'],
    ['hasRestriction', 'restrictions', 'Indicá cuál es la restricción'],
  ]) {
    if (record[answer] === 'Sí' && !record[detail]) ctx.addIssue({ code: 'custom', path: [detail], message: `${prompt} (obligatorio)` })
  }
})

const student = z.object({
  firstName: nonEmpty('El nombre', 100),
  lastName: nonEmpty('El apellido', 100),
  dni,
  birthDate,
  address: nonEmpty('El domicilio', 200),
  city: nonEmpty('La localidad', 100),
  province: z.enum(argentinaProvinces, { error: 'Seleccioná una provincia válida' }),
  gender: optionalText(60),
  medical: medicalRecord,
  activities: z.array(activities).max(10, 'Elegí hasta 10 actividades').default([]),
  otherActivity: optionalText(120),
  modality: z.enum(['season', 'month']),
  selectedMonth: z.string().optional().default(''),
}).superRefine((item, ctx) => {
  if (item.modality === 'month' && !pricingConfig.periods.includes(item.selectedMonth)) {
    ctx.addIssue({ code: 'custom', path: ['selectedMonth'], message: 'Elegí un período disponible' })
  }
})

export const enrollmentPayload = z.object({
  guardian: z.object({
    firstName: nonEmpty('El nombre', 100),
    lastName: nonEmpty('El apellido', 100),
    dni,
    birthDate,
    address: nonEmpty('El domicilio', 200),
    city: nonEmpty('La localidad', 100),
    province: z.enum(argentinaProvinces, { error: 'Seleccioná una provincia válida' }),
    phone: nonEmpty('El teléfono', 32).min(8, 'Ingresá un teléfono válido'),
    email: nonEmpty('El correo electrónico', 254).email('Ingresá un correo válido').transform((value) => value.toLowerCase()),
    relationship: z.enum(['Padre', 'Madre', 'Tutor/a', 'Otro']),
  }),
  affiliation: z.enum(['general', 'student', 'graduate', 'faculty', 'staff', 'family']),
  students: z.array(student).min(1, 'Agregá al menos un alumno').max(8, 'Se pueden cargar hasta 8 alumnos por solicitud'),
  acceptedTerms: z.literal(true),
  acceptedPrivacy: z.literal(true),
  confirmedAccuracy: z.literal(true),
})
