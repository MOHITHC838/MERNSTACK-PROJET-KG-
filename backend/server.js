const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const fs = require('fs');

dotenv.config();

const app = express();

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
const facesDir = path.join(uploadsDir, 'faces');
const documentsDir = path.join(uploadsDir, 'documents');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
  console.log('Created uploads directory');
}
if (!fs.existsSync(facesDir)) {
  fs.mkdirSync(facesDir);
  console.log('Created faces directory');
}
if (!fs.existsSync(documentsDir)) {
  fs.mkdirSync(documentsDir);
  console.log('Created documents directory');
}

// Middleware
app.use(cors({
  origin: 'http://localhost:5173', // Your Vite frontend port
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Database connection
mongoose.connect('mongodb://localhost:27017/smart-attendance')
.then(() => console.log('MongoDB Connected Successfully'))
.catch(err => console.log('MongoDB Connection Error:', err));

// Test route
app.get('/api/test', (req, res) => {
  res.json({ message: 'Backend is working!' });
});

// Routes
app.use('/api/auth', require('./src/routes/authRoutes'));
app.use('/api/students', require('./src/routes/studentRoutes'));
app.use('/api/faculty', require('./src/routes/facultyRoutes'));
app.use('/api/attendance', require('./src/routes/attendanceRoutes'));
app.use('/api/requests', require('./src/routes/requestRoutes'));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});