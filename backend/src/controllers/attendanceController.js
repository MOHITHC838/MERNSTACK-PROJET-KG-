const Attendance = require('../models/Attendance');
const Student = require('../models/Student');
const faceUtils = require('../utils/faceUtils');
const path = require('path');
const fs = require('fs');

// Mark attendance with face recognition
exports.markAttendance = async (req, res) => {
  try {
    const { hour, date } = req.body;
    const studentId = req.student?._id || (await Student.findOne({ user: req.userId }))?._id;

    if (!studentId) {
      return res.status(404).json({ error: 'Student not found' });
    }

    // Check if attendance already marked
    const existingAttendance = await Attendance.findOne({
      student: studentId,
      date: new Date(date || Date.now()),
      hour
    });

    if (existingAttendance) {
      return res.status(400).json({ error: 'Attendance already marked for this hour' });
    }

    // Process captured face image
    const capturedImage = req.file?.path;
    if (!capturedImage) {
      return res.status(400).json({ error: 'Face image required' });
    }

    // Get student's stored face descriptor
    const student = await Student.findById(studentId);
    if (!student) {
      faceUtils.deleteFile(capturedImage);
      return res.status(404).json({ error: 'Student not found' });
    }

    // Extract face descriptor from captured image
    const capturedDescriptor = await faceUtils.extractFaceDescriptor(capturedImage);

    // Compare faces
    const comparison = faceUtils.compareFaces(
      student.faceDescriptor,
      capturedDescriptor
    );

    // Delete temporary image
    faceUtils.deleteFile(capturedImage);

    if (!comparison.match) {
      return res.status(401).json({ 
        error: 'Face verification failed',
        confidence: comparison.confidence,
        distance: comparison.distance
      });
    }

    // Mark attendance
    const attendance = new Attendance({
      student: studentId,
      hour,
      date: date || Date.now(),
      status: 'present',
      faceVerified: true,
      markedBy: req.userId
    });

    await attendance.save();

    // Update student stats
    student.totalAttendance += 1;
    student.lastAttendance = new Date();
    await student.save();

    res.json({
      message: 'Attendance marked successfully',
      attendance,
      faceMatch: {
        confidence: comparison.confidence,
        distance: comparison.distance
      }
    });
  } catch (error) {
    console.error('Attendance marking error:', error);
    res.status(500).json({ error: 'Failed to mark attendance' });
  }
};

// Get student's attendance (for current user/student)
exports.getStudentAttendance = async (req, res) => {
  try {
    // Get student ID from the authenticated user
    const student = await Student.findOne({ user: req.userId });
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    const { startDate, endDate } = req.query;

    let query = { student: student._id };
    
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const attendance = await Attendance.find(query)
      .sort({ date: -1, hour: 1 })
      .populate('student', 'registerNo name section');

    // Calculate statistics
    const total = attendance.length;
    const present = attendance.filter(a => a.status === 'present').length;
    const absent = attendance.filter(a => a.status === 'absent').length;
    const od = attendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length;

    res.json({
      attendance,
      stats: {
        total,
        present,
        absent,
        od,
        percentage: total > 0 ? (present / total) * 100 : 0
      }
    });
  } catch (error) {
    console.error('Get attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance' });
  }
};

// Get student's attendance by ID (for faculty)
exports.getStudentAttendanceById = async (req, res) => {
  try {
    const { studentId } = req.params;
    const { startDate, endDate } = req.query;

    // Verify the student exists
    const student = await Student.findById(studentId).populate('user', 'name email');
    if (!student) {
      return res.status(404).json({ error: 'Student not found' });
    }

    let query = { student: studentId };
    
    if (startDate && endDate) {
      query.date = {
        $gte: new Date(startDate),
        $lte: new Date(endDate)
      };
    }

    const attendance = await Attendance.find(query)
      .sort({ date: -1, hour: 1 });

    // Calculate statistics
    const total = attendance.length;
    const present = attendance.filter(a => a.status === 'present').length;
    const absent = attendance.filter(a => a.status === 'absent').length;
    const od = attendance.filter(a => ['od', 'permission', 'leave'].includes(a.status)).length;

    res.json({
      student: {
        id: student._id,
        name: student.user.name,
        registerNo: student.registerNo,
        section: student.section
      },
      attendance,
      stats: {
        total,
        present,
        absent,
        od,
        percentage: total > 0 ? (present / total) * 100 : 0
      }
    });
  } catch (error) {
    console.error('Get student attendance by ID error:', error);
    res.status(500).json({ error: 'Failed to fetch student attendance' });
  }
};

// Get class attendance (Faculty only)
exports.getClassAttendance = async (req, res) => {
  try {
    const { date, hour, section } = req.query;
    
    const queryDate = date ? new Date(date) : new Date();
    queryDate.setHours(0, 0, 0, 0);

    // Get all students in section
    const students = await Student.find({ section }).populate('user', 'name email');
    
    // Get attendance for the day
    const attendance = await Attendance.find({
      date: {
        $gte: queryDate,
        $lt: new Date(queryDate.getTime() + 24 * 60 * 60 * 1000)
      },
      ...(hour && { hour: parseInt(hour) })
    });

    // Map attendance to students
    const classAttendance = students.map(student => {
      const studentAttendance = attendance.filter(a => 
        a.student.toString() === student._id.toString()
      );

      const presentHours = studentAttendance
        .filter(a => a.status === 'present')
        .map(a => a.hour);
      
      const absentHours = [1, 2, 3, 4, 5, 6].filter(h => 
        !presentHours.includes(h)
      );

      return {
        student: {
          id: student._id,
          name: student.user.name,
          registerNo: student.registerNo,
          dept: student.user.dept,
          section: student.section
        },
        attendance: studentAttendance,
        presentCount: presentHours.length,
        absentCount: absentHours.length,
        presentHours,
        absentHours
      };
    });

    // Calculate statistics
    const stats = {
      totalStudents: students.length,
      present: classAttendance.reduce((acc, curr) => acc + curr.presentCount, 0),
      absent: classAttendance.reduce((acc, curr) => acc + curr.absentCount, 0),
      byHour: {}
    };

    // Calculate per hour stats
    [1, 2, 3, 4, 5, 6].forEach(h => {
      const hourPresent = classAttendance.filter(s => 
        s.presentHours.includes(h)
      ).length;
      
      stats.byHour[h] = {
        present: hourPresent,
        absent: students.length - hourPresent
      };
    });

    res.json({
      date: queryDate,
      hour: hour || 'all',
      section,
      stats,
      students: classAttendance
    });
  } catch (error) {
    console.error('Get class attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch class attendance' });
  }
};