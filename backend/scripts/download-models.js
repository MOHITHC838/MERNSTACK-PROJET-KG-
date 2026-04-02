const https = require('https');
const fs = require('fs');
const path = require('path');

// Complete list of all required model files
const models = [
  // Tiny Face Detector
  'tiny_face_detector_model-weights_manifest.json',
  'tiny_face_detector_model-shard1',
  
  // Face Landmark 68
  'face_landmark_68_model-weights_manifest.json',
  'face_landmark_68_model-shard1',
  
  // Face Recognition
  'face_recognition_model-weights_manifest.json',
  'face_recognition_model-shard1',
  'face_recognition_model-shard2',
  
  // Optional but recommended
  'face_landmark_68_tiny_model-weights_manifest.json',
  'face_landmark_68_tiny_model-shard1',
  'ssd_mobilenetv1_model-weights_manifest.json',
  'ssd_mobilenetv1_model-shard1',
  'ssd_mobilenetv1_model-shard2'
];

const modelBaseUrl = 'https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/';
const modelDir = path.join(__dirname, '../src/models');

// Create models directory if it doesn't exist
if (!fs.existsSync(modelDir)) {
  fs.mkdirSync(modelDir, { recursive: true });
  console.log('📁 Created models directory');
}

// Download a single model with retry logic
const downloadModel = (model, retries = 3) => {
  return new Promise((resolve, reject) => {
    const filePath = path.join(modelDir, model);
    const fileStream = fs.createWriteStream(filePath);

    console.log(`⬇️  Downloading ${model}...`);

    const request = https.get(`${modelBaseUrl}${model}`, (response) => {
      if (response.statusCode === 404) {
        console.log(`⚠️  Model ${model} not found (404) - skipping`);
        fileStream.close();
        fs.unlink(filePath, () => {});
        resolve(); // Skip missing models
        return;
      }

      if (response.statusCode !== 200) {
        reject(new Error(`HTTP ${response.statusCode}`));
        return;
      }

      response.pipe(fileStream);
      
      fileStream.on('finish', () => {
        fileStream.close();
        console.log(`✅ Downloaded: ${model}`);
        resolve();
      });
    });

    request.on('error', (err) => {
      fileStream.close();
      fs.unlink(filePath, () => {});
      
      if (retries > 0) {
        console.log(`🔄 Retrying ${model}... (${retries} attempts left)`);
        setTimeout(() => {
          downloadModel(model, retries - 1).then(resolve).catch(reject);
        }, 1000);
      } else {
        reject(err);
      }
    });

    request.setTimeout(30000, () => {
      request.destroy();
      reject(new Error('Timeout'));
    });
  });
};

// Download all models
const downloadAllModels = async () => {
  console.log('🚀 Starting model download...');
  console.log('📂 Models will be saved to:', modelDir);
  
  let successCount = 0;
  let failCount = 0;

  for (const model of models) {
    try {
      await downloadModel(model);
      successCount++;
    } catch (error) {
      console.error(`❌ Failed to download ${model}:`, error.message);
      failCount++;
    }
  }
  
  console.log('\n=== Download Summary ===');
  console.log(`✅ Successfully downloaded: ${successCount} files`);
  console.log(`❌ Failed downloads: ${failCount} files`);
  console.log('📁 Models saved in:', modelDir);
  
  // List downloaded files
  const files = fs.readdirSync(modelDir);
  console.log('\n📄 Files in models directory:');
  files.forEach(file => console.log(`   - ${file}`));
};

// Run the download
downloadAllModels();