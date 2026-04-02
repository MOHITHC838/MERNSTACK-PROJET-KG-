const express = require('express');
const router = express.Router();
const facultyController = require('../controllers/facultyController');
const { verifyToken, requireFaculty } = require('../middleware/auth');
const { validateManualAttendance, handleValidationErrors } = require('../middleware/validation');

// All faculty routes require authentication and faculty role
router.use(verifyToken);
router.use(requireFaculty);

// Profile routes
router.get('/profile', facultyController.getFacultyProfile);

// Dashboard routes
router.get('/dashboard/stats', facultyController.getDashboardStats);

// Student management
router.get('/students', facultyController.getSectionStudents);
router.get('/students/:registerNo', facultyController.getStudentByRegisterNo);

// Attendance management
router.post('/attendance/manual', 
  validateManualAttendance,
  handleValidationErrors,
  facultyController.markManualAttendance
);

// Reports
router.get('/reports/attendance', facultyController.getAttendanceReport);

module.exports = router;