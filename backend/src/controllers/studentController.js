const Student = require('../models/Student');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Request = require('../models/Request');
const faceUtils = require('../utils/faceUtils');
const path = require('path');
const fs = require('fs');

// Get student profile
exports.getStudentProfile = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId })
      .populate('user', '-password');

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({
      student: {
        id: student._id,
        name: student.user.name,
        email: student.user.email,
        phone: student.user.phone,
        dept: student.user.dept,
        registerNo: student.registerNo,
        section: student.section,
        totalAttendance: student.totalAttendance,
        lastAttendance: student.lastAttendance,
        faceRegistered: !!student.faceDescriptor
      }
    });
  } catch (error) {
    console.error('Get student profile error:', error);
    res.status(500).json({ error: 'Failed to fetch student profile' });
  }
};

// Update student profile
exports.updateStudentProfile = async (req, res) => {
  try {
    const { phone, email } = req.body;

    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Update user information
    const user = await User.findById(req.userId);
    if (email && email !== user.email) {
      // Check if email is already taken
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ error: 'Email already in use' });
      }
      user.email = email;
    }
    
    if (phone) user.phone = phone;
    await user.save();

    res.json({
      message: 'Profile updated successfully',
      student: {
        id: student._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        dept: user.dept,
        registerNo: student.registerNo,
        section: student.section
      }
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// Re-register face
exports.reregisterFace = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Face image is required' });
    }

    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Student not found' });
    }

    // Extract face descriptor from new image
    const faceDescriptor = await faceUtils.extractFaceDescriptor(req.file.path);

    // Delete old face image if exists
    if (student.faceImage) {
      const oldImagePath = path.join(__dirname, '../../uploads', student.faceImage);
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
    }

    // Update student with new face data
    student.faceDescriptor = faceDescriptor;
    student.faceImage = req.file.path.replace('uploads/', '');
    await student.save();

    // Delete temporary file
    fs.unlinkSync(req.file.path);

    res.json({
      message: 'Face re-registered successfully',
      faceRegistered: true
    });
  } catch (error) {
    console.error('Face re-registration error:', error);
    if (req.file) fs.unlinkSync(req.file.path);
    res.status(500).json({ error: 'Failed to re-register face' });
  }
};

// Get student attendance
exports.getMyAttendance = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const { month, year } = req.query;
    
    let query = { student: student._id };
    
    if (month && year) {
      const startDate = new Date(year, month - 1, 1);
      const endDate = new Date(year, month, 0, 23, 59, 59);
      query.date = { $gte: startDate, $lte: endDate };
    }

    const attendance = await Attendance.find(query)
      .sort({ date: -1, hour: 1 });

    // Calculate statistics
    const total = attendance.length;
    const present = attendance.filter(a => a.status === 'present').length;
    const od = attendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length;
    const absent = attendance.filter(a => a.status === 'absent').length;

    // Group by date
    const byDate = {};
    attendance.forEach(a => {
      const dateStr = a.date.toISOString().split('T')[0];
      if (!byDate[dateStr]) {
        byDate[dateStr] = {
          date: dateStr,
          present: [],
          absent: [],
          od: []
        };
      }
      
      if (a.status === 'present') {
        byDate[dateStr].present.push(a.hour);
      } else if (['od', 'permission', 'leave'].includes(a.status)) {
        byDate[dateStr].od.push({ hour: a.hour, type: a.status });
      } else {
        byDate[dateStr].absent.push(a.hour);
      }
    });

    res.json({
      statistics: {
        total,
        present,
        od,
        absent,
        percentage: total > 0 ? ((present + od) / total * 100).toFixed(2) : 0
      },
      byDate: Object.values(byDate),
      raw: attendance
    });
  } catch (error) {
    console.error('Get my attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
};

// Get today's attendance status
exports.getTodayAttendance = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const attendance = await Attendance.find({
      student: student._id,
      date: { $gte: today, $lt: tomorrow }
    }).sort({ hour: 1 });

    // Create array of all hours with status
    const hours = [];
    for (let hour = 1; hour <= 6; hour++) {
      const record = attendance.find(a => a.hour === hour);
      hours.push({
        hour,
        status: record ? record.status : 'pending',
        markedAt: record?.createdAt,
        verified: record?.faceVerified
      });
    }

    res.json({
      date: today,
      hours,
      presentCount: attendance.filter(a => a.status === 'present').length,
      odCount: attendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length,
      totalMarked: attendance.length
    });
  } catch (error) {
    console.error('Get today attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch today\'s attendance' });
  }
};

// Get student requests
exports.getMyRequests = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const requests = await Request.find({ student: student._id })
      .sort({ appliedDate: -1 });

    // Group by status
    const grouped = {
      pending: requests.filter(r => r.status === 'pending'),
      approved: requests.filter(r => r.status === 'approved'),
      rejected: requests.filter(r => r.status === 'rejected')
    };

    res.json({
      total: requests.length,
      grouped,
      requests
    });
  } catch (error) {
    console.error('Get my requests error:', error);
    res.status(500).json({ error: 'Failed to fetch requests' });
  }
};

// Check if face is registered
exports.checkFaceRegistered = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    res.json({
      registered: !!student.faceDescriptor,
      faceImage: student.faceImage || null
    });
  } catch (error) {
    console.error('Check face registered error:', error);
    res.status(500).json({ error: 'Failed to check face registration' });
  }
};

// Get attendance statistics for dashboard
exports.getAttendanceStats = async (req, res) => {
  try {
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // Get this week's attendance
    const weekStart = new Date(today);
    weekStart.setDate(weekStart.getDate() - weekStart.getDay());

    const weekAttendance = await Attendance.find({
      student: student._id,
      date: { $gte: weekStart }
    });

    // Get this month's attendance
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const monthAttendance = await Attendance.find({
      student: student._id,
      date: { $gte: monthStart }
    });

    // Get overall stats
    const overallStats = await Attendance.aggregate([
      { $match: { student: student._id } },
      { $group: {
        _id: null,
        totalPresent: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
        totalOD: { $sum: { $cond: [{ $in: ['$status', ['od', 'permission', 'leave']] }, 1, 0] } },
        totalAbsent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } },
        totalDays: { $addToSet: { $dateToString: { format: '%Y-%m-%d', date: '$date' } } }
      }}
    ]);

    res.json({
      weekly: {
        total: weekAttendance.length,
        present: weekAttendance.filter(a => a.status === 'present').length,
        od: weekAttendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length
      },
      monthly: {
        total: monthAttendance.length,
        present: monthAttendance.filter(a => a.status === 'present').length,
        od: monthAttendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length
      },
      overall: overallStats[0] || {
        totalPresent: 0,
        totalOD: 0,
        totalAbsent: 0,
        totalDays: []
      }
    });
  } catch (error) {
    console.error('Get attendance stats error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance statistics' });
  }
};