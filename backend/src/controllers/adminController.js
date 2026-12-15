import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export async function bootstrap(req, res, next) {
  try {
    const configuredKey = process.env.ADMIN_BOOTSTRAP_KEY;
    if (!configuredKey || req.get('x-bootstrap-key') !== configuredKey) return res.status(403).json({ message: 'Invalid bootstrap key.' });
    if (await User.exists({ role: 'admin' })) return res.status(409).json({ message: 'An administrator has already been created.' });
    const { name, email, password } = req.body;
    if (!name?.trim() || !email || !password || password.length < 12) return res.status(400).json({ message: 'Name, email, and a password of at least 12 characters are required.' });
    const user = await User.create({ name, email, password, role: 'admin', approvalStatus: 'approved' });
    res.status(201).json({ message: 'Administrator created. Sign in through the admin login API.', user: { id: user.id, name: user.name, email: user.email, role: user.role } });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' }); next(error); }
}

export async function listPending(_req, res, next) {
  try { const users = await User.find({ role: { $in: ['doctor', 'receptionist'] }, approvalStatus: 'pending' }).sort({ createdAt: 1 }); res.json({ users }); }
  catch (error) { next(error); }
}

export async function decide(req, res, next) {
  try {
    if (!['approved', 'rejected'].includes(req.body.status)) return res.status(400).json({ message: 'Status must be approved or rejected.' });
    const user = await User.findOneAndUpdate({ _id: req.params.id, role: { $in: ['doctor', 'receptionist'] }, approvalStatus: 'pending' }, { approvalStatus: req.body.status, ...(req.body.status === 'approved' ? { approvedAt: new Date() } : {}) }, { returnDocument: 'after', runValidators: true });
    if (!user) return res.status(404).json({ message: 'Pending staff application not found.' });
    res.json({ message: `Account ${req.body.status}.`, user });
  } catch (error) { next(error); }
}

export async function adminLogin(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim(), role: 'admin' }).select('+password');
    if (!user || !password || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    const jwt = await import('jsonwebtoken');
    res.json({ user: { id: user.id, name: user.name, email: user.email, role: 'admin' }, token: jwt.default.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }) });
  } catch (error) { next(error); }
}
