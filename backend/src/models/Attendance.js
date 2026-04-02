const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  date: {
    type: Date,
    required: true,
    default: Date.now
  },
  hour: {
    type: Number,
    required: true,
    min: 1,
    max: 6
  },
  status: {
    type: String,
    enum: ['present', 'absent', 'od', 'permission', 'leave'],
    default: 'present'
  },
  markedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  faceVerified: {
    type: Boolean,
    default: true
  },
  imageUrl: {
    type: String
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Compound index to prevent duplicate attendance
attendanceSchema.index({ student: 1, date: 1, hour: 1 }, { unique: true });

module.exports = mongoose.model('Attendance', attendanceSchema);