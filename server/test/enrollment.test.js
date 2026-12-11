import test from 'node:test'
import assert from 'node:assert/strict'
import { calculateStudentPrice, resolveCategory } from '../config/pricing.js'
import { enrollmentPayload } from '../validators/enrollment.js'
import { publicEnrollmentSummary } from '../services/enrollments.js'
import { publicEnrollmentStatus } from '../services/enrollments.js'
import { toCsvCell } from '../utils/csv.js'
import { calculateAge, findSeasonBirthdays, getArgentinaCurrentDate, groupStudentsByAge } from '../services/ageGroups.js'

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

test('age groups use current Argentina date and respect birthdays and range boundaries', () => {
  assert.equal(getArgentinaCurrentDate(new Date('2026-07-01T02:00:00.000Z')), '2026-06-30')
  assert.equal(calculateAge('2020-06-30', '2026-06-30'), 6)
  assert.equal(calculateAge('2020-07-01', '2026-06-30'), 5)
  assert.equal(calculateAge('2012-06-30', '2026-06-30'), 14)
  assert.equal(calculateAge('2012-07-01', '2026-06-30'), 13)
})

test('age roster groups students, retains edited labels and separates out-of-range ages', () => {
  const result = groupStudentsByAge([
    { firstName: 'Cuatro', lastName: 'García', birthDate: '2022-06-30' },
    { firstName: 'Luz', lastName: 'Pérez', birthDate: '2020-06-30' },
    { firstName: 'Siete', lastName: 'Morales', birthDate: '2019-06-30' },
    { firstName: 'Tomás', lastName: 'Gómez', birthDate: '2017-06-30' },
    { firstName: 'Diez', lastName: 'Torres', birthDate: '2016-06-30' },
    { firstName: 'Ana', lastName: 'Díaz', birthDate: '2012-06-30' },
    { firstName: 'Bebé', lastName: 'López', birthDate: '2023-06-30' },
    { firstName: 'Mayor', lastName: 'Ruiz', birthDate: '2000-06-30' },
    { firstName: 'Sin fecha', lastName: 'Vega', birthDate: 'invalid' },
  ], [{ id: 'younger', name: 'Los Mini Campeones' }], '2026-06-30')

  assert.deepEqual(result.groups.map(({ name, students }) => [name, students.length]), [
    ['Los Mini Campeones', 2],
    ['Los Aventureros', 2],
    ['Los Halcones', 2],
  ])
  assert.equal(result.outsideRange.length, 3)
  assert.equal(result.outsideRange.find(({ firstName }) => firstName === 'Sin fecha').age, null)
})

test('season birthday list includes colony start and end dates, sorted with turning ages', () => {
  const birthdays = findSeasonBirthdays([
    { firstName: 'Fin', lastName: 'Díaz', birthDate: '2002-02-12' },
    { firstName: 'Inicio', lastName: 'Paz', birthDate: '2000-12-14' },
    { firstName: 'Antes', lastName: 'Luna', birthDate: '2000-12-13' },
    { firstName: 'Medio', lastName: 'Ruiz', birthDate: '2001-01-08' },
    { firstName: 'Después', lastName: 'Vega', birthDate: '2010-02-13' },
    { firstName: 'Inválido', lastName: 'Roca', birthDate: '2021-02-30' },
  ])

  assert.deepEqual(birthdays.map(({ firstName, birthdayDate, ageTurning }) => [firstName, birthdayDate, ageTurning]), [
    ['Inicio', '2026-12-14', 26],
    ['Medio', '2027-01-08', 26],
    ['Fin', '2027-02-12', 25],
  ])
})
