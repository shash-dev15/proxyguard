const express = require('express');
const Classroom = require('../models/Classroom');
const { protect, requireRole } = require('../middleware/auth');
const { computeClassroomGeometry } = require('../utils/geo');

const router = express.Router();

// GET /api/classrooms (Scoped strictly to logged-in teacher)
router.get('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const classrooms = await Classroom.find({ teacherId: req.user._id }).sort({ roomNumber: 1 });
    return res.json({ classrooms });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load classrooms', error: err.message });
  }
});

function isFiniteCoord(val) {
  return val !== undefined && val !== null && String(val).trim() !== '' && Number.isFinite(Number(val));
}

// POST /api/classrooms (Teacher only)
router.post('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const {
      roomNumber,
      name,
      latitude,
      longitude,
      radiusMeters,
      frontCoords,
      backCoords,
      centerCoords,
      allowedRadiusMeters,
    } = req.body;

    const cleanName = String(roomNumber || name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ message: 'roomNumber is required' });
    }

    let resolvedFront;
    let resolvedBack;
    let resolvedCenter;

    if (
      frontCoords &&
      backCoords &&
      isFiniteCoord(frontCoords.lat) &&
      isFiniteCoord(frontCoords.lng) &&
      isFiniteCoord(backCoords.lat) &&
      isFiniteCoord(backCoords.lng)
    ) {
      resolvedFront = { lat: Number(frontCoords.lat), lng: Number(frontCoords.lng) };
      resolvedBack = { lat: Number(backCoords.lat), lng: Number(backCoords.lng) };
      resolvedCenter =
        centerCoords && isFiniteCoord(centerCoords.lat) && isFiniteCoord(centerCoords.lng)
          ? { lat: Number(centerCoords.lat), lng: Number(centerCoords.lng) }
          : computeClassroomGeometry(resolvedFront, resolvedBack).centerCoords;
    } else if (isFiniteCoord(latitude) && isFiniteCoord(longitude)) {
      const pt = { lat: Number(latitude), lng: Number(longitude) };
      resolvedFront = pt;
      resolvedBack = pt;
      resolvedCenter = pt;
    } else {
      return res.status(400).json({
        message:
          'roomNumber, frontCoords { lat, lng }, and backCoords { lat, lng } with valid finite numbers are required',
      });
    }

    const existing = await Classroom.findOne({ teacherId: req.user._id, roomNumber: cleanName });
    if (existing) {
      return res.status(409).json({ message: `Classroom "${cleanName}" already exists.` });
    }

    const rawRadius = allowedRadiusMeters ?? radiusMeters;
    const radius =
      rawRadius !== undefined && rawRadius !== '' && Number(rawRadius) > 0
        ? Number(rawRadius)
        : 150;

    const classroom = await Classroom.create({
      teacherId: req.user._id,
      roomNumber: cleanName,
      frontCoords: resolvedFront,
      backCoords: resolvedBack,
      centerCoords: resolvedCenter,
      allowedRadiusMeters: radius,
    });

    return res.status(201).json({ classroom });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: `Classroom "${String(req.body.roomNumber || req.body.name || '').trim()}" already exists.` });
    }
    console.error('[classrooms/create] Error:', err);
    return res
      .status(err.name === 'ValidationError' ? 400 : 500)
      .json({ message: err.message || 'Failed to create classroom' });
  }
});

// PUT /api/classrooms/:id (Teacher only)
router.put('/:id', protect, requireRole('teacher'), async (req, res) => {
  try {
    const classroom = await Classroom.findOne({ _id: req.params.id, teacherId: req.user._id });
    if (!classroom) {
      return res.status(404).json({ message: 'Classroom not found' });
    }

    const { roomNumber, frontCoords, backCoords, centerCoords, allowedRadiusMeters } = req.body;
    if (roomNumber) classroom.roomNumber = roomNumber.trim();
    if (frontCoords && typeof frontCoords.lat === 'number' && typeof frontCoords.lng === 'number') {
      classroom.frontCoords = frontCoords;
    }
    if (backCoords && typeof backCoords.lat === 'number' && typeof backCoords.lng === 'number') {
      classroom.backCoords = backCoords;
    }
    if (centerCoords && typeof centerCoords.lat === 'number' && typeof centerCoords.lng === 'number') {
      classroom.centerCoords = centerCoords;
    } else if (frontCoords || backCoords) {
      classroom.centerCoords = computeClassroomGeometry(classroom.frontCoords, classroom.backCoords).centerCoords;
    }
    if (typeof allowedRadiusMeters === 'number' && allowedRadiusMeters >= 5) {
      classroom.allowedRadiusMeters = allowedRadiusMeters;
    }

    await classroom.save();
    return res.json({ classroom });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to update classroom', error: err.message });
  }
});

// DELETE /api/classrooms/:id (Teacher only)
router.delete('/:id', protect, requireRole('teacher'), async (req, res) => {
  try {
    const deleted = await Classroom.findOneAndDelete({ _id: req.params.id, teacherId: req.user._id });
    if (!deleted) {
      return res.status(404).json({ message: 'Classroom not found' });
    }
    return res.json({ message: 'Classroom deleted' });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete classroom', error: err.message });
  }
});

module.exports = router;
