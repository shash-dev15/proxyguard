const express = require('express');
const ss = require('simple-statistics');
const Session = require('../models/Session');
const AttendanceRecord = require('../models/AttendanceRecord');
const ProxyAttemptLog = require('../models/ProxyAttemptLog');
const User = require('../models/User');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

const CRITICAL_THRESHOLD = 75;
const SAFE_THRESHOLD = 85;

function getShortageMeta(presentCount, conducted, orderedSessions = [], presentSessionIds = new Set()) {
  const present = Math.max(0, Number(presentCount) || 0);
  const conductedCount = Math.max(0, Number(conducted) || 0);
  const absent = Math.max(0, conductedCount - present);
  const currentPct = conductedCount > 0 ? Math.round((present / conductedCount) * 1000) / 10 : 0;

  let status = 'Safe';
  let riskTier = 'green';
  if (conductedCount > 0 && currentPct < CRITICAL_THRESHOLD) {
    status = 'Shortage';
    riskTier = 'red';
  } else if (conductedCount > 0 && currentPct < SAFE_THRESHOLD) {
    status = 'Borderline';
    riskTier = 'amber';
  }

  // Exact closed-form recovery / skip buffer purely from (conducted, present)
  const classesTo75 =
    conductedCount === 0 || currentPct >= CRITICAL_THRESHOLD
      ? 0
      : Math.max(0, Math.ceil((0.75 * conductedCount - present) / 0.25));

  const classesTo85 =
    conductedCount === 0 || currentPct >= SAFE_THRESHOLD
      ? 0
      : Math.max(0, Math.ceil((0.85 * conductedCount - present) / 0.15));

  const safeSkips75 =
    conductedCount > 0 && currentPct >= CRITICAL_THRESHOLD
      ? Math.max(0, Math.floor((present - 0.75 * conductedCount) / 0.75))
      : 0;

  // Dynamic OLS Linear Regression over chronological session series (x_i = 1..conducted, y_i = cumulativePct_i)
  let b1 = 0;
  let b0 = currentPct;
  let projected5Pct = currentPct;
  let projected10Pct = currentPct;

  if (conductedCount > 0 && orderedSessions.length > 0) {
    let cumPresent = 0;
    const points = [];
    orderedSessions.forEach((sess, idx) => {
      const x = idx + 1;
      if (presentSessionIds.has(String(sess._id))) {
        cumPresent += 1;
      }
      points.push([x, (cumPresent / x) * 100]);
    });

    if (points.length >= 2) {
      const reg = ss.linearRegression(points);
      b1 = Math.round(reg.m * 100) / 100;
      b0 = Math.round(reg.b * 100) / 100;
      projected5Pct = Math.max(
        0,
        Math.min(100, Math.round((reg.b + reg.m * (conductedCount + 5)) * 10) / 10)
      );
      projected10Pct = Math.max(
        0,
        Math.min(100, Math.round((reg.b + reg.m * (conductedCount + 10)) * 10) / 10)
      );
    }
  }

  const delta = projected5Pct - currentPct;
  const trend = b1 > 0.25 || delta > 0.5 ? 'improving' : b1 < -0.25 || delta < -0.5 ? 'declining' : 'steady';

  let forecastMessage = 'No classes conducted yet';
  if (conductedCount > 0) {
    if (currentPct < CRITICAL_THRESHOLD) {
      forecastMessage = `Attend next ${classesTo75} ${classesTo75 === 1 ? 'class' : 'classes'} for 75%`;
    } else if (currentPct < SAFE_THRESHOLD) {
      forecastMessage = `Buffer: ${safeSkips75} ${safeSkips75 === 1 ? 'class' : 'classes'} • Attend ${classesTo85} for 85%`;
    } else if (safeSkips75 > 0) {
      forecastMessage = `Buffer: ${safeSkips75} ${safeSkips75 === 1 ? 'class' : 'classes'}`;
    } else {
      forecastMessage = 'Safe standing (≥85%)';
    }
  }

  return {
    conducted: conductedCount,
    present,
    absent,
    currentPct,
    percentage: currentPct,
    status,
    riskTier,
    classesTo75,
    classesTo85,
    safeSkips75,
    classesNeededFor75: classesTo75,
    classesNeededFor85: classesTo85,
    safeSkipBuffer75: safeSkips75,
    classesCanSkip: safeSkips75,
    trendSlope: b1,
    intercept: b0,
    projected5Pct,
    projected10Pct,
    projectedPct: projected5Pct,
    projectedPercentage: projected5Pct,
    trend,
    trendDirection: trend,
    forecastMessage,
  };
}

/**
 * Builds cumulative actual attendance chart series + simple-statistics OLS regression trendline (+5 horizon).
 */
function buildTrendSeries(orderedSessions, presentSessionIds) {
  if (!orderedSessions.length) {
    return {
      trendSeries: [],
      trendSlope: 0,
    };
  }

  let cumulativeAttended = 0;
  const points = [];
  const trendSeries = [];

  orderedSessions.forEach((sess, idx) => {
    const step = idx + 1;
    if (presentSessionIds.has(String(sess._id))) {
      cumulativeAttended += 1;
    }
    const pct = Math.round((cumulativeAttended / step) * 1000) / 10;
    points.push([step, pct]);
    trendSeries.push({
      sessionIndex: step,
      label: `${sess.subjectCode} #${step}`,
      actualPercentage: pct,
      projectedPercentage: null,
    });
  });

  let slope = 0;
  if (points.length >= 2) {
    const reg = ss.linearRegression(points);
    const line = ss.linearRegressionLine(reg);
    slope = Math.round(reg.m * 100) / 100;

    trendSeries.forEach((pt, idx) => {
      pt.projectedPercentage = Math.max(0, Math.min(100, Math.round(line(idx + 1) * 10) / 10));
    });
    for (let ahead = 1; ahead <= 5; ahead++) {
      const nextStep = points.length + ahead;
      trendSeries.push({
        sessionIndex: nextStep,
        label: `+${ahead}`,
        actualPercentage: null,
        projectedPercentage: Math.max(0, Math.min(100, Math.round(line(nextStep) * 10) / 10)),
      });
    }
  }

  return { trendSeries, trendSlope: slope };
}

// GET /api/analytics/student
router.get('/student', protect, requireRole('student'), async (req, res) => {
  try {
    const [allSessions, myRecords] = await Promise.all([
      Session.find().select('_id subjectCode subjectName startTime isActive').sort({ startTime: 1 }),
      AttendanceRecord.find({ studentId: req.user._id }),
    ]);

    const presentSessionIds = new Set(
      myRecords.filter((r) => r.status === 'present').map((r) => String(r.sessionId))
    );

    const subjectMap = new Map();
    for (const session of allSessions) {
      const key = session.subjectCode;
      if (!subjectMap.has(key)) {
        subjectMap.set(key, {
          subjectCode: session.subjectCode,
          subjectName: session.subjectName,
          totalClasses: 0,
          attendedClasses: 0,
          sessions: [],
        });
      }
      const entry = subjectMap.get(key);
      entry.totalClasses += 1;
      entry.sessions.push(session);
      if (presentSessionIds.has(String(session._id))) {
        entry.attendedClasses += 1;
      }
    }

    const subjects = Array.from(subjectMap.values()).map((sub) => {
      const meta = getShortageMeta(
        sub.attendedClasses,
        sub.totalClasses,
        sub.sessions,
        presentSessionIds
      );
      const series = buildTrendSeries(sub.sessions, presentSessionIds);
      return {
        subjectCode: sub.subjectCode,
        subjectName: sub.subjectName,
        totalClasses: sub.totalClasses,
        attendedClasses: sub.attendedClasses,
        ...meta,
        trendSlope: series.trendSlope,
      };
    });

    const totalClasses = subjects.reduce((acc, s) => acc + s.totalClasses, 0);
    const attendedClasses = subjects.reduce((acc, s) => acc + s.attendedClasses, 0);
    const overallMeta = getShortageMeta(attendedClasses, totalClasses, allSessions, presentSessionIds);
    const overallSeries = buildTrendSeries(allSessions, presentSessionIds);

    return res.json({
      overall: {
        totalClasses,
        attendedClasses,
        ...overallMeta,
        ...overallSeries,
      },
      subjects,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to compute student analytics', error: err.message });
  }
});

function buildEmptyTeacherAnalytics() {
  return {
    totalSessions: 0,
    conductedClasses: 0,
    totalStudents: 0,
    shortageCount: 0,
    warningCount: 0,
    safeCount: 0,
    totalProxyAttempts: 0,
    sessionPresentCount: 0,
    studentStats: [],
    subjectStats: [],
    cohortHistogram: [
      { bracket: '<65%', rangeLabel: 'Severe (<65%)', count: 0, tier: 'critical' },
      { bracket: '65–74.9%', rangeLabel: 'Critical (65–74.9%)', count: 0, tier: 'critical' },
      { bracket: '75–79.9%', rangeLabel: 'Borderline Low (75–79.9%)', count: 0, tier: 'borderline' },
      { bracket: '80–84.9%', rangeLabel: 'Borderline High (80–84.9%)', count: 0, tier: 'borderline' },
      { bracket: '≥85%', rangeLabel: 'Safe (≥85%)', count: 0, tier: 'safe' },
    ],
    sessionTrend: [],
    spatialRadar: {
      totalPresent: 0,
      front: { label: 'Front Row (0–6m)', presentCount: 0, pct: 0, proxyAttempts: 0 },
      center: { label: 'Center Zone (6–14m)', presentCount: 0, pct: 0, proxyAttempts: 0 },
      back: { label: 'Back Benchers (14m+)', presentCount: 0, pct: 0, proxyAttempts: 0, anomalyFlag: false },
    },
    proxyLogs: [],
  };
}

// GET /api/analytics/teacher?subjectCode=...&classroomId=...&sessionId=...
router.get('/teacher', protect, requireRole('teacher'), async (req, res) => {
  try {
    const { subjectCode, classroomId, sessionId } = req.query;

    if ((!subjectCode || !classroomId) && !sessionId) {
      return res.json(buildEmptyTeacherAnalytics());
    }

    const sessionFilter = { teacherId: req.user._id };
    if (subjectCode) {
      const cleanCode = String(subjectCode).trim().toUpperCase();
      if (cleanCode !== 'ALL') {
        sessionFilter.$or = [{ subjectCode: cleanCode }, { subjectCode: null }, { subjectCode: '' }];
      }
    }
    if (classroomId && classroomId !== 'ALL') {
      sessionFilter.classroomId = classroomId;
    }

    const teacherSessions = await Session.find(sessionFilter)
      .select('_id subjectCode subjectName startTime classroomId')
      .sort({ startTime: 1 });
    const sessionIds = teacherSessions.map((s) => s._id);

    let scopedSession = null;
    if (sessionId) {
      scopedSession = await Session.findOne({ _id: sessionId, ...sessionFilter }).select(
        '_id subjectCode subjectName startTime classroomId'
      );
      if (!scopedSession) {
        return res.json(buildEmptyTeacherAnalytics());
      }
    }

    const allTeacherRecords =
      sessionIds.length > 0
        ? await AttendanceRecord.find({ sessionId: { $in: sessionIds } })
        : [];
    const enrolledStudentIds = Array.from(
      new Set(allTeacherRecords.map((r) => String(r.studentId)))
    );

    const activeTelemetrySessionIds = scopedSession ? [scopedSession._id] : sessionIds;

    const [students, proxyLogs] = await Promise.all([
      enrolledStudentIds.length > 0
        ? User.find({ _id: { $in: enrolledStudentIds }, role: 'student' })
            .select('_id name usn email department semester deviceId')
            .sort({ usn: 1 })
        : Promise.resolve([]),
      activeTelemetrySessionIds.length > 0
        ? ProxyAttemptLog.find({ sessionId: { $in: activeTelemetrySessionIds } })
            .populate({
              path: 'sessionId',
              select: 'subjectCode subjectName classroomId',
              populate: { path: 'classroomId', select: 'roomNumber' },
            })
            .sort({ attemptedAt: -1 })
            .limit(500)
        : Promise.resolve([]),
    ]);

    const records = allTeacherRecords.filter((r) => r.status === 'present');
    const telemetryRecords = scopedSession
      ? records.filter((r) => String(r.sessionId) === String(scopedSession._id))
      : records;

    const totalSessions = teacherSessions.length;
    const studentPresentMap = new Map();
    const sessionPresentCounts = new Map();
    for (const r of records) {
      const id = String(r.studentId);
      const sessKey = String(r.sessionId);
      if (!studentPresentMap.has(id)) {
        studentPresentMap.set(id, new Set());
      }
      studentPresentMap.get(id).add(sessKey);
      sessionPresentCounts.set(sessKey, (sessionPresentCounts.get(sessKey) || 0) + 1);
    }

    const sessionsBySubject = new Map();
    for (const s of teacherSessions) {
      if (!sessionsBySubject.has(s.subjectCode)) {
        sessionsBySubject.set(s.subjectCode, {
          subjectCode: s.subjectCode,
          subjectName: s.subjectName,
          sessions: [],
        });
      }
      sessionsBySubject.get(s.subjectCode).sessions.push(s);
    }

    const studentStats = students.map((st) => {
      const presentSet = studentPresentMap.get(String(st._id)) || new Set();
      const attended = presentSet.size;
      const meta = getShortageMeta(attended, totalSessions, teacherSessions, presentSet);

      const subjectBreakdown = {};
      for (const [code, grp] of sessionsBySubject.entries()) {
        const subAtt = grp.sessions.filter((sess) => presentSet.has(String(sess._id))).length;
        subjectBreakdown[code] =
          grp.sessions.length > 0 ? Math.round((subAtt / grp.sessions.length) * 1000) / 10 : 100;
      }

      return {
        _id: st._id,
        name: st.name,
        usn: st.usn || 'N/A',
        department: st.department || '-',
        semester: st.semester || '-',
        deviceBound: Boolean(st.deviceId),
        deviceId: st.deviceId || null,
        attendedClasses: attended,
        totalClasses: totalSessions,
        subjectBreakdown,
        ...meta,
        eligibilityStatus: meta.percentage < CRITICAL_THRESHOLD ? 'Ineligible (<75%)' : 'Eligible',
      };
    });

    // 5-Bracket Cohort Distribution Histogram (scales cleanly to 70+ students)
    const cohortHistogram = [
      {
        bracket: '<65%',
        rangeLabel: 'Severe (<65%)',
        count: studentStats.filter((s) => s.percentage < 65).length,
        tier: 'critical',
      },
      {
        bracket: '65–74.9%',
        rangeLabel: 'Critical (65–74.9%)',
        count: studentStats.filter((s) => s.percentage >= 65 && s.percentage < 75).length,
        tier: 'critical',
      },
      {
        bracket: '75–79.9%',
        rangeLabel: 'Borderline Low (75–79.9%)',
        count: studentStats.filter((s) => s.percentage >= 75 && s.percentage < 80).length,
        tier: 'borderline',
      },
      {
        bracket: '80–84.9%',
        rangeLabel: 'Borderline High (80–84.9%)',
        count: studentStats.filter((s) => s.percentage >= 80 && s.percentage < 85).length,
        tier: 'borderline',
      },
      {
        bracket: '≥85%',
        rangeLabel: 'Safe (≥85%)',
        count: studentStats.filter((s) => s.percentage >= 85).length,
        tier: 'safe',
      },
    ];

    // Session-by-Session Attendance Trend for teacher's classes
    const totalStudentCount = students.length;
    const sessionTrend = teacherSessions.map((sess, idx) => {
      const presentCount = sessionPresentCounts.get(String(sess._id)) || 0;
      const attendancePct =
        totalStudentCount > 0 ? Math.round((presentCount / totalStudentCount) * 1000) / 10 : 0;
      const d = sess.startTime ? new Date(sess.startTime) : null;
      const dateStr = d
        ? d.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' })
        : `S${idx + 1}`;
      return {
        sessionId: sess._id,
        sessionNumber: idx + 1,
        label: `#${idx + 1}`,
        fullLabel: `${sess.subjectCode} #${idx + 1} (${dateStr})`,
        subjectCode: sess.subjectCode,
        presentCount,
        totalStudents: totalStudentCount,
        attendancePct,
      };
    });

    const subjectStats = Array.from(sessionsBySubject.values()).map((grp) => {
      const totalPossible = grp.sessions.length * students.length;
      const totalAttended = grp.sessions.reduce((acc, sess) => {
        let count = 0;
        for (const st of students) {
          const presentSet = studentPresentMap.get(String(st._id));
          if (presentSet && presentSet.has(String(sess._id))) count += 1;
        }
        return acc + count;
      }, 0);
      const avgPct = totalPossible > 0 ? Math.round((totalAttended / totalPossible) * 1000) / 10 : 100;
      return {
        subjectCode: grp.subjectCode,
        subjectName: grp.subjectName,
        sessionCount: grp.sessions.length,
        avgPercentage: avgPct,
      };
    });

    const shortageCount = studentStats.filter((s) => s.riskTier === 'red').length;
    const warningCount = studentStats.filter((s) => s.riskTier === 'amber').length;
    const safeCount = studentStats.filter((s) => s.riskTier === 'green').length;

    // Classroom Spatial Composition Radar (Front / Center / Back)
    const sessionStartMap = new Map(
      teacherSessions.map((s) => [String(s._id), s.startTime ? new Date(s.startTime).getTime() : 0])
    );
    const zoneCounts = { front: 0, center: 0, back: 0 };
    let backLateCount = 0;
    for (const r of telemetryRecords) {
      const dist = r.zoneDistanceMeters ?? r.distanceFromCenter ?? 8;
      const zone =
        r.classroomZone || (dist <= 6 ? 'front' : dist <= 14 ? 'center' : 'back');
      if (zoneCounts[zone] !== undefined) {
        zoneCounts[zone] += 1;
      } else {
        zoneCounts.center += 1;
      }
      if (zone === 'back' && r.markedAt) {
        const startMs = sessionStartMap.get(String(r.sessionId)) || 0;
        if (startMs > 0 && new Date(r.markedAt).getTime() - startMs > 10 * 60 * 1000) {
          backLateCount += 1;
        }
      }
    }

    const zoneProxies = { front: 0, center: 0, back: 0 };
    for (const log of proxyLogs) {
      const reason = (log.reason || '').toLowerCase();
      if (reason.includes('gps') || reason.includes('geofence') || reason.includes('outside')) {
        zoneProxies.back += 1;
      } else if (reason.includes('liveness') || reason.includes('biometric') || reason.includes('face')) {
        zoneProxies.front += 1;
      } else {
        zoneProxies.center += 1;
      }
    }

    const totalPresentSpatial = telemetryRecords.length;
    const toPct = (count) =>
      totalPresentSpatial > 0 ? Math.round((count / totalPresentSpatial) * 1000) / 10 : 0;
    const backPct = toPct(zoneCounts.back);

    const spatialRadar = {
      totalPresent: totalPresentSpatial,
      front: {
        label: 'Front Row (0–6m)',
        presentCount: zoneCounts.front,
        pct: toPct(zoneCounts.front),
        proxyAttempts: zoneProxies.front,
      },
      center: {
        label: 'Center Zone (6–14m)',
        presentCount: zoneCounts.center,
        pct: toPct(zoneCounts.center),
        proxyAttempts: zoneProxies.center,
      },
      back: {
        label: 'Back Benchers (14m+)',
        presentCount: zoneCounts.back,
        pct: backPct,
        proxyAttempts: zoneProxies.back,
        anomalyFlag: zoneProxies.back >= 2 || backLateCount >= 3 || (zoneProxies.back >= 1 && backPct >= 15),
      },
    };

    return res.json({
      totalSessions,
      conductedClasses: totalSessions,
      totalStudents: students.length,
      shortageCount,
      warningCount,
      safeCount,
      totalProxyAttempts: proxyLogs.length,
      sessionPresentCount: telemetryRecords.length,
      studentStats,
      subjectStats,
      cohortHistogram,
      sessionTrend,
      spatialRadar,
      proxyLogs,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to compute teacher analytics', error: err.message });
  }
});

module.exports = router;
