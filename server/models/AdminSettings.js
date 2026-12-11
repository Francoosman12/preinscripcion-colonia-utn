import mongoose from 'mongoose'

const ageGroupNameSchema = new mongoose.Schema({
  id: { type: String, enum: ['younger', 'middle', 'older'], required: true },
  name: { type: String, required: true, trim: true, minlength: 1, maxlength: 60 },
}, { _id: false })

const adminSettingsSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, index: true },
  ageGroups: { type: [ageGroupNameSchema], default: [] },
}, { timestamps: true, versionKey: false })

export default mongoose.model('AdminSettings', adminSettingsSchema)
