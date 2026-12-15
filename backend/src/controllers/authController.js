import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const publicUser = user => ({ id: user.id, name: user.name, email: user.email, role: user.role, phone: user.phone, specialty: user.specialty, approvalStatus: user.approvalStatus });
const issueToken = user => jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '1d' });

export async function register(req, res, next) {
  try {
    const { name, email, password, role, phone = '', specialty = '' } = req.body;
    if (!name?.trim() || !email?.trim() || !password || !role) return res.status(400).json({ message: 'Name, email, password, and role are required.' });
    if (!['patient', 'doctor', 'receptionist'].includes(role)) return res.status(400).json({ message: 'Select a valid account type.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    const user = await User.create({ name, email, password, role, phone, specialty, approvalStatus: role === 'patient' ? 'approved' : 'pending' });
    return res.status(201).json({ message: role === 'patient' ? 'Your account is ready.' : 'Registration received. Sign in once an administrator approves your account.', user: publicUser(user), ...(role === 'patient' ? { token: issueToken(user) } : {}) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with this email already exists.' });
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.comparePassword(password))) return res.status(401).json({ message: 'Email or password is incorrect.' });
    if (user.role === 'admin') return res.status(403).json({ message: 'Use the administrator sign-in page.' });
    if (role && user.role !== role) return res.status(403).json({ message: `This account is registered as ${user.role}. Choose the matching role to sign in.` });
    if (!user.active) return res.status(403).json({ message: 'This account has been disabled. Contact the hospital administrator.' });
    if (['doctor', 'receptionist'].includes(user.role) && user.approvalStatus !== 'approved') return res.status(403).json({ message: user.approvalStatus === 'rejected' ? 'Your registration was not approved. Contact the hospital administrator.' : 'Your account is awaiting administrative approval.', approvalStatus: user.approvalStatus });
    res.json({ message: 'Welcome back.', user: publicUser(user), token: issueToken(user) });
  } catch (error) { next(error); }
}

export function me(req, res) { res.json({ user: publicUser(req.user) }); }
