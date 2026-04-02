const User = require('../models/User');
const Student = require('../models/Student');
const Faculty = require('../models/Faculty');
const { generateToken } = require('../middleware/auth');
const faceUtils = require('../utils/faceUtils');
const path = require('path');
const fs = require('fs');



// Ensure upload directories exist
const uploadsDir = path.join(__dirname, '../../uploads');
const facesDir = path.join(uploadsDir, 'faces');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(facesDir)) {
  fs.mkdirSync(facesDir, { recursive: true });
}

// Student Registration
exports.registerStudent = async (req, res) => {
  try {
    console.log('\n=== REGISTRATION DEBUG START ===');
    console.log('1. Request received at:', new Date().toISOString());
    console.log('2. Request body:', JSON.stringify(req.body, null, 2));
    console.log('3. Request file:', req.file ? {
      fieldname: req.file.fieldname,
      originalname: req.file.originalname,
      encoding: req.file.encoding,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: req.file.path
    } : 'No file uploaded');
    
    const { name, email, password, phone, dept, registerNo, section } = req.body;
    
    console.log('4. Extracted fields:', { 
      name: name || 'missing', 
      email: email || 'missing', 
      password: password ? 'provided' : 'missing', 
      phone: phone || 'missing', 
      dept: dept || 'missing', 
      registerNo: registerNo || 'missing', 
      section: section || 'missing' 
    });
    
    // Validate required fields
    if (!name || !email || !password || !phone || !dept || !registerNo || !section) {
      console.log('5. ❌ Validation failed: Missing required fields');
      return res.status(400).json({ error: 'All fields are required' });
    }
    console.log('5. ✅ Validation passed');

    // Check if user exists by email
    console.log('6. Checking for existing email:', email.toString().trim());
    let existingUser = await User.findOne({ email: email.toString().trim() });
    if (existingUser) {
      console.log('7. ❌ Email already exists:', email);
      return res.status(400).json({ error: 'Email already registered' });
    }
    console.log('7. ✅ Email is available');

    // Check if register number exists
    console.log('8. Checking for existing register number:', registerNo.toString().trim());
    existingUser = await Student.findOne({ registerNo: registerNo.toString().trim() });
    if (existingUser) {
      console.log('9. ❌ Register number already exists:', registerNo);
      return res.status(400).json({ error: 'Register number already exists' });
    }
    console.log('9. ✅ Register number is available');

    // Create user
    console.log('10. Creating new user...');
    const user = new User({
      name: name.toString().trim(),
      email: email.toString().trim().toLowerCase(),
      password: password.toString(),
      phone: phone.toString().trim(),
      dept: dept.toString().trim(),
      role: 'student'
    });

    console.log('11. User object before save:', {
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      dept: user.dept
    });

    await user.save();
    console.log('12. ✅ User created successfully with ID:', user._id);
    console.log('13. Hashed password stored:', user.password ? 'Yes' : 'No');

    // Process face image
    const faceImagePath = req.file?.path;
    if (!faceImagePath) {
      console.log('14. ❌ No face image provided, rolling back user creation');
      await User.findByIdAndDelete(user._id);
      console.log('15. User deleted due to missing face image');
      return res.status(400).json({ error: 'Face image is required' });
    }
    console.log('14. ✅ Face image path:', faceImagePath);

    // Check if file exists
    if (fs.existsSync(faceImagePath)) {
      console.log('15. ✅ Face image file exists on disk');
      console.log('16. File size:', fs.statSync(faceImagePath).size, 'bytes');
    } else {
      console.log('15. ❌ Face image file does not exist on disk');
    }

    // Extract face descriptor
    let faceDescriptor = [];
    try {
      console.log('17. Starting face descriptor extraction...');
      console.log('18. faceUtils.extractFaceDescriptor function exists:', !!faceUtils.extractFaceDescriptor);
      
      faceDescriptor = await faceUtils.extractFaceDescriptor(faceImagePath);
      
      console.log('19. ✅ Face descriptor extracted successfully');
      console.log('20. Face descriptor length:', faceDescriptor.length);
      console.log('21. Face descriptor sample (first 5 values):', faceDescriptor.slice(0, 5));
    } catch (faceError) {
      console.error('22. ❌ Face extraction error:', faceError);
      console.error('23. Error message:', faceError.message);
      console.error('24. Error stack:', faceError.stack);
      
      console.log('25. Rolling back user creation due to face extraction failure');
      await User.findByIdAndDelete(user._id);
      console.log('26. User deleted');
      
      if (fs.existsSync(faceImagePath)) {
        fs.unlinkSync(faceImagePath);
        console.log('27. Deleted face image file');
      }
      
      return res.status(400).json({ error: 'Failed to detect face in image. Please upload a clear face photo.' });
    }

    // Create student
    console.log('28. Creating student record...');
    const student = new Student({
      user: user._id,
      registerNo: registerNo.toString().trim(),
      section: section.toString().trim(),
      faceDescriptor,
      faceImage: faceImagePath.replace('uploads/', '')
    });

    console.log('29. Student object before save:', {
      user: student.user,
      registerNo: student.registerNo,
      section: student.section,
      faceImage: student.faceImage,
      hasFaceDescriptor: student.faceDescriptor ? 'Yes' : 'No'
    });

    await student.save();
    console.log('30. ✅ Student created successfully with registerNo:', student.registerNo);
    console.log('31. Student ID:', student._id);
    

    // Generate token
    console.log('32. Generating JWT token...');
    const token = generateToken(user._id);
    console.log('33. ✅ Token generated successfully');
    console.log('34. Token preview:', token.substring(0, 20) + '...');

    console.log('35. ✅ Registration completed successfully');
    console.log('=== REGISTRATION DEBUG END ===\n');

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        dept: user.dept,
        registerNo: student.registerNo,
        section: student.section,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('\n=== REGISTRATION ERROR ===');
    console.error('Error type:', error.name);
    console.error('Error message:', error.message);
    console.error('Error stack:', error.stack);
    
    if (error.code) {
      console.error('MongoDB Error Code:', error.code);
    }
    
    if (error.errors) {
      console.error('Validation errors:', JSON.stringify(error.errors, null, 2));
    }
    
    // Clean up uploaded file if error occurred
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
        console.log('Cleaned up uploaded file');
      } catch (unlinkError) {
        console.error('Failed to delete uploaded file:', unlinkError);
      }
    }
    
    console.log('=== REGISTRATION ERROR END ===\n');
    
    res.status(500).json({ 
      error: 'Registration failed: ' + error.message,
      details: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
};

// Faculty Registration
exports.registerFaculty = async (req, res) => {
  try {
    console.log('\n=== FACULTY REGISTRATION DEBUG ===');
    console.log('1. Faculty registration data:', { 
      name: req.body.name, 
      email: req.body.email, 
      phone: req.body.phone, 
      dept: req.body.dept, 
      facultyId: req.body.facultyId, 
      section: req.body.section 
    });

    const { name, email, password, phone, dept, facultyId, section } = req.body;

    // Validate required fields
    if (!name || !email || !password || !phone || !dept || !facultyId || !section) {
      console.log('2. ❌ Missing required fields');
      return res.status(400).json({ error: 'All fields are required' });
    }
    console.log('2. ✅ Validation passed');

    // Check if user exists by email
    console.log('3. Checking for existing email:', email.toString().trim());
    let existingUser = await User.findOne({ email: email.toString().trim() });
    if (existingUser) {
      console.log('4. ❌ Email already exists:', email);
      return res.status(400).json({ error: 'Email already registered' });
    }
    console.log('4. ✅ Email is available');

    // Check if faculty ID exists
    console.log('5. Checking for existing faculty ID:', facultyId.toString().trim());
    existingUser = await Faculty.findOne({ facultyId: facultyId.toString().trim() });
    if (existingUser) {
      console.log('6. ❌ Faculty ID already exists:', facultyId);
      return res.status(400).json({ error: 'Faculty ID already exists' });
    }
    console.log('6. ✅ Faculty ID is available');

    // Create user
    console.log('7. Creating faculty user...');
    const user = new User({
      name: name.toString().trim(),
      email: email.toString().trim().toLowerCase(),
      password: password.toString(),
      phone: phone.toString().trim(),
      dept: dept.toString().trim(),
      role: 'faculty'
    });

    await user.save();
    console.log('8. ✅ Faculty user created with ID:', user._id);
    console.log('9. Hashed password stored');

    // Create faculty
    console.log('10. Creating faculty record...');
    const faculty = new Faculty({
      user: user._id,
      facultyId: facultyId.toString().trim(),
      section: section.toString().trim()
    });

    await faculty.save();
    console.log('11. ✅ Faculty record created with ID:', faculty.facultyId);
    
    // Generate token
    console.log('12. Generating JWT token...');
    const token = generateToken(user._id);
    console.log('13. ✅ Token generated successfully');

    console.log('14. ✅ Faculty registration completed successfully');
    console.log('=== FACULTY REGISTRATION COMPLETE ===\n');

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        dept: user.dept,
        facultyId: faculty.facultyId,
        section: faculty.section,
        phone: user.phone
      }
    });
  } catch (error) {
    console.error('=== FACULTY REGISTRATION ERROR ===');
    console.error('Error:', error);
    res.status(500).json({ error: 'Registration failed: ' + error.message });
  }
};

// Login
exports.login = async (req, res) => {
  try {
    console.log('\n=== LOGIN DEBUG ===');
    console.log('1. Login attempt at:', new Date().toISOString());
    console.log('2. Request body:', { 
      email: req.body.email, 
      password: '***', 
      role: req.body.role 
    });

    const { email, password, role } = req.body;

    // Validate input
    if (!email || !password || !role) {
      console.log('3. ❌ Missing fields:', { 
        email: !!email, 
        password: !!password, 
        role: !!role 
      });
      return res.status(400).json({ error: 'Email, password and role are required' });
    }
    console.log('3. ✅ Validation passed');

    // Find user
    const searchEmail = email.toString().trim().toLowerCase();
    const searchRole = role.toString().trim();
    
    console.log('4. Searching for user with:', { email: searchEmail, role: searchRole });
    
    const user = await User.findOne({ 
      email: searchEmail, 
      role: searchRole 
    });
    
    if (!user) {
      console.log('5. ❌ User not found with email:', searchEmail);
      
      // Check if user exists with different role
      const userWithDifferentRole = await User.findOne({ email: searchEmail });
      if (userWithDifferentRole) {
        console.log('6. User found but with different role:', userWithDifferentRole.role);
      } else {
        console.log('6. No user found with this email at all');
      }
      
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    console.log('5. ✅ User found:', { 
      id: user._id, 
      email: user.email, 
      role: user.role,
      hashedPassword: user.password ? user.password.substring(0, 20) + '...' : 'missing'
    });

    // Check password
    console.log('7. Comparing passwords...');
    const isMatch = await user.comparePassword(password.toString());
    console.log('8. Password match result:', isMatch);
    
    if (!isMatch) {
      console.log('9. ❌ Password does not match');
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    console.log('9. ✅ Password matches');

    // Get role-specific data
    console.log('10. Fetching role-specific data...');
    let roleData = null;
    if (role === 'student') {
      roleData = await Student.findOne({ user: user._id });
      console.log('11. Student data:', roleData ? 'found' : 'not found');
    } else {
      roleData = await Faculty.findOne({ user: user._id });
      console.log('11. Faculty data:', roleData ? 'found' : 'not found');
    }

    // Generate token
    console.log('12. Generating JWT token...');
    const token = generateToken(user._id);
    console.log('13. ✅ Token generated successfully');
    console.log('14. Token preview:', token.substring(0, 20) + '...');

    console.log('15. ✅ Login successful for:', user.email);
    console.log('=== LOGIN COMPLETE ===\n');

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        dept: user.dept,
        phone: user.phone,
        ...(role === 'student' ? {
          registerNo: roleData?.registerNo,
          section: roleData?.section
        } : {
          facultyId: roleData?.facultyId,
          section: roleData?.section
        })
      }
    });
  } catch (error) {
    console.error('=== LOGIN ERROR ===');
    console.error('Error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ error: 'Login failed: ' + error.message });
  }
};

// Get current user
exports.getCurrentUser = async (req, res) => {
  try {
    console.log('Fetching current user for ID:', req.userId);
    
    const user = await User.findById(req.userId).select('-password');
    
    if (!user) {
      console.log('User not found with ID:', req.userId);
      return res.status(404).json({ error: 'User not found' });
    }

    let roleData = null;
    if (user.role === 'student') {
      roleData = await Student.findOne({ user: user._id });
    } else {
      roleData = await Faculty.findOne({ user: user._id });
    }

    console.log('Current user fetched successfully:', user.email);

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        dept: user.dept,
        phone: user.phone,
        ...(user.role === 'student' ? {
          registerNo: roleData?.registerNo,
          section: roleData?.section
        } : {
          facultyId: roleData?.facultyId,
          section: roleData?.section
        })
      }
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ error: 'Failed to get user data' });
  }
};