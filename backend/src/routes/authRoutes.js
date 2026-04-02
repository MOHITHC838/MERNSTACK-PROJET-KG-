const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');
const upload = require('../middleware/upload');

// Student registration
router.post('/register/student',
  upload.single('faceImage'),
  [
    body('name').notEmpty(),
    body('email').isEmail(),
    body('password').isLength({ min: 6 }),
    body('registerNo').notEmpty(),
    body('section').isIn(['A', 'B', 'C'])
  ],
  authController.registerStudent
);

// Faculty registration
router.post('/register/faculty',
  [
    body('name').notEmpty(),
    body('email').isEmail(),
    body('password').isLength({ min: 6 }),
    body('facultyId').notEmpty(),
    body('section').isIn(['A', 'B', 'C'])
  ],
  authController.registerFaculty
);

// Login
router.post('/login',
  [
    body('email').isEmail(),
    body('password').notEmpty(),
    body('role').isIn(['student', 'faculty'])
  ],
  authController.login
);

// Get current user
router.get('/me', verifyToken, authController.getCurrentUser);

module.exports = router;