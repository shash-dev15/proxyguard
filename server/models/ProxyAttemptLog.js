const mongoose = require('mongoose');

const proxyAttemptLogSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', index: true },
    subjectCode: { type: String, trim: true, uppercase: true },
    subjectName: { type: String, trim: true },
    timeSlot: { type: String, trim: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    usn: { type: String, trim: true, uppercase: true },
    studentName: { type: String, trim: true },
    reason: { type: String, required: true },
    attemptedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ProxyAttemptLog', proxyAttemptLogSchema);
