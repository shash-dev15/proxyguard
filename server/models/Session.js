const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    subjectId: { type: mongoose.Schema.Types.ObjectId, ref: 'Subject' },
    subjectCode: { type: String, required: true, trim: true, uppercase: true },
    subjectName: { type: String, required: true, trim: true },
    classroomId: { type: mongoose.Schema.Types.ObjectId, ref: 'Classroom', required: true },
    timeSlotId: { type: mongoose.Schema.Types.ObjectId, ref: 'TimeSlot' },
    timeSlot: { type: String, trim: true },
    startTime: { type: Date, default: Date.now },
    endTime: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    currentToken: { type: String, default: null },
    currentPin: { type: String, default: null },
    prevToken: { type: String, default: null },
    prevPin: { type: String, default: null },
    recentTokens: {
      type: [
        {
          _id: false,
          token: String,
          pin: String,
          rotatedAt: Date,
        },
      ],
      default: [],
    },
    tokenUpdatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Session', sessionSchema);
