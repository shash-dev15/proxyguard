const express = require('express');
const ProxyAttemptLog = require('../models/ProxyAttemptLog');
const Session = require('../models/Session');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/proxy-logs?subjectCode=...&classroomId=...&sessionId=...
router.get('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const { subjectCode, classroomId, sessionId } = req.query;

    if (sessionId) {
      const session = await Session.findOne({ _id: sessionId, teacherId: req.user._id }).select('_id');
      if (!session) {
        return res.json({ proxyLogs: [] });
      }
      const proxyLogs = await ProxyAttemptLog.find({ sessionId: session._id })
        .populate({
          path: 'sessionId',
          select: 'subjectCode subjectName classroomId',
          populate: { path: 'classroomId', select: 'roomNumber' },
        })
        .sort({ attemptedAt: -1 })
        .limit(500);
      return res.json({ proxyLogs });
    }

    if (!subjectCode || !classroomId) {
      return res.json({ proxyLogs: [] });
    }

    const cleanCode = String(subjectCode).trim().toUpperCase();
    const sessionFilter = { teacherId: req.user._id };
    if (classroomId !== 'ALL') {
      sessionFilter.classroomId = classroomId;
    }
    if (cleanCode !== 'ALL') {
      sessionFilter.$or = [{ subjectCode: cleanCode }, { subjectCode: null }, { subjectCode: '' }];
    }

    const sessions = await Session.find(sessionFilter).select('_id');

    const sessionIds = sessions.map((s) => s._id);
    if (sessionIds.length === 0) {
      return res.json({ proxyLogs: [] });
    }

    const proxyLogs = await ProxyAttemptLog.find({ sessionId: { $in: sessionIds } })
      .populate({
        path: 'sessionId',
        select: 'subjectCode subjectName classroomId',
        populate: { path: 'classroomId', select: 'roomNumber' },
      })
      .sort({ attemptedAt: -1 })
      .limit(500);

    return res.json({ proxyLogs });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load proxy logs', error: err.message });
  }
});

module.exports = router;
