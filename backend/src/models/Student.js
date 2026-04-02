const mongoose = require('mongoose');

const studentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  registerNo: {
    type: String,
    required: true,
    unique: true
  },
  section: {
    type: String,
    required: true,
    enum: ['A', 'B', 'C']
  },
  faceDescriptor: {
    type: [Number],
    required: true
  },
  faceImage: {
    type: String,
    required: true
  },
  totalAttendance: {
    type: Number,
    default: 0
  },
  lastAttendance: {
    type: Date
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Student', studentSchema);