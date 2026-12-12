const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['teacher', 'student'], required: true },
    usn: { type: String, unique: true, sparse: true, uppercase: true, trim: true },
    department: { type: String, trim: true },
    semester: { type: Number, min: 1, max: 8 },
    faceDescriptor: { type: [Number], default: [] },
    faceDescriptors: { type: [[Number]], default: [] },
    biometricEnrolled: { type: Boolean, default: false },
    deviceId: { type: String, unique: true, sparse: true, trim: true },
    lastKnownCoords: {
      lat: { type: Number },
      lng: { type: Number },
      accuracy: { type: Number },
      recordedAt: { type: Date },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
