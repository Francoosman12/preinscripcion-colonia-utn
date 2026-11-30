import mongoose from 'mongoose'

const adminSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, lowercase: true, trim: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['administrator', 'authorized_staff'], default: 'authorized_staff', required: true },
  permissions: { type: [String], default: [] },
  active: { type: Boolean, default: true, index: true },
  lastLoginAt: { type: Date, default: null },
}, { timestamps: true, versionKey: false })

export default mongoose.model('Admin', adminSchema)
