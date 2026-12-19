// src/middleware/multer.js
const multer = require('multer');

// Configure multer storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/'); // Specify the upload directory
  },
  filename: (req, file, cb) => {
    let extension;
    switch (file.mimetype) {
      case 'image/jpeg':
        extension = 'jpg';
        break;
      case 'audio/mpeg':
        extension = 'mp3';
        break;
      default:
        extension = 'mp4';
        break;
    }
    cb(null, `${Date.now()}.${extension}`);
  },
});

// Initialize Multer
const upload = multer({
  storage,
  // Optionally set limits for the size of the uploaded files
  limits: { fileSize: 100000000 }, // For example, 100MB limit
});

module.exports = upload;
