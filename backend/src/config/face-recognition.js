const faceapi = require('face-api.js');
const canvas = require('canvas');
const path = require('path');

// Load face-api.js models
const loadModels = async () => {
  const modelPath = path.join(__dirname, '../models');
  
  await faceapi.nets.ssdMobilenetv1.loadFromDisk(modelPath);
  await faceapi.nets.faceLandmark68Net.loadFromDisk(modelPath);
  await faceapi.nets.faceRecognitionNet.loadFromDisk(modelPath);
  
  console.log('Face recognition models loaded');
};

// Initialize canvas for node
const { Canvas, Image, ImageData } = canvas;
faceapi.env.monkeyPatch({ Canvas, Image, ImageData });

module.exports = { loadModels, faceapi, canvas };