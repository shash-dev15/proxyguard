const mongoose = require('mongoose');

const timeSlotSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    startTime: { type: String, trim: true },
    endTime: { type: String, trim: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  },
  { timestamps: true }
);

timeSlotSchema.index({ teacherId: 1, label: 1 }, { unique: true });

module.exports = mongoose.model('TimeSlot', timeSlotSchema);
