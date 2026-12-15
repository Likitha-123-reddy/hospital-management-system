import mongoose from 'mongoose';
import Appointment from '../models/Appointment.js';
import User from '../models/User.js';

const STAFF_ROLES = ['doctor', 'receptionist'];

export async function listAppointments(req, res, next) {
  try {
    let query;
    if (req.user.role === 'patient') query = { patient: req.user.id };
    else if (req.user.role === 'doctor') query = { doctor: req.user.id };
    else if (req.user.role === 'receptionist') query = {};
    else return res.status(403).json({ message: 'You do not have permission to view appointments.' });

    const appointments = await Appointment.find(query)
      .populate('doctor', 'name specialty')
      .sort({ preferredAt: 1 })
      .limit(100);
    res.json({ appointments });
  } catch (error) { next(error); }
}

export async function listAssignableDoctors(_req, res, next) {
  try {
    const doctors = await User.find({ role: 'doctor', active: true, approvalStatus: 'approved' })
      .select('name specialty')
      .sort({ name: 1 });
    res.json({ doctors });
  } catch (error) { next(error); }
}

export async function createAppointment(req, res, next) {
  try {
    const { preferredAt, reason, specialty = '' } = req.body;
    const date = new Date(preferredAt);
    if (!preferredAt || Number.isNaN(date.getTime()) || date <= new Date()) return res.status(400).json({ message: 'Choose a future date and time.' });
    if (!reason?.trim()) return res.status(400).json({ message: 'Tell us briefly what you need help with.' });

    // Patient and doctor fields are always derived from the authenticated session.
    // New requests remain unassigned until a receptionist selects an approved doctor.
    const appointment = await Appointment.create({
      patient: req.user.id,
      patientName: req.user.name,
      patientEmail: req.user.email,
      preferredAt: date,
      reason,
      specialty
    });
    res.status(201).json({ message: 'Appointment request sent to the care team.', appointment });
  } catch (error) { next(error); }
}

export async function assignDoctor(req, res, next) {
  try {
    if (req.user.role !== 'receptionist') return res.status(403).json({ message: 'Only receptionists can assign appointments.' });
    const body = req.body || {};
    if (!Object.hasOwn(body, 'doctorId')) return res.status(400).json({ message: 'Provide a doctorId or null to clear the assignment.' });

    const { doctorId } = body;
    let doctor = null;
    if (doctorId !== null) {
      if (typeof doctorId !== 'string' || !mongoose.isValidObjectId(doctorId)) return res.status(400).json({ message: 'Select a valid doctor.' });
      doctor = await User.findOne({ _id: doctorId, role: 'doctor', active: true, approvalStatus: 'approved' }).select('_id name specialty');
      if (!doctor) return res.status(404).json({ message: 'Approved active doctor not found.' });
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });
    if (!['requested', 'confirmed'].includes(appointment.status)) return res.status(409).json({ message: 'Only requested or confirmed appointments can be assigned.' });

    appointment.doctor = doctor?._id || null;
    await appointment.save();
    await appointment.populate('doctor', 'name specialty');
    res.json({ message: doctor ? 'Doctor assigned to appointment.' : 'Doctor assignment cleared.', appointment });
  } catch (error) { next(error); }
}

export async function updateAppointment(req, res, next) {
  try {
    const { status, staffNote } = req.body || {};
    if (!['confirmed', 'completed', 'cancelled'].includes(status)) return res.status(400).json({ message: 'Choose a valid appointment status.' });

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) return res.status(404).json({ message: 'Appointment not found.' });

    if (req.user.role === 'patient') {
      if (String(appointment.patient) !== req.user.id) return res.status(404).json({ message: 'Appointment not found.' });
      if (status !== 'cancelled' || appointment.status !== 'requested') return res.status(403).json({ message: 'Patients may cancel requests that have not yet been confirmed.' });
    } else if (req.user.role === 'doctor') {
      if (!appointment.doctor || String(appointment.doctor._id || appointment.doctor) !== req.user.id) return res.status(404).json({ message: 'Appointment not found.' });
      const transitions = { requested: ['confirmed', 'cancelled'], confirmed: ['completed', 'cancelled'], completed: [], cancelled: [] };
      if (!transitions[appointment.status].includes(status)) return res.status(409).json({ message: `A ${appointment.status} appointment cannot be changed to ${status}.` });
    } else if (req.user.role === 'receptionist') {
      const transitions = { requested: ['confirmed', 'cancelled'], confirmed: ['completed', 'cancelled'], completed: [], cancelled: [] };
      if (!transitions[appointment.status].includes(status)) return res.status(409).json({ message: `A ${appointment.status} appointment cannot be changed to ${status}.` });
    } else {
      return res.status(403).json({ message: 'You do not have permission to update appointments.' });
    }

    appointment.status = status;
    if (STAFF_ROLES.includes(req.user.role) && staffNote !== undefined) appointment.staffNote = staffNote;
    if (STAFF_ROLES.includes(req.user.role)) appointment.reviewedBy = req.user.id;
    await appointment.save();
    await appointment.populate('doctor', 'name specialty');
    res.json({ message: 'Appointment updated.', appointment });
  } catch (error) { next(error); }
}
