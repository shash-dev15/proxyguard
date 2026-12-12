const express = require('express');
const Subject = require('../models/Subject');
const { protect, requireRole } = require('../middleware/auth');

const router = express.Router();

// GET /api/subjects (Teacher's subjects sorted by subjectCode)
router.get('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const subjects = await Subject.find({ teacherId: req.user._id }).sort({ subjectCode: 1 });
    return res.json({ subjects });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to load subjects', error: err.message });
  }
});

// POST /api/subjects (Teacher only)
router.post('/', protect, requireRole('teacher'), async (req, res) => {
  try {
    const { subjectCode, subjectName } = req.body;
    const cleanCode = String(subjectCode || '').trim().toUpperCase();
    const cleanName = String(subjectName || '').trim();

    if (!cleanCode || !cleanName) {
      return res.status(400).json({ message: 'subjectCode and subjectName are required' });
    }

    const subject = await Subject.create({
      subjectCode: cleanCode,
      subjectName: cleanName,
      teacherId: req.user._id,
    });

    return res.status(201).json({ subject });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: `Subject "${String(req.body.subjectCode || '').trim().toUpperCase()}" already exists.`,
      });
    }
    return res
      .status(err.name === 'ValidationError' ? 400 : 500)
      .json({ message: err.message || 'Failed to create subject' });
  }
});

// DELETE /api/subjects/:id (Teacher only)
router.delete('/:id', protect, requireRole('teacher'), async (req, res) => {
  try {
    const deleted = await Subject.findOneAndDelete({
      _id: req.params.id,
      teacherId: req.user._id,
    });
    if (!deleted) {
      return res.status(404).json({ message: 'Subject not found' });
    }
    return res.json({ message: 'Subject deleted' });
  } catch (err) {
    return res.status(500).json({ message: 'Failed to delete subject', error: err.message });
  }
});

module.exports = router;
