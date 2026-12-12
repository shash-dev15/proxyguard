const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect, requireRole } = require('../middleware/auth');
const {
  euclideanDistance,
  isValidDescriptor128,
  averageDescriptors,
  DUPLICATE_FACE_THRESHOLD,
} = require('../utils/face');

const router = express.Router();

const ATRIA_EMAIL_REGEX = /^[a-z0-9._%+-]+@atria\.edu(\.in)?$/i;

function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
}

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    usn: user.usn,
    department: user.department,
    semester: user.semester,
    hasFaceSetup:
      Boolean(user.biometricEnrolled) ||
      (Array.isArray(user.faceDescriptors) && user.faceDescriptors.length === 5) ||
      (Array.isArray(user.faceDescriptor) && user.faceDescriptor.length === 128),
    biometricEnrolled: Boolean(user.biometricEnrolled),
    deviceId: user.deviceId || null,
    registeredDeviceId: user.deviceId || null,
  };
}

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      role,
      usn,
      department,
      semester,
      faceDescriptor,
      faceDescriptors,
      livenessVerified,
      deviceId,
      registeredDeviceId,
    } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Name, email, password, and role are required' });
    }

    if (!['teacher', 'student'].includes(role)) {
      return res.status(400).json({ message: 'Role must be teacher or student' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    if (!ATRIA_EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({
        message: 'Only official @atria.edu college email IDs are allowed.',
      });
    }

    const incomingDeviceId = (deviceId || registeredDeviceId || '').trim();
    let normalizedUsn;
    let validDescriptor = [];
    let validDescriptors = [];
    let biometricEnrolled = false;

    if (role === 'student') {
      if (!usn || !String(usn).trim()) {
        return res.status(400).json({ message: 'USN is required for student registration.' });
      }
      normalizedUsn = String(usn).trim().toUpperCase();

      if (!incomingDeviceId) {
        return res.status(400).json({ message: 'Device ID is required for student registration.' });
      }

      if (livenessVerified !== true) {
        return res.status(400).json({
          message: 'Live camera blink liveness verification is required for student registration.',
        });
      }

      if (
        !Array.isArray(faceDescriptors) ||
        faceDescriptors.length !== 5 ||
        faceDescriptors.some((vec) => !isValidDescriptor128(vec))
      ) {
        return res.status(400).json({
          message: 'Exactly 5 valid 128-D live face descriptors are required for student registration.',
        });
      }

      // Cross-student duplicate biometric check (< 0.42 Euclidean distance)
      const existingStudents = await User.find({ role: 'student' }).select(
        '_id usn faceDescriptors faceDescriptor'
      );
      for (const existing of existingStudents) {
        const storedVecs =
          Array.isArray(existing.faceDescriptors) && existing.faceDescriptors.length > 0
            ? existing.faceDescriptors
            : isValidDescriptor128(existing.faceDescriptor)
            ? [existing.faceDescriptor]
            : [];
        for (const incomingVec of faceDescriptors) {
          for (const storedVec of storedVecs) {
            if (euclideanDistance(incomingVec, storedVec) < DUPLICATE_FACE_THRESHOLD) {
              return res.status(409).json({
                message:
                  'Duplicate biometric identity detected: this face is already registered to another student account.',
              });
            }
          }
        }
      }

      validDescriptors = faceDescriptors;
      validDescriptor = averageDescriptors(faceDescriptors);
      biometricEnrolled = true;
    } else if (Array.isArray(faceDescriptor) && faceDescriptor.length > 0) {
      if (!isValidDescriptor128(faceDescriptor)) {
        return res.status(400).json({ message: 'faceDescriptor must be an array of 128 numbers' });
      }
      validDescriptor = faceDescriptor;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const userDoc = {
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
      department: department ? department.trim() : undefined,
      faceDescriptor: validDescriptor,
      faceDescriptors: validDescriptors,
      biometricEnrolled,
    };

    if (role === 'student') {
      userDoc.usn = normalizedUsn;
      userDoc.semester = semester ? Number(semester) : undefined;
      userDoc.deviceId = incomingDeviceId;
    }

    const user = await User.create(userDoc);
    const token = signToken(user);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  } catch (err) {
    console.error('[auth/register] Error:', err);
    if (err.code === 11000) {
      const dupField = Object.keys(err.keyPattern || err.keyValue || {})[0] || '';
      if (dupField === 'email' || err.message?.includes('email')) {
        return res.status(409).json({
          message: 'This college email ID is already registered and locked.',
        });
      }
      if (dupField === 'usn' || err.message?.includes('usn')) {
        return res.status(409).json({
          message: 'This USN is already registered and permanently locked to an account.',
        });
      }
      if (dupField === 'deviceId' || err.message?.includes('deviceId')) {
        return res.status(409).json({
          message: 'This device is already bound to another student account.',
        });
      }
      return res.status(409).json({ message: 'Duplicate registration detected.' });
    }
    return res.status(500).json({ message: err.message || 'Registration failed', error: err.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = signToken(user);
    return res.json({ token, user: sanitizeUser(user) });
  } catch (err) {
    return res.status(500).json({ message: 'Login failed', error: err.message });
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res) => {
  return res.json({ user: sanitizeUser(req.user) });
});

// PUT /api/auth/face-setup
router.put('/face-setup', protect, async (req, res) => {
  try {
    const { faceDescriptor, deviceId, registeredDeviceId } = req.body;

    if (
      !Array.isArray(faceDescriptor) ||
      faceDescriptor.length !== 128 ||
      faceDescriptor.some((n) => typeof n !== 'number' || Number.isNaN(n))
    ) {
      return res.status(400).json({ message: 'faceDescriptor must be an array of 128 numbers' });
    }

    req.user.faceDescriptor = faceDescriptor;
    const incomingDevice = (deviceId || registeredDeviceId || '').trim();
    if (incomingDevice && !req.user.deviceId) {
      req.user.deviceId = incomingDevice;
    }

    await req.user.save();
    return res.json({
      message: 'Face descriptor saved successfully',
      user: sanitizeUser(req.user),
    });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'This device is already bound to another student account.',
      });
    }
    return res.status(500).json({ message: 'Failed to save face descriptor', error: err.message });
  }
});

// PUT /api/auth/reset-device/:studentId (Teacher only alias)
router.put('/reset-device/:studentId', protect, requireRole('teacher'), async (req, res) => {
  try {
    const student = await User.findOneAndUpdate(
      { _id: req.params.studentId, role: 'student' },
      { $unset: { deviceId: '' } },
      { new: true }
    );
    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }
    return res.json({ message: 'Student device binding reset', user: sanitizeUser(student) });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to reset device binding', error: err.message });
  }
});

module.exports = router;
