import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import connectDB from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import userRoutes from './routes/userRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';

const app = express();
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error('JWT_SECRET must be configured with at least 32 characters');
app.use(helmet());
const allowedOrigins = new Set(
  (process.env.CLIENT_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map(origin => origin.trim().replace(/\/$/, ''))
    .filter(Boolean)
);
if (process.env.NODE_ENV === 'development') allowedOrigins.add('http://localhost:5173');
app.use(cors({
  origin(origin, callback) {
    const normalizedOrigin = origin?.replace(/\/$/, '');
    const isLocalViteOrigin = process.env.NODE_ENV === 'development'
      && /^http:\/\/localhost:\d+$/.test(normalizedOrigin || '');
    if (!origin || allowedOrigins.has(normalizedOrigin) || isLocalViteOrigin) return callback(null, true);
    return callback(null, false);
  },
  credentials: false
}));
app.use(express.json({ limit: '20kb' }));
app.get('/api/health', (_req, res) => res.json({ status: 'ok', service: 'hospital-management-api' }));
app.use('/api/auth', rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: 'draft-7', legacyHeaders: false }), authRoutes);
app.use('/api/admin', rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: 'draft-7', legacyHeaders: false }), adminRoutes);
app.use('/api/users', userRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use((req, res) => res.status(404).json({ message: 'Route not found.' }));
app.use((error, _req, res, _next) => {
  console.error(error);
  if (error.name === 'ValidationError') return res.status(400).json({ message: 'Please check the submitted details.' });
  if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid resource identifier.' });
  res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

const port = process.env.PORT || 5001;
connectDB().then(() => app.listen(port, () => console.log(`API listening on port ${port}`))).catch(error => { console.error('Database connection failed:', error.message); process.exit(1); });
