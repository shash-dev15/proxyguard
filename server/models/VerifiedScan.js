const mongoose = require('mongoose');

const verifiedScanSchema = new mongoose.Schema(
  {
    scanToken: { type: String, required: true, unique: true, index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    deviceId: { type: String, required: true, trim: true },
    verificationMethod: {
      type: String,
      enum: ['face_qr', 'pin_laptop'],
      required: true,
    },
    used: { type: Boolean, default: false },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 300 } },
  },
  { timestamps: true }
);

module.exports = mongoose.model('VerifiedScan', verifiedScanSchema);
