const express = require('express');
const router = express.Router();
const requestController = require('../controllers/requestController');
const { verifyToken, requireStudent, requireFaculty } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Submit request (Student)
router.post('/submit',
  verifyToken,
  requireStudent,
  upload.single('document'),
  requestController.submitRequest
);

// Get student's requests
router.get('/my-requests',
  verifyToken,
  requireStudent,
  requestController.getStudentRequests
);

// Get pending requests (Faculty)
router.get('/pending',
  verifyToken,
  requireFaculty,
  requestController.getPendingRequests
);

// Process request (Faculty)
router.put('/process/:requestId',
  verifyToken,
  requireFaculty,
  requestController.processRequest
);

module.exports = router;