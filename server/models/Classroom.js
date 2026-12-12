const mongoose = require('mongoose');

const coordsSchema = new mongoose.Schema(
  {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
  },
  { _id: false }
);

const classroomSchema = new mongoose.Schema(
  {
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    roomNumber: { type: String, required: true, trim: true },
    frontCoords: { type: coordsSchema, required: true },
    backCoords: { type: coordsSchema, required: true },
    centerCoords: { type: coordsSchema, required: true },
    allowedRadiusMeters: { type: Number, required: true, default: 25 },
  },
  { timestamps: true }
);

classroomSchema.index({ teacherId: 1, roomNumber: 1 }, { unique: true });

module.exports = mongoose.model('Classroom', classroomSchema);
