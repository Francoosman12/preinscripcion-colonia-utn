import mongoose from 'mongoose'

const guardianSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  dni: { type: String, required: true, trim: true },
  birthDate: { type: String, required: true },
  address: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  province: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true },
  relationship: { type: String, required: true },
}, { _id: false })

const studentSchema = new mongoose.Schema({
  firstName: { type: String, required: true, trim: true },
  lastName: { type: String, required: true, trim: true },
  dni: { type: String, required: true, trim: true },
  birthDate: { type: String, required: true },
  address: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  province: { type: String, required: true, trim: true },
  gender: { type: String, default: '' },
  activities: { type: [String], default: [] },
  otherActivity: { type: String, default: '' },
  modality: { type: String, enum: ['season', 'month'], required: true },
  selectedMonth: { type: String, default: '' },
  periodStartDate: { type: String, default: '' },
  periodEndDate: { type: String, default: '' },
  price: {
    category: { type: String, enum: ['general', 'university'], required: true },
    base: { type: Number, required: true },
    insurance: { type: Number, required: true },
    total: { type: Number, required: true },
  },
}, { timestamps: false })

const consentSchema = new mongoose.Schema({ accepted: { type: Boolean, required: true }, version: { type: String, required: true }, acceptedAt: { type: Date, required: true } }, { _id: false })

const enrollmentSchema = new mongoose.Schema({
  enrollmentNumber: { type: String, required: true, unique: true, index: true },
  guardian: { type: guardianSchema, required: true },
  affiliation: { type: String, enum: ['general', 'student', 'graduate', 'faculty', 'staff', 'family'], required: true },
  category: { type: String, enum: ['general', 'university'], required: true },
  students: { type: [studentSchema], validate: [(students) => students.length > 0, 'Debe incluir al menos un alumno'] },
  totalPrice: { type: Number, required: true },
  status: { type: String, enum: ['pending_review', 'in_review', 'approved', 'rejected'], default: 'pending_review', index: true },
  paymentStatus: { type: String, enum: ['pending_payment', 'partial', 'paid'], default: 'pending_payment', index: true },
  administrativeNotes: { type: String, default: '', maxlength: 5000 },
  consents: {
    terms: { type: consentSchema, required: true },
    privacy: { type: consentSchema, required: true },
    accuracy: { type: consentSchema, required: true },
  },
}, { timestamps: true, versionKey: false })

enrollmentSchema.index({ 'guardian.dni': 1 })
enrollmentSchema.index({ 'students.dni': 1 })
enrollmentSchema.index({ 'students.modality': 1 })
enrollmentSchema.index({ 'students.selectedMonth': 1 })
enrollmentSchema.index({ category: 1, createdAt: -1 })

export default mongoose.model('Enrollment', enrollmentSchema)
