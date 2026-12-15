export const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ message: 'You do not have permission to access this resource.' });
  if (['doctor', 'receptionist'].includes(req.user.role) && req.user.approvalStatus !== 'approved') {
    return res.status(403).json({ message: 'Your account is awaiting administrative approval.', approvalStatus: req.user.approvalStatus });
  }
  next();
};
