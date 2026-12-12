require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const User = require('./models/User');
const Classroom = require('./models/Classroom');
const { backfillLegacyTeacherTelemetry } = require('./utils/backfill');
const authRoutes = require('./routes/auth');
const studentRoutes = require('./routes/students');
const subjectRoutes = require('./routes/subjects');
const timeSlotRoutes = require('./routes/timeslots');
const classroomRoutes = require('./routes/classrooms');
const sessionRoutes = require('./routes/sessions');
const attendanceRoutes = require('./routes/attendance');
const analyticsRoutes = require('./routes/analytics');
const proxyLogRoutes = require('./routes/proxyLogs');

const app = express();
const server = http.createServer(app);

const ALLOWED_ORIGINS = new Set(
  [
    ...(process.env.CLIENT_URL || '')
      .split(',')
      .map((s) => s.trim().replace(/\/$/, ''))
      .filter(Boolean),
    'https://proxyguard-three.vercel.app',
    'http://localhost:5173',
    'http://localhost',
    'https://localhost',
    'capacitor://localhost',
    'http://10.113.171.121:5000',
    'http://10.113.171.121:5173',
  ].filter(Boolean)
);

const LAN_ORIGIN_REGEX = /^https?:\/\/(10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/;

function corsOriginValidator(origin, callback) {
  const normalized = origin ? origin.trim().replace(/\/$/, '') : '';
  if (!normalized || ALLOWED_ORIGINS.has(normalized) || LAN_ORIGIN_REGEX.test(normalized)) {
    return callback(null, true);
  }
  console.warn(`[CORS] Blocked origin: ${origin}`);
  return callback(new Error(`CORS origin not allowed: ${origin}`));
}

const corsOptions = {
  origin: corsOriginValidator,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  credentials: true,
};

const io = new Server(server, {
  cors: corsOptions,
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.on('join:session', (sessionId) => {
    if (sessionId) {
      socket.join(`session:${sessionId}`);
    }
  });

  socket.on('leave:session', (sessionId) => {
    if (sessionId) {
      socket.leave(`session:${sessionId}`);
    }
  });
});

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));
app.use(express.json({ limit: '2mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'ProxyGuard API', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/subjects', subjectRoutes);
app.use('/api/timeslots', timeSlotRoutes);
app.use('/api/classrooms', classroomRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/proxy-logs', proxyLogRoutes);

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/proxyguard';

mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log('Connected to MongoDB');
    await User.syncIndexes();
    await Classroom.syncIndexes();
    console.log('User & Classroom indexes synced');
    const backfillResult = await backfillLegacyTeacherTelemetry();
    if (
      backfillResult.updatedClassrooms > 0 ||
      backfillResult.updatedAttendance > 0 ||
      backfillResult.updatedProxies > 0
    ) {
      console.log('Backfilled legacy telemetry:', backfillResult);
    }
    server.listen(PORT, '0.0.0.0', () => {
      console.log(`ProxyGuard server running on http://0.0.0.0:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  });
