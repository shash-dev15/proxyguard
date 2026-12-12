const mongoose = require('mongoose');

const attendanceRecordSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', index: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subjectCode: { type: String, trim: true, uppercase: true },
    subjectName: { type: String, trim: true },
    timeSlot: { type: String, trim: true },
    status: { type: String, enum: ['present', 'absent'], required: true },
    markedAt: { type: Date, default: Date.now },
    verificationMethod: {
      type: String,
      enum: ['face_qr', 'pin_laptop'],
      required: true,
    },
    distanceFromCenter: { type: Number, default: 0 },
    classroomZone: { type: String, enum: ['front', 'center', 'back'], default: 'center' },
    zoneDistanceMeters: { type: Number, default: 0 },
    deviceId: { type: String, trim: true },
  },
  { timestamps: true }
);

attendanceRecordSchema.index({ sessionId: 1, studentId: 1 }, { unique: true });

module.exports = mongoose.model('AttendanceRecord', attendanceRecordSchema);
