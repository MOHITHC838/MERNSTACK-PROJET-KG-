const faceapi = require('face-api.js');
const canvas = require('canvas');
const fs = require('fs');
const path = require('path');

// Initialize canvas for node
const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

let modelsLoaded = false;

// Load models with better error handling
const loadModels = async () => {
  try {
    const modelPath = path.join(__dirname, '../models');
    
    console.log('📁 Looking for models in:', modelPath);
    
    // Check if models directory exists
    if (!fs.existsSync(modelPath)) {
      console.error('❌ Models directory not found at:', modelPath);
      return false;
    }

    // Load models
    await faceapi.nets.tinyFaceDetector.loadFromDisk(modelPath);
    console.log('✅ TinyFaceDetector loaded');
    
    await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath);
    console.log('✅ FaceLandmark68Net loaded');
    
    await faceapi.nets.faceRecognitionNet.loadFromDisk(modelPath);
    console.log('✅ FaceRecognitionNet loaded');
    
    console.log('✅ All face recognition models loaded successfully');
    return true;
  } catch (error) {
    console.error('❌ Failed to load face recognition models:', error);
    return false;
  }
};

// Load models on startup
(async () => {
  modelsLoaded = await loadModels();
  if (!modelsLoaded) {
    console.warn('⚠️ Face recognition models not loaded. Face detection will not work.');
  }
})();

// Extract face descriptor from image
const extractFaceDescriptor = async (imagePath) => {
  try {
    console.log('🔍 extractFaceDescriptor called with:', imagePath);
    
    // Check if file exists
    if (!fs.existsSync(imagePath)) {
      throw new Error(`Image file not found at path: ${imagePath}`);
    }

    // Load image
    console.log('📸 Loading image from:', imagePath);
    const img = await canvas.loadImage(imagePath);
    console.log('✅ Image loaded. Dimensions:', img.width, 'x', img.height);

    // Detect face
    console.log('🔍 Detecting face...');
    const detection = await faceapi
      .detectSingleFace(img, new faceapi.TinyFaceDetectorOptions())
      .withFaceLandmarks()
      .withFaceDescriptor();

    if (!detection) {
      throw new Error('No face detected in image');
    }

    console.log('✅ Face detected successfully');
    console.log('📊 Face descriptor length:', detection.descriptor.length);
    
    return Array.from(detection.descriptor);
  } catch (error) {
    console.error('❌ Face extraction error:', error);
    throw error;
  }
};

// Compare face descriptors
const compareFaces = (descriptor1, descriptor2, threshold = 0.6) => {
  try {
    if (!descriptor1 || !descriptor2) {
      throw new Error('Invalid face descriptors for comparison');
    }

    const distance = faceapi.euclideanDistance(descriptor1, descriptor2);
    
    return {
      match: distance < threshold,
      distance,
      confidence: 1 - distance
    };
  } catch (error) {
    console.error('❌ Face comparison error:', error);
    throw error;
  }
};

// Delete temporary file
const deleteFile = (filePath) => {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      console.log('✅ Deleted file:', filePath);
    }
  } catch (error) {
    console.error('❌ Error deleting file:', error);
  }
};

module.exports = {
  extractFaceDescriptor,
  compareFaces,
  deleteFile
};