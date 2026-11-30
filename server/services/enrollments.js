import { randomBytes } from 'node:crypto'
import Enrollment from '../models/Enrollment.js'
import MedicalRecord from '../models/MedicalRecord.js'
import { calculateStudentPrice, resolveCategory } from '../config/pricing.js'

const CONSENT_VERSION = '1.0-borrador'

function makeEnrollmentNumber() {
  return `UTN26-${randomBytes(16).toString('hex').toUpperCase()}`
}

export async function createEnrollment(payload) {
  const category = resolveCategory(payload.affiliation)
  const acceptedAt = new Date()
  const students = payload.students.map((student) => ({
    firstName: student.firstName,
    lastName: student.lastName,
    dni: student.dni,
    birthDate: student.birthDate,
    address: student.address,
    city: student.city,
    province: student.province,
    gender: student.gender,
    activities: student.activities,
    otherActivity: student.otherActivity,
    modality: student.modality,
    selectedMonth: student.modality === 'month' ? student.selectedMonth : '',
    price: { category, ...calculateStudentPrice(category, student.modality) },
  }))
  const totalPrice = students.reduce((total, student) => total + student.price.total, 0)
  const consent = () => ({ accepted: true, version: CONSENT_VERSION, acceptedAt })
  const enrollment = new Enrollment({
    enrollmentNumber: makeEnrollmentNumber(),
    guardian: payload.guardian,
    affiliation: payload.affiliation,
    category,
    students,
    totalPrice,
    consents: { terms: consent(), privacy: consent(), accuracy: consent() },
  })

  await enrollment.save()
  try {
    const records = payload.students.map((student, index) => ({
      enrollmentId: enrollment._id,
      studentId: enrollment.students[index]._id,
      ...student.medical,
    }))
    await MedicalRecord.insertMany(records, { ordered: true })
  } catch (error) {
    await Promise.all([
      Enrollment.deleteOne({ _id: enrollment._id }),
      MedicalRecord.deleteMany({ enrollmentId: enrollment._id }),
    ])
    throw error
  }
  return enrollment
}

export function publicEnrollmentSummary(enrollment) {
  return {
    enrollmentNumber: enrollment.enrollmentNumber,
    status: enrollment.status,
    createdAt: enrollment.createdAt,
    category: enrollment.category,
    totalPrice: enrollment.totalPrice,
    acceptedAt: enrollment.consents?.terms?.acceptedAt,
    consentVersion: enrollment.consents?.terms?.version,
    students: enrollment.students.map((student) => ({
      firstName: student.firstName,
      lastName: student.lastName,
      modality: student.modality,
      selectedMonth: student.selectedMonth,
      price: student.price,
    })),
  }
}

export function publicEnrollmentStatus(enrollment) {
  return {
    enrollmentNumber: enrollment.enrollmentNumber,
    status: enrollment.status,
    createdAt: enrollment.createdAt,
    totalPrice: enrollment.totalPrice,
  }
}
