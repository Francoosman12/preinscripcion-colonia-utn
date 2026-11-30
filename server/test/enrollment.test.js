import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateStudentPrice, resolveCategory } from '../config/pricing.js'
import { enrollmentPayload } from '../validators/enrollment.js'
import { publicEnrollmentSummary } from '../services/enrollments.js'
import { publicEnrollmentStatus } from '../services/enrollments.js'
import { toCsvCell } from '../utils/csv.js'

function payload(overrides = {}) {
  return {
    guardian: { firstName: 'Ana', lastName: 'Pérez', dni: '30123456', birthDate: '1980-01-02', address: 'Belgrano 123', city: 'San Miguel de Tucumán', province: 'Tucumán', phone: '3815551234', email: 'ANA@example.com', relationship: 'Madre' },
    affiliation: 'student',
    students: [{ firstName: 'Luz', lastName: 'Pérez', dni: '50123456', birthDate: '2015-02-03', address: 'Belgrano 123', city: 'San Miguel de Tucumán', province: 'Tucumán', gender: '', medical: { noMedicalInfo: false, hasAllergies: 'No', allergies: '', takesMedication: 'No', medications: '', hasCondition: 'No', conditions: '', hasRestriction: 'No', restrictions: '' }, activities: ['Hockey'], modality: 'season', selectedMonth: '', price: { total: 1 } }],
    acceptedTerms: true,
    acceptedPrivacy: true,
    confirmedAccuracy: true,
    ...overrides,
  }
}

test('server pricing uses the community category and mandatory insurance', () => {
  assert.equal(resolveCategory('student'), 'university')
  assert.deepEqual(calculateStudentPrice('university', 'season'), { base: 180000, insurance: 30000, total: 210000 })
  assert.deepEqual(calculateStudentPrice('general', 'month'), { base: 180000, insurance: 30000, total: 210000 })
})

test('family eligibility remains disabled and falls back to general pricing', () => {
  assert.equal(resolveCategory('family'), 'general')
})

test('payload validation normalizes DNI and email and discards client prices', () => {
  const result = enrollmentPayload.parse(payload())
  assert.equal(result.guardian.email, 'ana@example.com')
  assert.equal(result.students[0].dni, '50123456')
  assert.equal('price' in result.students[0], false)
})

test('a month with an unavailable period is rejected', () => {
  const body = payload({ students: [{ ...payload().students[0], modality: 'month', selectedMonth: 'marzo-2027' }] })
  assert.equal(enrollmentPayload.safeParse(body).success, false)
})

test('an affirmative medical answer requires an explanation', () => {
  const body = payload({ students: [{ ...payload().students[0], medical: { ...payload().students[0].medical, hasAllergies: 'Sí', allergies: '' } }] })
  assert.equal(enrollmentPayload.safeParse(body).success, false)
})

test('an affirmative medical answer with an explanation is accepted', () => {
  const body = payload({ students: [{ ...payload().students[0], medical: { ...payload().students[0].medical, hasAllergies: 'Sí', allergies: 'Polen' } }] })
  assert.equal(enrollmentPayload.safeParse(body).success, true)
})

test('public enrollment summary excludes guardian identifiers and medical data', () => {
  const result = publicEnrollmentSummary({
    enrollmentNumber: 'UTN26-TEST12345', status: 'pending_review', createdAt: new Date(), category: 'university', totalPrice: 210000,
    consents: { terms: { acceptedAt: new Date(), version: '1.0-borrador' } },
    guardian: { firstName: 'Ana', dni: '30123456', email: 'ana@example.com' },
    students: [{ firstName: 'Luz', lastName: 'Pérez', modality: 'season', selectedMonth: '', price: { category: 'university', base: 180000, insurance: 30000, total: 210000 }, medical: { allergies: 'polen' } }],
  })
  assert.equal('guardian' in result, false)
  assert.equal('medical' in result.students[0], false)
  assert.equal('dni' in result.students[0], false)
})

test('public status lookup only returns the request number, status, date, and total', () => {
  const result = publicEnrollmentStatus({ enrollmentNumber: 'UTN26-ABC', status: 'pending_review', createdAt: new Date(), totalPrice: 210000, guardian: { email: 'private@example.com' }, students: [{ firstName: 'Private' }] })
  assert.deepEqual(Object.keys(result).sort(), ['createdAt', 'enrollmentNumber', 'status', 'totalPrice'].sort())
})

test('CSV cells neutralize formula prefixes and escape quotes', () => {
  assert.equal(toCsvCell('=1+1'), '"\t=1+1"')
  assert.equal(toCsvCell('Familia "UTN"'), '"Familia ""UTN"""')
})
