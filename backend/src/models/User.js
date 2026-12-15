import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['patient', 'doctor', 'receptionist', 'admin'], required: true },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  specialty: { type: String, trim: true, maxlength: 100, default: '' },
  approvalStatus: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'approved' },
  active: { type: Boolean, default: true },
  approvedAt: Date
}, { timestamps: true, toJSON: { transform(_doc, ret) { delete ret.password; delete ret.__v; return ret; } } });

userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password, 12);
});
userSchema.methods.comparePassword = function (candidate) { return bcrypt.compare(candidate, this.password); };
userSchema.index({ role: 1, approvalStatus: 1 });
userSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'admin' } });

export default mongoose.model('User', userSchema);
