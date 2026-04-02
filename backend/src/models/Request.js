const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  type: {
    type: String,
    enum: ['od', 'permission', 'leave', 'sick'],
    required: true
  },
  date: {
    type: Date,
    required: true
  },
  hour: {
    type: Number,
    required: true,
    min: 1,
    max: 6
  },
  reason: {
    type: String,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  supportingDoc: {
    type: String
  },
  facultyRemark: {
    type: String
  },
  appliedDate: {
    type: Date,
    default: Date.now
  },
  processedDate: {
    type: Date
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Faculty'
  }
});

module.exports = mongoose.model('Request', requestSchema);