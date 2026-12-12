const express = require('express');
const TimeSlot = require('../models/TimeSlot');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

function formatTime12h(hhmm) {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return hhmm || '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${mStr} ${suffix}`;
}

// GET /api/timeslots (Scoped strictly to logged-in teacher)
router.get('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const timeSlots = await TimeSlot.find({ teacherId: req.user._id }).sort({
      startTime: 1,
      label: 1,
    });
    return res.json({ timeSlots });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load class timings', error: err.message });
  }
});

// POST /api/timeslots (Teacher only)
router.post('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const { label, startTime, endTime } = req.body;
    const cleanStart = String(startTime || '').trim();
    const cleanEnd = String(endTime || '').trim();
    const cleanLabel =
      String(label || '').trim() ||
      (cleanStart && cleanEnd ? `${formatTime12h(cleanStart)} - ${formatTime12h(cleanEnd)}` : '');

    if (!cleanLabel) {
      return res.status(400).json({ message: 'Timing label or start/end times are required' });
    }

    const timeSlot = await TimeSlot.create({
      label: cleanLabel,
      startTime: cleanStart || undefined,
      endTime: cleanEnd || undefined,
      teacherId: req.user._id,
    });

    return res.status(201).json({ timeSlot });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'This class timing already exists.' });
    }
    return res
      .status(err.name === 'ValidationError' ? 400 : 500)
      .json({ message: err.message || 'Failed to create class timing' });
  }
});

// DELETE /api/timeslots/:id (Teacher only)
router.delete('/:id', protect, requireRole('teacher'), async (req, res) => {
  try {
    const deleted = await TimeSlot.findOneAndDelete({
      _id: req.params.id,
      teacherId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Class timing not found' });
    }
    return res.json({ message: 'Class timing deleted' });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete class timing', error: err.message });
  }
});

module.exports = router;
