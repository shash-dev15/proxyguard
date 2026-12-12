const crypto = require('crypto');
const express = require('express');
const geoip = require('geoip-lite');
const User = require('../models/User');
const Session = require('../models/Session');
const AttendanceRecord = require('../models/AttendanceRecord');
const ProxyAttemptLog = require('../models/ProxyAttemptLog');
const VerifiedScan = require('../models/VerifiedScan');
const { protect, requireRole } = require('../middleware/auth');
const { haversineDistanceMeters } = require('../utils/geo');
const { minEuclideanDistance, isValidDescriptor128, FACE_MATCH_THRESHOLD } = require('../utils/face');

const router = express.Router();

// In-memory brute-force counter keyed by `${sessionId}:${studentId}`
const failedAttempts = new Map();
const MAX_FAILED_ATTEMPTS = 3;
const PREV_GRACE_MS = 15000;
const SCAN_TICKET_TTL_MS = 120 * 1000;

function makeLogProxy(io, sessionId, user) {
  let cachedMeta = null;
  return async function logProxy(reason) {
    if (!cachedMeta && sessionId) {
      try {
        const s = await Session.findById(sessionId).select('teacherId classroomId subjectCode subjectName timeSlot');
        if (s) {
          cachedMeta = {
            teacherId: s.teacherId,
            classroomId: s.classroomId,
            subjectCode: s.subjectCode,
            subjectName: s.subjectName,
            timeSlot: s.timeSlot,
          };
        }
      } catch {
        // ignore invalid sessionId lookup
      }
    }
    const log = await ProxyAttemptLog.create({
      sessionId,
      ...(cachedMeta || {}),
      studentId: user._id,
      usn: user.usn || 'N/A',
      studentName: user.name,
      reason,
      attemptedAt: new Date(),
    });
    if (io) {
      io.to(`session:${String(sessionId)}`).emit('proxy:attempt', log);
      io.to(`session:${String(sessionId)}`).emit('proxy_alert', log);
    }
    return log;
  };
}

async function validateRotatingQrOrPin({
  session,
  verificationMethod,
  token,
  pin,
  attemptKey,
  logProxy,
}) {
  const currentFails = failedAttempts.get(attemptKey) || 0;
  if (currentFails >= MAX_FAILED_ATTEMPTS) {
    await logProxy('PIN Brute-Force Attempt (locked after 3 failed tries)');
    return {
      ok: false,
      status: 429,
      message: 'Too many failed verification attempts for this session. Contact your teacher.',
    };
  }

  const nowMs = Date.now();
  const elapsedSinceRotationMs = session.tokenUpdatedAt
    ? nowMs - new Date(session.tokenUpdatedAt).getTime()
    : Infinity;
  const withinPrevGrace = elapsedSinceRotationMs <= PREV_GRACE_MS;
  const recentHistory = Array.isArray(session.recentTokens) ? session.recentTokens : [];

  if (verificationMethod === 'face_qr') {
    const validFromHistory = recentHistory.some(
      (entry) =>
        entry.token === token &&
        entry.rotatedAt &&
        nowMs - new Date(entry.rotatedAt).getTime() <= PREV_GRACE_MS
    );
    const validToken =
      token &&
      (token === session.currentToken ||
        (withinPrevGrace && session.prevToken && token === session.prevToken) ||
        validFromHistory);
    if (!validToken) {
      const nextFails = currentFails + 1;
      failedAttempts.set(attemptKey, nextFails);
      await logProxy(
        nextFails >= MAX_FAILED_ATTEMPTS
          ? 'PIN Brute-Force Attempt (3 invalid QR submissions)'
          : 'Expired/Replay QR (invalid or expired token)'
      );
      return {
        ok: false,
        status: 403,
        message: 'Expired/Replay QR: Projector QR code already rotated. Please scan the live QR again.',
      };
    }
  } else {
    const validPinFromHistory = recentHistory.some(
      (entry) =>
        entry.pin === pin &&
        entry.rotatedAt &&
        nowMs - new Date(entry.rotatedAt).getTime() <= PREV_GRACE_MS
    );
    const validPin =
      pin &&
      (pin === session.currentPin ||
        (withinPrevGrace && session.prevPin && pin === session.prevPin) ||
        validPinFromHistory);
    if (!validPin) {
      const nextFails = currentFails + 1;
      failedAttempts.set(attemptKey, nextFails);
      await logProxy(
        nextFails >= MAX_FAILED_ATTEMPTS
          ? 'PIN Brute-Force Attempt (3 failed PIN tries)'
          : 'Expired/Replay QR (invalid or expired 6-digit PIN)'
      );
      return {
        ok: false,
        status: 403,
        message: 'Invalid or expired 6-digit PIN. Enter the current PIN shown on the projector.',
      };
    }
  }

  failedAttempts.delete(attemptKey);
  return { ok: true };
}

async function validateDeviceBinding({ sessionId, user, deviceId, logProxy }) {
  const cleanDeviceId = (deviceId || '').trim();
  if (!cleanDeviceId) {
    await logProxy('Device Mismatch (missing device identifier)');
    return { ok: false, status: 403, message: 'Device identifier is required' };
  }

  const sameSessionDeviceUse = await AttendanceRecord.findOne({
    sessionId,
    deviceId: cleanDeviceId,
    studentId: { $ne: user._id },
  });
  if (sameSessionDeviceUse) {
    await logProxy('Device Mismatch (device already used by another student in this session)');
    return {
      ok: false,
      status: 403,
      message: 'This device has already been used to mark attendance in this session',
    };
  }

  let pendingDeviceBind = false;
  if (!user.deviceId) {
    const ownedByOther = await User.findOne({
      deviceId: cleanDeviceId,
      _id: { $ne: user._id },
    });
    if (ownedByOther) {
      await logProxy('Device Mismatch (device permanently bound to another student)');
      return {
        ok: false,
        status: 403,
        message: 'This device is already bound to another student account.',
      };
    }
    pendingDeviceBind = true;
  } else if (user.deviceId !== cleanDeviceId) {
    await logProxy('Device Mismatch (unregistered device attempt)');
    return {
      ok: false,
      status: 403,
      message: 'Device mismatch: please use your permanently bound device',
    };
  }

  return { ok: true, cleanDeviceId, pendingDeviceBind };
}

// Stage 1: POST /api/attendance/verify-qr (Student only) -> Issues 120s single-use scanToken
router.post('/verify-qr', protect, requireRole('student'), async (req, res) => {
  const {
    sessionId,
    verificationMethod = 'face_qr',
    token,
    pin,
    deviceId,
    developerOptionsEnabled,
  } = req.body;
  const io = req.app.get('io');
  const logProxy = makeLogProxy(io, sessionId, req.user);

  try {
    if (developerOptionsEnabled === true) {
      await logProxy('GPS Spoof (Android Developer Options enabled on device)');
      return res.status(403).json({
        message: 'Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.',
      });
    }

    if (!sessionId || !['face_qr', 'pin_laptop'].includes(verificationMethod)) {
      return res.status(400).json({ message: 'Valid sessionId and verificationMethod are required' });
    }

    const session = await Session.findById(sessionId);
    if (!session || !session.isActive) {
      return res.status(400).json({ message: 'Session is not active or does not exist' });
    }

    const existingRecord = await AttendanceRecord.findOne({
      sessionId: session._id,
      studentId: req.user._id,
      status: 'present',
    });
    if (existingRecord) {
      return res.status(409).json({ message: 'Your attendance is already marked for this session.' });
    }

    const attemptKey = `${String(session._id)}:${String(req.user._id)}`;
    const qrCheck = await validateRotatingQrOrPin({
      session,
      verificationMethod,
      token,
      pin,
      attemptKey,
      logProxy,
    });
    if (!qrCheck.ok) {
      return res.status(qrCheck.status).json({ message: qrCheck.message });
    }

    const deviceCheck = await validateDeviceBinding({
      sessionId: session._id,
      user: req.user,
      deviceId,
      logProxy,
    });
    if (!deviceCheck.ok) {
      return res.status(deviceCheck.status).json({ message: deviceCheck.message });
    }

    const scanToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = new Date(Date.now() + SCAN_TICKET_TTL_MS);

    await VerifiedScan.create({
      scanToken,
      sessionId: session._id,
      studentId: req.user._id,
      deviceId: deviceCheck.cleanDeviceId,
      verificationMethod,
      used: false,
      expiresAt,
    });

    return res.status(200).json({
      scanToken,
      expiresAt: expiresAt.toISOString(),
      expiresInSeconds: 120,
      sessionId: String(session._id),
      verificationMethod,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to verify QR/PIN scan', error: err.message });
  }
});

// Stage 2: POST /api/attendance/mark & /api/attendance/checkin (Student only)
async function handleAttendanceCheckin(req, res) {
  const {
    sessionId,
    verificationMethod,
    scanToken,
    token,
    pin,
    coords,
    deviceId,
    faceDescriptor,
    livenessVerified,
  } = req.body;
  const io = req.app.get('io');
  const logProxy = makeLogProxy(io, sessionId, req.user);

  try {
    if (!sessionId || !verificationMethod) {
      return res.status(400).json({ message: 'sessionId and verificationMethod are required' });
    }

    if (!['face_qr', 'pin_laptop'].includes(verificationMethod)) {
      return res.status(400).json({ message: 'Invalid verificationMethod' });
    }

    const session = await Session.findById(sessionId).populate('classroomId');
    if (!session || !session.isActive) {
      return res.status(400).json({ message: 'Session is not active or does not exist' });
    }

    const existingRecord = await AttendanceRecord.findOne({
      sessionId: session._id,
      studentId: req.user._id,
      status: 'present',
    });
    if (existingRecord) {
      return res.status(409).json({ message: 'Your attendance is already marked for this session.' });
    }

    const attemptKey = `${String(session._id)}:${String(req.user._id)}`;
    let verifiedScanDoc = null;

    if (scanToken) {
      // Validate 120-second single-use scanToken
      verifiedScanDoc = await VerifiedScan.findOne({ scanToken });
      if (!verifiedScanDoc) {
        await logProxy('Expired/Replay QR (invalid scanToken)');
        return res.status(403).json({
          message: 'Invalid scan ticket. Please scan the live projector QR code again.',
        });
      }
      if (verifiedScanDoc.used) {
        await logProxy('Expired/Replay QR (scanToken already used)');
        return res.status(403).json({
          message: 'This QR scan ticket has already been used. Please scan again.',
        });
      }
      if (new Date(verifiedScanDoc.expiresAt).getTime() <= Date.now()) {
        await logProxy('Expired Scan Ticket (120s post-scan window elapsed)');
        return res.status(403).json({
          message: 'Verification window expired (120s). Please scan the live QR code again.',
        });
      }
      if (
        String(verifiedScanDoc.sessionId) !== String(session._id) ||
        String(verifiedScanDoc.studentId) !== String(req.user._id) ||
        verifiedScanDoc.deviceId !== (deviceId || '').trim()
      ) {
        await logProxy('Device Mismatch (scanToken binding mismatch)');
        return res.status(403).json({
          message: 'Scan ticket does not match this session, student, or device.',
        });
      }
    } else {
      // Direct fallback for single-step API callers
      const qrCheck = await validateRotatingQrOrPin({
        session,
        verificationMethod,
        token,
        pin,
        attemptKey,
        logProxy,
      });
      if (!qrCheck.ok) {
        return res.status(qrCheck.status).json({ message: qrCheck.message });
      }
    }

    // 3. Strict Device Lock & Same-Session Device Uniqueness
    const deviceCheck = await validateDeviceBinding({
      sessionId: session._id,
      user: req.user,
      deviceId,
      logProxy,
    });
    if (!deviceCheck.ok) {
      return res.status(deviceCheck.status).json({ message: deviceCheck.message });
    }
    const { cleanDeviceId, pendingDeviceBind } = deviceCheck;

    // 4. GPS Geofence & Telemetry Integrity
    if (!coords || typeof coords.lat !== 'number' || typeof coords.lng !== 'number') {
      await logProxy('GPS Spoof (missing GPS coordinates)');
      return res.status(400).json({ message: 'GPS coordinates { lat, lng } are required' });
    }

    if (
      req.body.developerOptionsEnabled === true
    ) {
      await logProxy('GPS Spoof (Android Developer Options enabled on device)');
      return res.status(403).json({
        message: 'Developer Options is ON. Please turn OFF Developer Options in your phone Settings to continue attendance.',
      });
    }

    if (
      req.body.isMockLocation === true ||
      coords.isMock === true ||
      coords.isMockLocation === true ||
      req.body.locationMeta?.isMock === true
    ) {
      await logProxy('GPS Spoof (Android mock location provider detected)');
      return res.status(403).json({
        message: 'Fake GPS / Mock Location app detected on device. Disable mock locations to mark attendance.',
      });
    }

    if (
      typeof coords.accuracy === 'number' &&
      (coords.accuracy < 3 || coords.accuracy > 80 || Number.isNaN(coords.accuracy))
    ) {
      await logProxy(`GPS Spoof (mocked/abnormal accuracy ${coords.accuracy}m)`);
      return res.status(403).json({
        message: `GPS accuracy (${coords.accuracy}m) failed integrity check`,
      });
    }

    const classroom = session.classroomId;

    // 4a. Impossible travel velocity (> 120 km/h from last telemetry or last attendance)
    const lastCoords = req.user.lastKnownCoords;
    if (lastCoords?.lat != null && lastCoords?.lng != null && lastCoords?.recordedAt) {
      const jumpMeters = haversineDistanceMeters(
        lastCoords.lat,
        lastCoords.lng,
        coords.lat,
        coords.lng
      );
      const hoursElapsed = (Date.now() - new Date(lastCoords.recordedAt).getTime()) / 3600000;
      if (hoursElapsed > 0 && jumpMeters > 100) {
        const speedKmh = jumpMeters / 1000 / hoursElapsed;
        if (speedKmh > 120) {
          await logProxy(
            `GPS Spoof (sudden coordinate jump ${Math.round(jumpMeters)}m at ${Math.round(speedKmh)} km/h)`
          );
          return res.status(403).json({
            message: `Fake GPS suspected: Sudden location jump (${Math.round(jumpMeters)}m in seconds)`,
          });
        }
      }
    }

    const prevRecord = await AttendanceRecord.findOne({ studentId: req.user._id })
      .sort({ markedAt: -1 })
      .populate({ path: 'sessionId', populate: { path: 'classroomId' } });

    if (prevRecord?.sessionId?.classroomId?.centerCoords) {
      const prevCenter = prevRecord.sessionId.classroomId.centerCoords;
      const travelMeters = haversineDistanceMeters(
        prevCenter.lat,
        prevCenter.lng,
        coords.lat,
        coords.lng
      );
      const hoursElapsed = (Date.now() - new Date(prevRecord.markedAt).getTime()) / 3600000;
      if (hoursElapsed > 0 && travelMeters > 500) {
        const speedKmh = travelMeters / 1000 / hoursElapsed;
        if (speedKmh > 120) {
          await logProxy(`GPS Spoof (impossible velocity ${Math.round(speedKmh)} km/h > 120 km/h)`);
          return res.status(403).json({
            message: `Impossible travel speed detected (${Math.round(speedKmh)} km/h)`,
          });
        }
      }
    }

    // Anchor latest non-jump coordinates on student profile (catches subsequent Fake GPS jumps)
    req.user.lastKnownCoords = {
      lat: coords.lat,
      lng: coords.lng,
      accuracy: typeof coords.accuracy === 'number' ? coords.accuracy : null,
      recordedAt: new Date(),
    };
    await req.user.save();

    // 4b. GeoIP country/location check (skip on localhost)
    const rawIp =
      (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
      req.socket?.remoteAddress ||
      req.ip ||
      '';
    const cleanIp = rawIp.replace(/^::ffff:/, '');
    const isLocalhost = !cleanIp || cleanIp === '127.0.0.1' || cleanIp === '::1' || cleanIp === 'localhost';

    if (!isLocalhost) {
      const geo = geoip.lookup(cleanIp);
      if (geo && Array.isArray(geo.ll) && geo.ll.length === 2) {
        const ipDistanceMeters = haversineDistanceMeters(
          geo.ll[0],
          geo.ll[1],
          classroom.centerCoords.lat,
          classroom.centerCoords.lng
        );
        if (ipDistanceMeters > 1500000) {
          await logProxy(`GPS Spoof (IP geolocation ${geo.country || 'unknown'} mismatches classroom)`);
          return res.status(403).json({
            message: `IP geolocation (${geo.country || 'unknown'}) mismatches classroom location`,
          });
        }
      }
    }

    const distanceFromCenter = haversineDistanceMeters(
      coords.lat,
      coords.lng,
      classroom.centerCoords.lat,
      classroom.centerCoords.lng
    );

    if (distanceFromCenter > classroom.allowedRadiusMeters) {
      await logProxy(
        `GPS Spoof (outside geofence: ${Math.round(distanceFromCenter)}m > ${classroom.allowedRadiusMeters}m)`
      );
      return res.status(403).json({
        message: `Outside classroom geofence (${Math.round(distanceFromCenter)}m from center; max ${classroom.allowedRadiusMeters}m)`,
      });
    }

    // 5. Blink Liveness & 128-D Multi-Pose Face Match (minDistance < 0.48)
    if (verificationMethod === 'face_qr') {
      if (livenessVerified !== true) {
        await logProxy('Liveness Failed (blink liveness not verified)');
        return res.status(403).json({ message: 'Liveness check required before submitting attendance' });
      }

      const hasMultiPose = Array.isArray(req.user.faceDescriptors) && req.user.faceDescriptors.length > 0;
      const hasLegacySingle = isValidDescriptor128(req.user.faceDescriptor);
      if (!hasMultiPose && !hasLegacySingle) {
        await logProxy('Face Mismatch (no registered biometric descriptors)');
        return res.status(403).json({
          message: 'Face does not match registered student profile',
        });
      }

      const minDistance = minEuclideanDistance(
        faceDescriptor,
        req.user.faceDescriptors,
        req.user.faceDescriptor
      );
      if (!(minDistance < FACE_MATCH_THRESHOLD)) {
        await logProxy(`Face Mismatch (min Euclidean distance ${minDistance.toFixed(2)} >= ${FACE_MATCH_THRESHOLD})`);
        return res.status(403).json({
          message: 'Face does not match registered student profile',
        });
      }
    }

    // Clear failed attempts counter, consume scanToken if present, persist deferred device bind, and save AttendanceRecord
    failedAttempts.delete(attemptKey);
    if (verifiedScanDoc) {
      const consumed = await VerifiedScan.findOneAndUpdate(
        { _id: verifiedScanDoc._id, used: false },
        { $set: { used: true } },
        { new: true }
      );
      if (!consumed) {
        return res.status(403).json({ message: 'Scan ticket already consumed. Please scan again.' });
      }
    }
    if (pendingDeviceBind && !req.user.deviceId) {
      req.user.deviceId = cleanDeviceId;
      await req.user.save();
    }

    const zoneDistanceMeters = classroom.frontCoords?.lat != null && classroom.frontCoords?.lng != null
      ? haversineDistanceMeters(
          classroom.frontCoords.lat,
          classroom.frontCoords.lng,
          coords.lat,
          coords.lng
        )
      : distanceFromCenter;
    const classroomZone =
      zoneDistanceMeters <= 6 ? 'front' : zoneDistanceMeters <= 14 ? 'center' : 'back';

    const record = await AttendanceRecord.create({
      sessionId: session._id,
      teacherId: session.teacherId,
      classroomId: session.classroomId?._id || session.classroomId,
      studentId: req.user._id,
      subjectCode: session.subjectCode,
      subjectName: session.subjectName,
      timeSlot: session.timeSlot || null,
      status: 'present',
      markedAt: new Date(),
      verificationMethod,
      distanceFromCenter: Math.round(distanceFromCenter * 10) / 10,
      classroomZone,
      zoneDistanceMeters: Math.round(zoneDistanceMeters * 10) / 10,
      deviceId: cleanDeviceId,
    });

    const populated = await AttendanceRecord.findById(record._id).populate(
      'studentId',
      'name usn email department semester'
    );

    if (io) {
      io.to(`session:${String(session._id)}`).emit('attendance:marked', populated);
    }

    return res.status(201).json({ record: populated });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Your attendance is already marked for this session.' });
    }
    return res.status(500).json({ message: 'Failed to mark attendance', error: err.message });
  }
}

router.post('/mark', protect, requireRole('student'), handleAttendanceCheckin);
router.post('/checkin', protect, requireRole('student'), handleAttendanceCheckin);

module.exports = router;
