import mongoose from 'mongoose';
const appointmentSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  patientName: { type: String, required: true },
  patientEmail: { type: String, required: true },
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  specialty: { type: String, trim: true, maxlength: 100, default: '' },
  preferredAt: { type: Date, required: true },
  reason: { type: String, required: true, trim: true, maxlength: 1000 },
  status: { type: String, enum: ['requested', 'confirmed', 'completed', 'cancelled'], default: 'requested' },
  staffNote: { type: String, trim: true, maxlength: 500, default: '' },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });
appointmentSchema.index({ patient: 1, preferredAt: -1 });
appointmentSchema.index({ doctor: 1, preferredAt: 1 });
export default mongoose.model('Appointment', appointmentSchema);
