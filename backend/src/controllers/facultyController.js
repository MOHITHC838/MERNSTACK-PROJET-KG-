const Faculty = require('../models/Faculty');
const Student = require('../models/Student');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Request = require('../models/Request');
const mongoose = require('mongoose');

// Get faculty profile
exports.getFacultyProfile = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ user: req.userId })
      .populate('user', '-password');

    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    res.json({
      faculty: {
        id: faculty._id,
        name: faculty.user.name,
        email: faculty.user.email,
        phone: faculty.user.phone,
        dept: faculty.user.dept,
        facultyId: faculty.facultyId,
        section: faculty.section
      }
    });
  } catch (error) {
    console.error('Get faculty profile error:', error);
    res.status(500).json({ error: 'Failed to fetch faculty profile' });
  }
};

// Get all students in faculty's section
exports.getSectionStudents = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ user: req.userId });
    
    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    const students = await Student.find({ section: faculty.section })
      .populate('user', 'name email phone dept')
      .sort({ registerNo: 1 });

    const studentsData = students.map(student => ({
      id: student._id,
      name: student.user.name,
      email: student.user.email,
      phone: student.user.phone,
      dept: student.user.dept,
      registerNo: student.registerNo,
      section: student.section,
      totalAttendance: student.totalAttendance,
      lastAttendance: student.lastAttendance
    }));

    res.json({
      section: faculty.section,
      totalStudents: students.length,
      students: studentsData
    });
  } catch (error) {
    console.error('Get section students error:', error);
    res.status(500).json({ error: 'Failed to fetch students' });
  }
};

// Get student details by register number
exports.getStudentByRegisterNo = async (req, res) => {
  try {
    const { registerNo } = req.params;
    
    const student = await Student.findOne({ registerNo })
      .populate('user', 'name email phone dept');

    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Get attendance statistics
    const attendanceStats = await Attendance.aggregate([
      { $match: { student: student._id } },
      { $group: {
        _id: null,
        totalPresent: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } },
        totalOD: { $sum: { $cond: [{ $in: ['$status', ['od', 'permission', 'leave']] }, 1, 0] } },
        totalAbsent: { $sum: { $cond: [{ $eq: ['$status', 'absent'] }, 1, 0] } }
      }}
    ]);

    // Get recent attendance
    const recentAttendance = await Attendance.find({ student: student._id })
      .sort({ date: -1, hour: -1 })
      .limit(10);

    res.json({
      student: {
        id: student._id,
        name: student.user.name,
        email: student.user.email,
        phone: student.user.phone,
        dept: student.user.dept,
        registerNo: student.registerNo,
        section: student.section,
        faceRegistered: !!student.faceDescriptor,
        registeredDate: student.createdAt
      },
      attendance: {
        stats: attendanceStats[0] || { totalPresent: 0, totalOD: 0, totalAbsent: 0 },
        recent: recentAttendance
      }
    });
  } catch (error) {
    console.error('Get student details error:', error);
    res.status(500).json({ error: 'Failed to fetch student details' });
  }
};

// Get dashboard statistics
exports.getDashboardStats = async (req, res) => {
  try {
    const faculty = await Faculty.findOne({ user: req.userId });
    
    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get all students in section
    const students = await Student.find({ section: faculty.section });
    const studentIds = students.map(s => s._id);

    // Today's attendance
    const todayAttendance = await Attendance.find({
      student: { $in: studentIds },
      date: { $gte: today, $lt: tomorrow }
    });

    // Calculate present by hour
    const byHour = {};
    for (let hour = 1; hour <= 6; hour++) {
      const presentCount = todayAttendance.filter(a => 
        a.hour === hour && a.status === 'present'
      ).length;
      
      byHour[hour] = {
        present: presentCount,
        absent: students.length - presentCount
      };
    }

    // Pending requests count
    const pendingRequests = await Request.countDocuments({
      student: { $in: studentIds },
      status: 'pending'
    });

    // Low attendance students (less than 75%)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const attendanceStats = await Attendance.aggregate([
      { $match: { 
        student: { $in: studentIds },
        date: { $gte: thirtyDaysAgo }
      }},
      { $group: {
        _id: '$student',
        totalClasses: { $sum: 1 },
        presentCount: { $sum: { $cond: [{ $eq: ['$status', 'present'] }, 1, 0] } }
      }},
      { $project: {
        percentage: { $multiply: [{ $divide: ['$presentCount', '$totalClasses'] }, 100] }
      }},
      { $match: { percentage: { $lt: 75 } } }
    ]);

    res.json({
      totalStudents: students.length,
      todayPresent: todayAttendance.filter(a => a.status === 'present').length,
      todayAbsent: students.length - todayAttendance.filter(a => a.status === 'present').length,
      byHour,
      pendingRequests,
      lowAttendanceCount: attendanceStats.length,
      attendanceRate: students.length > 0 
        ? (todayAttendance.filter(a => a.status === 'present').length / (students.length * 6)) * 100 
        : 0
    });
  } catch (error) {
    console.error('Get dashboard stats error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard statistics' });
  }
};

// Mark manual attendance (for edge cases)
exports.markManualAttendance = async (req, res) => {
  try {
    const { studentId, hour, date, status, reason } = req.body;

    const faculty = await Faculty.findOne({ user: req.userId });
    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Check if student belongs to faculty's section
    if (student.section !== faculty.section) {
      return res.status(403).json({ error: 'Student not in your section' });
    }

    // Check if attendance already exists
    const attendanceDate = date ? new Date(date) : new Date();
    attendanceDate.setHours(0, 0, 0, 0);

    const existingAttendance = await Attendance.findOne({
      student: studentId,
      date: attendanceDate,
      hour
    });

    if (existingAttendance) {
      // Update existing attendance
      existingAttendance.status = status;
      existingAttendance.markedBy = req.userId;
      existingAttendance.faceVerified = false;
      existingAttendance.remarks = reason;
      await existingAttendance.save();

      return res.json({
        message: 'Attendance updated successfully',
        attendance: existingAttendance
      });
    }

    // Create new attendance
    const attendance = new Attendance({
      student: studentId,
      hour,
      date: attendanceDate,
      status,
      markedBy: req.userId,
      faceVerified: false,
      remarks: reason
    });

    await attendance.save();

    res.status(201).json({
      message: 'Attendance marked successfully',
      attendance
    });
  } catch (error) {
    console.error('Mark manual attendance error:', error);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
};

// Get attendance report
exports.getAttendanceReport = async (req, res) => {
  try {
    const { startDate, endDate, section } = req.query;
    
    const faculty = await Faculty.findOne({ user: req.userId });
    if (!faculty) {
      return res.status(404).json({ error: 'Faculty not found' });
    }

    const targetSection = section || faculty.section;

    const students = await Student.find({ section: targetSection })
      .populate('user', 'name email');

    const start = startDate ? new Date(startDate) : new Date();
    start.setHours(0, 0, 0, 0);
    
    const end = endDate ? new Date(endDate) : new Date();
    end.setHours(23, 59, 59, 999);

    // Get attendance for date range
    const attendance = await Attendance.find({
      student: { $in: students.map(s => s._id) },
      date: { $gte: start, $lte: end }
    }).sort({ date: 1, hour: 1 });

    // Calculate date range in days
    const daysDiff = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;
    const totalPossibleAttendances = daysDiff * 6;

    // Generate report
    const report = students.map(student => {
      const studentAttendance = attendance.filter(a => 
        a.student.toString() === student._id.toString()
      );

      const present = studentAttendance.filter(a => a.status === 'present').length;
      const od = studentAttendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length;
      const absent = studentAttendance.filter(a => a.status === 'absent').length;

      return {
        student: {
          id: student._id,
          name: student.user.name,
          registerNo: student.registerNo,
          section: student.section
        },
        statistics: {
          present,
          od,
          absent,
          total: studentAttendance.length,
          percentage: totalPossibleAttendances > 0 
            ? ((present + od) / totalPossibleAttendances * 100).toFixed(2)
            : 0
        },
        daily: studentAttendance.map(a => ({
          date: a.date,
          hour: a.hour,
          status: a.status
        }))
      };
    });

    res.json({
      period: {
        start,
        end,
        days: daysDiff
      },
      section: targetSection,
      totalStudents: students.length,
      report
    });
  } catch (error) {
    console.error('Get attendance report error:', error);
    res.status(500).json({ error: 'Failed to generate attendance report' });
  }
};