import mongoose from 'mongoose'

const medicalRecordSchema = new mongoose.Schema({
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true, index: true },
  studentId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  noMedicalInfo: { type: Boolean, required: true },
  insurance: { type: String, default: '' },
  insuranceNumber: { type: String, default: '' },
  bloodType: { type: String, default: '' },
  hasAllergies: { type: String, enum: ['Sí', 'No'], required: true },
  allergies: { type: String, default: '' },
  takesMedication: { type: String, enum: ['Sí', 'No'], required: true },
  medications: { type: String, default: '' },
  hasCondition: { type: String, enum: ['Sí', 'No'], required: true },
  conditions: { type: String, default: '' },
  treatments: { type: String, default: '' },
  hasRestriction: { type: String, enum: ['Sí', 'No'], required: true },
  restrictions: { type: String, default: '' },
  observations: { type: String, default: '' },
  emergencyName: { type: String, default: '' },
  emergencyPhone: { type: String, default: '' },
  emergencyRelationship: { type: String, default: '' },
}, { timestamps: true, versionKey: false })

medicalRecordSchema.index({ enrollmentId: 1, studentId: 1 }, { unique: true })

export default mongoose.model('MedicalRecord', medicalRecordSchema)
