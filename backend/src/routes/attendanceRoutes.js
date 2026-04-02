const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { verifyToken, requireStudent, requireFaculty } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Mark attendance (Student)
router.post('/mark',
  verifyToken,
  requireStudent,
  upload.single('faceImage'),
  attendanceController.markAttendance
);

// Get student's attendance (with optional studentId as query param instead)
router.get('/student',
  verifyToken,
  attendanceController.getStudentAttendance
);

// Get student's attendance by ID (for faculty viewing specific student)
router.get('/student/:studentId',
  verifyToken,
  requireFaculty,
  attendanceController.getStudentAttendanceById
);

// Get class attendance (Faculty)
router.get('/class',
  verifyToken,
  requireFaculty,
  attendanceController.getClassAttendance
);

module.exports = router;