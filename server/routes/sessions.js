const crypto = require('crypto');
const express = require('express');
const Session = require('../models/Session');
const Subject = require('../models/Subject');
const TimeSlot = require('../models/TimeSlot');
const Classroom = require('../models/Classroom');
const AttendanceRecord = require('../models/AttendanceRecord');
const ProxyAttemptLog = require('../models/ProxyAttemptLog');
const User = require('../models/User');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

const ROTATION_INTERVAL_MS = 5000;
const PREV_GRACE_MS = 15000;
const activeTimers = new Map();

function generateToken() {
  return crypto.randomBytes(16).toString('hex');
}

function generatePin() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function startRotationTimer(sessionId, io) {
  const idStr = String(sessionId);
  if (activeTimers.has(idStr)) {
    clearInterval(activeTimers.get(idStr));
  }

  const timer = setInterval(async () => {
    try {
      const session = await Session.findById(idStr);
      if (!session || !session.isActive) {
        clearInterval(timer);
        activeTimers.delete(idStr);
        return;
      }

      const rotatedAt = new Date();
      const history = Array.isArray(session.recentTokens) ? [...session.recentTokens] : [];
      if (session.currentToken || session.currentPin) {
        history.push({
          token: session.currentToken,
          pin: session.currentPin,
          rotatedAt,
        });
      }
      session.recentTokens = history.slice(-3);
      session.prevToken = session.currentToken;
      session.prevPin = session.currentPin;
      session.currentToken = generateToken();
      session.currentPin = generatePin();
      session.tokenUpdatedAt = rotatedAt;
      await session.save();

      if (io) {
        io.to(`session:${idStr}`).emit('session:token_updated', {
          sessionId: idStr,
          currentToken: session.currentToken,
          currentPin: session.currentPin,
          tokenUpdatedAt: session.tokenUpdatedAt,
          rotationMs: ROTATION_INTERVAL_MS,
        });
      }
    } catch (err) {
      console.error(`Rotation error for session ${idStr}:`, err.message);
    }
  }, ROTATION_INTERVAL_MS);

  activeTimers.set(idStr, timer);
}

// POST /api/sessions/start (Teacher only)
router.post('/start', protect, requireRole('teacher'), async (req, res) => {
  try {
    const { subjectId, classroomId, timeSlotId, timeSlot } = req.body;
    if (!subjectId || !classroomId || (!timeSlotId && !String(timeSlot || '').trim())) {
      return res.status(400).json({
        message: 'subjectId, classroomId, and timeSlotId (or timeSlot) are required',
      });
    }

    const subj = await Subject.findOne({ _id: subjectId, teacherId: req.user._id });
    if (!subj) {
      return res.status(404).json({ message: 'Selected subject not found' });
    }
    const resolvedSubjectId = subj._id;
    const resolvedCode = subj.subjectCode;
    const resolvedName = subj.subjectName;

    let resolvedTimeSlotId;
    let resolvedTimeSlot = String(timeSlot || '').trim();
    if (timeSlotId) {
      const slot = await TimeSlot.findOne({ _id: timeSlotId, teacherId: req.user._id });
      if (!slot) {
        return res.status(404).json({ message: 'Selected class timing not found' });
      }
      resolvedTimeSlotId = slot._id;
      resolvedTimeSlot = slot.label;
    }

    const classroom = await Classroom.findOne({ _id: classroomId, teacherId: req.user._id });
    if (!classroom) {
      return res.status(404).json({ message: 'Classroom not found' });
    }

    const session = await Session.create({
      teacherId: req.user._id,
      subjectId: resolvedSubjectId,
      subjectCode: resolvedCode,
      subjectName: resolvedName,
      classroomId: classroom._id,
      timeSlotId: resolvedTimeSlotId,
      timeSlot: resolvedTimeSlot,
      startTime: new Date(),
      isActive: true,
      currentToken: generateToken(),
      currentPin: generatePin(),
      prevToken: null,
      prevPin: null,
      tokenUpdatedAt: new Date(),
    });

    const populated = await Session.findById(session._id)
      .populate('classroomId', 'roomNumber centerCoords allowedRadiusMeters')
      .populate('teacherId', 'name email');

    const io = req.app.get('io');
    startRotationTimer(session._id, io);
    if (io) {
      const publicSession = {
        _id: populated._id,
        subjectCode: populated.subjectCode,
        subjectName: populated.subjectName,
        classroomId: populated.classroomId,
        teacherId: populated.teacherId,
        startTime: populated.startTime,
        isActive: populated.isActive,
      };
      io.emit('session:started', { session: publicSession });
    }

    return res.status(201).json({ session: populated, rotationMs: ROTATION_INTERVAL_MS });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to start session', error: err.message });
  }
});

// POST /api/sessions/:id/end (Teacher only)
router.post('/:id/end', protect, requireRole('teacher'), async (req, res) => {
  try {
    const session = await Session.findOne({ _id: req.params.id, teacherId: req.user._id });
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const idStr = String(session._id);
    if (activeTimers.has(idStr)) {
      clearInterval(activeTimers.get(idStr));
      activeTimers.delete(idStr);
    }

    session.isActive = false;
    session.endTime = new Date();
    await session.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`session:${idStr}`).emit('session:ended', { sessionId: idStr, endTime: session.endTime });
      io.emit('session:ended', { sessionId: idStr, endTime: session.endTime });
    }

    return res.json({ session });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to end session', error: err.message });
  }
});

// GET /api/sessions/active (Any authenticated user; excludes secret tokens)
router.get('/active', protect, async (req, res) => {
  try {
    const sessions = await Session.find({ isActive: true })
      .select('-currentToken -currentPin -prevToken -prevPin')
      .populate('classroomId', 'roomNumber centerCoords allowedRadiusMeters')
      .populate('teacherId', 'name department')
      .sort({ startTime: -1 })
      .lean();

    if (req.user.role === 'student' && sessions.length > 0) {
      const sessionIds = sessions.map((s) => s._id);
      const markedRecords = await AttendanceRecord.find({
        studentId: req.user._id,
        sessionId: { $in: sessionIds },
        status: 'present',
      }).lean();

      const markedMap = new Map(markedRecords.map((r) => [String(r.sessionId), r]));
      const enriched = sessions.map((s) => {
        const rec = markedMap.get(String(s._id));
        return {
          ...s,
          alreadyMarked: Boolean(rec),
          markedAt: rec?.markedAt || null,
          verificationMethod: rec?.verificationMethod || null,
          distanceFromCenter: rec?.distanceFromCenter ?? null,
        };
      });
      return res.json({ sessions: enriched });
    }

    return res.json({ sessions });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch active sessions', error: err.message });
  }
});

async function handleGetTeacherSessions(req, res) {
  try {
    const { subjectCode, classroomId } = req.query;
    if (!subjectCode || !classroomId) {
      return res.json({ sessions: [] });
    }

    const cleanCode = String(subjectCode).trim().toUpperCase();
    const filter = { teacherId: req.user._id };
    if (classroomId !== 'ALL') {
      filter.classroomId = classroomId;
    }
    if (cleanCode !== 'ALL') {
      filter.$or = [{ subjectCode: cleanCode }, { subjectCode: null }, { subjectCode: '' }];
    }

    const sessions = await Session.find(filter)
      .populate('classroomId', 'roomNumber centerCoords allowedRadiusMeters')
      .sort({ startTime: -1 });

    const enriched = await Promise.all(
      sessions.map(async (s) => {
        const [presentCount, proxyCount] = await Promise.all([
          AttendanceRecord.countDocuments({ sessionId: s._id, status: 'present' }),
          ProxyAttemptLog.countDocuments({ sessionId: s._id }),
        ]);
        return {
          ...s.toObject(),
          presentCount,
          proxyCount,
        };
      })
    );

    return res.json({ sessions: enriched });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load teacher sessions', error: err.message });
  }
}

// GET /api/sessions/history (ALL saved sessions belonging to logged-in teacher, including legacy)
router.get('/history', protect, requireRole('teacher'), async (req, res) => {
  try {
    const sessions = await Session.find({ teacherId: req.user._id })
      .populate('classroomId', 'roomNumber centerCoords allowedRadiusMeters')
      .sort({ startTime: -1, createdAt: -1 });

    const enriched = await Promise.all(
      sessions.map(async (s) => {
        const [presentCount, proxyCount] = await Promise.all([
          AttendanceRecord.countDocuments({ sessionId: s._id, status: 'present' }),
          ProxyAttemptLog.countDocuments({ sessionId: s._id }),
        ]);
        const obj = s.toObject();
        return {
          ...obj,
          subjectCode: obj.subjectCode || 'Legacy Session',
          subjectName: obj.subjectName || 'Legacy Session',
          timeSlot: obj.timeSlot || null,
          endedAt: obj.endTime || null,
          presentCount,
          proxyCount,
        };
      })
    );

    return res.json({ sessions: enriched });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load session history', error: err.message });
  }
});

// GET /api/sessions (Context-scoped teacher sessions)
router.get('/', protect, requireRole('teacher'), handleGetTeacherSessions);

// GET /api/sessions/teacher (Context-scoped teacher sessions)
router.get('/teacher', protect, requireRole('teacher'), handleGetTeacherSessions);

// GET /api/sessions/:id (Teacher session details + live records & proxy logs)
router.get('/:id', protect, requireRole('teacher'), async (req, res) => {
  try {
    const session = await Session.findOne({ _id: req.params.id, teacherId: req.user._id })
      .populate('classroomId', 'roomNumber centerCoords allowedRadiusMeters')
      .populate('teacherId', 'name email');

    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const teacherSessionIds = await Session.find({
      teacherId: req.user._id,
      subjectCode: session.subjectCode,
      classroomId: session.classroomId?._id || session.classroomId,
    }).distinct('_id');
    const enrolledStudentIds =
      teacherSessionIds.length > 0
        ? await AttendanceRecord.find({ sessionId: { $in: teacherSessionIds } }).distinct('studentId')
        : [];

    const [records, proxyLogs, allStudents] = await Promise.all([
      AttendanceRecord.find({ sessionId: session._id })
        .populate('studentId', 'name usn email department semester')
        .sort({ markedAt: -1 }),
      ProxyAttemptLog.find({ sessionId: session._id }).sort({ attemptedAt: -1 }),
      enrolledStudentIds.length > 0
        ? User.find({ _id: { $in: enrolledStudentIds }, role: 'student' })
            .select('_id name usn email department semester')
            .sort({ usn: 1 })
        : Promise.resolve([]),
    ]);

    const recordMap = new Map(records.map((r) => [String(r.studentId?._id || r.studentId), r]));
    const roster = allStudents.map((st) => {
      const rec = recordMap.get(String(st._id));
      return {
        studentId: st._id,
        name: st.name,
        usn: st.usn || 'N/A',
        department: st.department || '-',
        semester: st.semester || '-',
        status: rec?.status || 'absent',
        verificationMethod: rec?.verificationMethod || null,
        markedAt: rec?.markedAt || null,
      };
    });

    return res.json({
      session,
      records,
      proxyLogs,
      roster,
      rotationMs: ROTATION_INTERVAL_MS,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to fetch session details', error: err.message });
  }
});

// PUT /api/sessions/:id/override (Teacher manual Present/Absent toggle for active or completed sessions)
router.put('/:id/override', protect, requireRole('teacher'), async (req, res) => {
  try {
    const { studentId, status } = req.body;
    if (!studentId || !['present', 'absent'].includes(status)) {
      return res.status(400).json({ message: 'studentId and status (present | absent) are required' });
    }

    const session = await Session.findOne({ _id: req.params.id, teacherId: req.user._id });
    if (!session) {
      return res.status(404).json({ message: 'Session not found' });
    }

    const existing = await AttendanceRecord.findOne({ sessionId: session._id, studentId });
    let record;
    if (existing) {
      existing.status = status;
      existing.markedAt = new Date();
      record = await existing.save();
    } else {
      record = await AttendanceRecord.create({
        sessionId: session._id,
        teacherId: session.teacherId,
        classroomId: session.classroomId,
        studentId,
        subjectCode: session.subjectCode,
        subjectName: session.subjectName,
        timeSlot: session.timeSlot || null,
        status,
        markedAt: new Date(),
        verificationMethod: 'pin_laptop',
        distanceFromCenter: 0,
      });
    }

    const populated = await AttendanceRecord.findById(record._id).populate(
      'studentId',
      'name usn email department semester'
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`session:${String(session._id)}`).emit('attendance:override', populated);
    }

    return res.json({ record: populated });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to override attendance', error: err.message });
  }
});

module.exports = router;
