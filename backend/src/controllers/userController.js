import User from '../models/User.js';
export async function dashboard(req, res, next) {
  try {
    const result = { message: `Welcome, ${req.user.name}.`, role: req.user.role };
    if (req.user.role === 'admin') result.pendingApplications = await User.countDocuments({ role: { $in: ['doctor', 'receptionist'] }, approvalStatus: 'pending' });
    res.json(result);
  } catch (error) { next(error); }
}
