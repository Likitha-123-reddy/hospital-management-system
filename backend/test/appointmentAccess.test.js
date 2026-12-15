import test from 'node:test';
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import Appointment from '../src/models/Appointment.js';
import User from '../src/models/User.js';
import { assignDoctor, createAppointment, listAppointments, listAssignableDoctors, updateAppointment } from '../src/controllers/appointmentController.js';
import { allowRoles } from '../src/middleware/roleMiddleware.js';

const patientId = '507f1f77bcf86cd799439011';
const otherPatientId = '507f1f77bcf86cd799439012';
const doctorId = '507f1f77bcf86cd799439013';
const otherDoctorId = '507f1f77bcf86cd799439014';
const receptionistId = '507f1f77bcf86cd799439015';

function response() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

async function invoke(handler, req, res = response()) {
  let nextError;
  await handler(req, res, error => { nextError = error; });
  if (nextError) throw nextError;
  return res;
}

function appointment(overrides = {}) {
  return {
    _id: '507f1f77bcf86cd799439020',
    patient: patientId,
    patientName: 'Patient One',
    patientEmail: 'patient@example.test',
    doctor: null,
    preferredAt: new Date(Date.now() + 86_400_000),
    reason: 'Checkup',
    status: 'requested',
    staffNote: '',
    save: mock.fn(async function save() { return this; }),
    populate: mock.fn(async function populate() { return this; }),
    ...overrides
  };
}

function findQuery(rows) {
  return {
    populate: mock.fn(function populate() { return this; }),
    sort: mock.fn(function sort() { return this; }),
    limit: mock.fn(async function limit() { return rows; })
  };
}

test('patient appointment list is scoped to the authenticated patient', async t => {
  let filter;
  const query = findQuery([{ _id: 'own-appointment' }]);
  t.mock.method(Appointment, 'find', value => { filter = value; return query; });

  const res = await invoke(listAppointments, { user: { id: patientId, role: 'patient' } });
  assert.deepEqual(filter, { patient: patientId });
  assert.equal(res.body.appointments.length, 1);
});

test('doctor appointment list is scoped to appointments assigned to that doctor', async t => {
  let filter;
  const query = findQuery([{ _id: 'assigned-appointment' }]);
  t.mock.method(Appointment, 'find', value => { filter = value; return query; });

  const res = await invoke(listAppointments, { user: { id: doctorId, role: 'doctor' } });
  assert.deepEqual(filter, { doctor: doctorId });
  assert.equal(res.body.appointments[0]._id, 'assigned-appointment');
});

test('receptionist appointment list includes all appointments for management', async t => {
  let filter;
  const query = findQuery([{ _id: 'one' }, { _id: 'two' }]);
  t.mock.method(Appointment, 'find', value => { filter = value; return query; });

  const res = await invoke(listAppointments, { user: { id: receptionistId, role: 'receptionist' } });
  assert.deepEqual(filter, {});
  assert.equal(res.body.appointments.length, 2);
});

test('receptionist assignment choices include only active approved doctors', async t => {
  let filter;
  const query = {
    select: mock.fn(function select() { return this; }),
    sort: mock.fn(async () => [{ _id: doctorId, name: 'Dr One' }])
  };
  t.mock.method(User, 'find', value => { filter = value; return query; });

  const res = await invoke(listAssignableDoctors, { user: { id: receptionistId, role: 'receptionist' } });
  assert.deepEqual(filter, { role: 'doctor', active: true, approvalStatus: 'approved' });
  assert.equal(res.body.doctors.length, 1);
});

test('patient cannot cancel another patient appointment', async t => {
  const record = appointment({ patient: otherPatientId });
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(updateAppointment, { user: { id: patientId, role: 'patient' }, params: { id: record._id }, body: { status: 'cancelled' } });
  assert.equal(res.statusCode, 404);
  assert.equal(record.save.mock.callCount(), 0);
});

test('patient may cancel their own pending appointment only', async t => {
  const record = appointment();
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(updateAppointment, { user: { id: patientId, role: 'patient' }, params: { id: record._id }, body: { status: 'cancelled', doctor: doctorId, staffNote: 'unauthorized write' } });
  assert.equal(res.statusCode, 200);
  assert.equal(record.status, 'cancelled');
  assert.equal(record.doctor, null);
  assert.equal(record.staffNote, '');
  assert.equal(record.save.mock.callCount(), 1);
});

test('patient cannot create an appointment on behalf of another patient or set a doctor', async t => {
  let payload;
  t.mock.method(Appointment, 'create', async value => { payload = value; return { ...value, _id: 'created' }; });
  const res = await invoke(createAppointment, {
    user: { id: patientId, name: 'Patient One', email: 'patient@example.test', role: 'patient' },
    body: { preferredAt: new Date(Date.now() + 86_400_000).toISOString(), reason: 'Checkup', patient: otherPatientId, patientEmail: 'other@example.test', doctor: doctorId }
  });

  assert.equal(res.statusCode, 201);
  assert.equal(String(payload.patient), patientId);
  assert.equal(payload.patientEmail, 'patient@example.test');
  assert.equal(Object.hasOwn(payload, 'doctor'), false);
});

test('doctor cannot view or update an appointment assigned to another doctor', async t => {
  const record = appointment({ doctor: otherDoctorId });
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(updateAppointment, { user: { id: doctorId, role: 'doctor' }, params: { id: record._id }, body: { status: 'confirmed' } });
  assert.equal(res.statusCode, 404);
  assert.equal(record.save.mock.callCount(), 0);
});

test('doctor cannot update an unassigned appointment', async t => {
  const record = appointment({ doctor: null });
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(updateAppointment, { user: { id: doctorId, role: 'doctor' }, params: { id: record._id }, body: { status: 'confirmed' } });
  assert.equal(res.statusCode, 404);
  assert.equal(record.save.mock.callCount(), 0);
});

test('assigned doctor can update their appointment', async t => {
  const record = appointment({ doctor: doctorId });
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(updateAppointment, { user: { id: doctorId, role: 'doctor' }, params: { id: record._id }, body: { status: 'confirmed' } });
  assert.equal(res.statusCode, 200);
  assert.equal(record.status, 'confirmed');
  assert.equal(record.reviewedBy, doctorId);
});

test('receptionist can manage appointment status across the queue', async t => {
  const record = appointment({ patient: otherPatientId });
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(updateAppointment, { user: { id: receptionistId, role: 'receptionist' }, params: { id: record._id }, body: { status: 'confirmed' } });
  assert.equal(res.statusCode, 200);
  assert.equal(record.status, 'confirmed');
  assert.equal(record.reviewedBy, receptionistId);
});

test('only active approved doctors can be assigned by a receptionist', async t => {
  const record = appointment();
  t.mock.method(User, 'findOne', () => ({ select: async () => null }));
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(assignDoctor, { user: { id: receptionistId, role: 'receptionist' }, params: { id: record._id }, body: { doctorId } });
  assert.equal(res.statusCode, 404);
  assert.equal(record.doctor, null);
  assert.equal(record.save.mock.callCount(), 0);
});

test('receptionist can explicitly assign an approved doctor without auto-assigning other appointments', async t => {
  const record = appointment();
  const doctor = { _id: doctorId, name: 'Dr One', specialty: 'Primary care' };
  t.mock.method(User, 'findOne', () => ({ select: async () => doctor }));
  t.mock.method(Appointment, 'findById', async () => record);

  const res = await invoke(assignDoctor, { user: { id: receptionistId, role: 'receptionist' }, params: { id: record._id }, body: { doctorId } });
  assert.equal(res.statusCode, 200);
  assert.equal(String(record.doctor), doctorId);
  assert.equal(record.save.mock.callCount(), 1);
  assert.equal(record.populate.mock.callCount(), 1);
});

test('role middleware denies patients and doctors access to receptionist assignment routes', () => {
  for (const role of ['patient', 'doctor', 'admin']) {
    let statusCode = 200;
    let nextCalled = false;
    allowRoles('receptionist')({ user: { role, approvalStatus: 'approved' } }, { status(code) { statusCode = code; return this; }, json() {} }, () => { nextCalled = true; });
    assert.equal(statusCode, 403, `${role} should be forbidden`);
    assert.equal(nextCalled, false, `${role} should not reach the assignment handler`);
  }
});

test('role middleware denies administrators access to appointment routes', () => {
  let statusCode = 200;
  let nextCalled = false;
  allowRoles('patient', 'doctor', 'receptionist')({ user: { role: 'admin' } }, { status(code) { statusCode = code; return this; }, json() {} }, () => { nextCalled = true; });
  assert.equal(statusCode, 403);
  assert.equal(nextCalled, false);
});
