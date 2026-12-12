const express = require('express');
const User = require('../models/User');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// PATCH /api/students/:id/reset-device (Teacher only)
router.patch('/:id/reset-device', protect, requireRole('teacher'), async (req, res) => {
  try {
    const student = await User.findOneAndUpdate(
      { _id: req.params.id, role: 'student' },
      { $unset: { deviceId: '' } },
      { new: true }
    ).select('-passwordHash');

    if (!student) {
      return res.status(404).json({ message: 'Student not found' });
    }

    return res.json({
      message: 'Student device binding reset successfully',
      student: {
        _id: student._id,
        name: student.name,
        usn: student.usn,
        deviceId: null,
        deviceBound: false,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to reset student device', error: err.message });
  }
});

module.exports = router;
