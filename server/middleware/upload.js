const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const uploadDir = process.env.UPLOAD_PATH || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    const ext = path.extname(file.originalname);
    const name = path.basename(file.originalname, ext);
    cb(null, `${name}-${uniqueSuffix}${ext}`);
  }
});

// File filter
const fileFilter = (req, file, cb) => {
  // Allowed file types
  const allowedTypes = [
    // Images
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    
    // Documents
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    
    // Text
    'text/plain',
    'text/csv',
    'text/markdown',
    
    // Archives
    'application/zip',
    'application/x-rar-compressed',
    'application/x-7z-compressed',
    
    // Videos
    'video/mp4',
    'video/avi',
    'video/mov',
    'video/wmv',
    'video/flv',
    'video/webm',
    
    // Audio
    'audio/mpeg',
    'audio/wav',
    'audio/ogg',
    'audio/mp3',
    
    // Code files
    'application/json',
    'application/xml',
    'text/javascript',
    'text/html',
    'text/css',
    
    // Other common types
    'application/octet-stream'
  ];

  // Check file extension as fallback
  const allowedExtensions = [
    '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg',
    '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
    '.txt', '.csv', '.md',
    '.zip', '.rar', '.7z',
    '.mp4', '.avi', '.mov', '.wmv', '.flv', '.webm',
    '.mp3', '.wav', '.ogg',
    '.json', '.xml', '.js', '.html', '.css'
  ];

  const ext = path.extname(file.originalname).toLowerCase();
  
  if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error(`File type ${file.mimetype} or extension ${ext} is not allowed`), false);
  }
};

// Configure multer
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 50 * 1024 * 1024, // 50MB default
    files: 1 // Only one file at a time
  }
});

// Upload middleware for single file
const uploadSingle = upload.single('file');

// Error handling middleware for multer
const handleUploadError = (error, req, res, next) => {
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ 
        error: 'File too large',
        maxSize: process.env.MAX_FILE_SIZE || '50MB'
      });
    }
    if (error.code === 'LIMIT_FILE_COUNT') {
      return res.status(400).json({ 
        error: 'Too many files',
        maxFiles: 1
      });
    }
    if (error.code === 'LIMIT_UNEXPECTED_FILE') {
      return res.status(400).json({ 
        error: 'Unexpected file field',
        expectedField: 'file'
      });
    }
    return res.status(400).json({ error: `Upload error: ${error.message}` });
  }
  
  if (error.message.includes('File type') || error.message.includes('extension')) {
    return res.status(400).json({ error: error.message });
  }
  
  next(error);
};

// Upload middleware with error handling
const uploadMiddleware = [
  uploadSingle,
  handleUploadError
];

// Multiple file upload (for future use)
const uploadMultiple = upload.array('files', 5); // Max 5 files

// Get file info middleware
const getFileInfo = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const fileInfo = {
    originalName: req.file.originalname,
    filename: req.file.filename,
    path: req.file.path,
    size: req.file.size,
    mimetype: req.file.mimetype,
    encoding: req.file.encoding,
    fieldname: req.file.fieldname
  };

  req.fileInfo = fileInfo;
  next();
};

// Validate uploaded file
const validateUploadedFile = (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  // Additional validation can be added here
  const maxSize = parseInt(process.env.MAX_FILE_SIZE) || 50 * 1024 * 1024;
  
  if (req.file.size > maxSize) {
    // Clean up the uploaded file
    fs.unlink(req.file.path, (err) => {
      if (err) console.error('Error cleaning up file:', err);
    });
    
    return res.status(400).json({ 
      error: 'File too large',
      maxSize: `${maxSize / (1024 * 1024)}MB`
    });
  }

  // Check if file actually exists
  fs.access(req.file.path, fs.constants.F_OK, (err) => {
    if (err) {
      return res.status(500).json({ error: 'File upload failed - file not found' });
    }
    next();
  });
};

// Clean up file middleware (for failed uploads)
const cleanupFile = (req, res, next) => {
  // Store original send function
  const originalSend = res.send;
  
  // Override send to check for errors
  res.send = function(data) {
    // If response is an error and file exists, clean it up
    if (res.statusCode >= 400 && req.file && req.file.path) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error cleaning up file:', err);
      });
    }
    
    // Call original send
    originalSend.call(this, data);
  };
  
  next();
};

module.exports = {
  upload,
  uploadSingle,
  uploadMultiple,
  uploadMiddleware,
  handleUploadError,
  getFileInfo,
  validateUploadedFile,
  cleanupFile
};
