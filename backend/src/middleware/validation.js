const { body, validationResult } = require('express-validator');

// Validation rules for registration
const validateStudentRegistration = [
  body('name')
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters')
    .matches(/^[a-zA-Z\s]+$/).withMessage('Name can only contain letters and spaces'),
  
  body('email')
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
    .matches(/^(?=.*[A-Za-z])(?=.*\d)/).withMessage('Password must contain at least one letter and one number'),
  
  body('phone')
    .notEmpty().withMessage('Phone number is required')
    .isMobilePhone().withMessage('Please provide a valid phone number'),
  
  body('dept')
    .notEmpty().withMessage('Department is required')
    .isIn(['Computer Science', 'Information Technology', 'Electronics', 'Mechanical', 'Civil', 'Electrical'])
    .withMessage('Invalid department'),
  
  body('registerNo')
    .notEmpty().withMessage('Register number is required')
    .matches(/^\d{7}$/).withMessage('Register number must be 7 digits'),
  
  body('section')
    .notEmpty().withMessage('Section is required')
    .isIn(['A', 'B', 'C']).withMessage('Section must be A, B, or C')
];

const validateFacultyRegistration = [
  body('name')
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  
  body('email')
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  
  body('phone')
    .notEmpty().withMessage('Phone number is required')
    .isMobilePhone().withMessage('Please provide a valid phone number'),
  
  body('dept')
    .notEmpty().withMessage('Department is required')
    .isIn(['Computer Science', 'Information Technology', 'Electronics', 'Mechanical', 'Civil', 'Electrical'])
    .withMessage('Invalid department'),
  
  body('facultyId')
    .notEmpty().withMessage('Faculty ID is required')
    .matches(/^FAC\d{3}$/).withMessage('Faculty ID must be in format FAC001'),
  
  body('section')
    .notEmpty().withMessage('Section is required')
    .isIn(['A', 'B', 'C']).withMessage('Section must be A, B, or C')
];

const validateLogin = [
  body('email')
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  
  body('password')
    .notEmpty().withMessage('Password is required'),
  
  body('role')
    .notEmpty().withMessage('Role is required')
    .isIn(['student', 'faculty']).withMessage('Role must be student or faculty')
];

const validateAttendance = [
  body('hour')
    .notEmpty().withMessage('Hour is required')
    .isInt({ min: 1, max: 6 }).withMessage('Hour must be between 1 and 6'),
  
  body('date')
    .optional()
    .isISO8601().withMessage('Invalid date format')
    .toDate()
];

const validateRequest = [
  body('type')
    .notEmpty().withMessage('Request type is required')
    .isIn(['od', 'permission', 'leave', 'sick']).withMessage('Invalid request type'),
  
  body('date')
    .notEmpty().withMessage('Date is required')
    .isISO8601().withMessage('Invalid date format')
    .toDate(),
  
  body('hour')
    .notEmpty().withMessage('Hour is required')
    .isInt({ min: 1, max: 6 }).withMessage('Hour must be between 1 and 6'),
  
  body('reason')
    .notEmpty().withMessage('Reason is required')
    .isLength({ min: 10, max: 500 }).withMessage('Reason must be between 10 and 500 characters')
];

const validateManualAttendance = [
  body('studentId')
    .notEmpty().withMessage('Student ID is required')
    .isMongoId().withMessage('Invalid student ID'),
  
  body('hour')
    .notEmpty().withMessage('Hour is required')
    .isInt({ min: 1, max: 6 }).withMessage('Hour must be between 1 and 6'),
  
  body('status')
    .notEmpty().withMessage('Status is required')
    .isIn(['present', 'absent', 'od', 'permission', 'leave']).withMessage('Invalid status'),
  
  body('reason')
    .optional()
    .isLength({ max: 200 }).withMessage('Reason cannot exceed 200 characters')
];

const validateProfileUpdate = [
  body('phone')
    .optional()
    .isMobilePhone().withMessage('Please provide a valid phone number'),
  
  body('email')
    .optional()
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail()
];

// Validation result handler
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array().map(err => ({
        field: err.param,
        message: err.msg
      }))
    });
  }
  next();
};

module.exports = {
  validateStudentRegistration,
  validateFacultyRegistration,
  validateLogin,
  validateAttendance,
  validateRequest,
  validateManualAttendance,
  validateProfileUpdate,
  handleValidationErrors
};