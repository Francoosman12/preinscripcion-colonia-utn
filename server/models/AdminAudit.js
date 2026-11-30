import mongoose from 'mongoose'

const auditSchema = new mongoose.Schema({
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
  enrollmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enrollment', required: true, index: true },
  action: { type: String, enum: ['status_changed', 'notes_changed', 'enrollment_updated', 'medical_updated', 'payment_status_changed'], required: true },
  before: { type: mongoose.Schema.Types.Mixed, default: null },
  after: { type: mongoose.Schema.Types.Mixed, default: null },
}, { timestamps: true, versionKey: false })

export default mongoose.model('AdminAudit', auditSchema)
