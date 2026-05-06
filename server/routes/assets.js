const express = require('express');
const { body, query } = require('express-validator');
const assetController = require('../controllers/assetController');
const { authenticateToken, checkAssetAccess } = require('../middleware/auth');
const { logActivity, logFileAccess } = require('../middleware/logger');
const { uploadMiddleware } = require('../middleware/upload');

const router = express.Router();

// Validation rules
const updateAssetValidation = [
  body('originalName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Original name must be between 1 and 255 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters'),
  body('tags')
    .optional()
    .custom(value => {
      if (typeof value === 'string') {
        try {
          JSON.parse(value);
          return true;
        } catch {
          throw new Error('Tags must be a valid JSON array');
        }
      }
      if (Array.isArray(value)) {
        return true;
      }
      throw new Error('Tags must be an array');
    }),
  body('folderId')
    .optional()
    .isUUID()
    .withMessage('Folder ID must be a valid UUID')
];

// All routes require authentication
router.use(authenticateToken);

// Upload file
router.post('/upload', 
  uploadMiddleware,
  logActivity('upload'),
  assetController.uploadFile
);

// Get all assets
router.get('/', 
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('folderId').optional().isUUID().withMessage('Folder ID must be a valid UUID'),
    query('fileType').optional().isAlpha().withMessage('File type must contain only letters'),
    query('search').optional().trim().isLength({ min: 1 }).withMessage('Search query cannot be empty'),
    query('sortBy').optional().isIn(['createdAt', 'originalName', 'size', 'downloadCount']).withMessage('Invalid sort field'),
    query('sortOrder').optional().isIn(['ASC', 'DESC']).withMessage('Sort order must be ASC or DESC')
  ],
  assetController.getAssets
);

// Get asset statistics
router.get('/stats', assetController.getAssetStats);

// Get single asset
router.get('/:id', 
  checkAssetAccess, 
  logFileAccess('view'),
  assetController.getAsset
);

// Update asset
router.put('/:id', 
  checkAssetAccess,
  updateAssetValidation,
  logActivity('update'),
  assetController.updateAsset
);

// Delete asset
router.delete('/:id', 
  checkAssetAccess,
  logActivity('delete'),
  assetController.deleteAsset
);

// Download asset
router.get('/:id/download', 
  checkAssetAccess,
  logFileAccess('download'),
  assetController.downloadAsset
);

// Upload new version
router.post('/:id/version', 
  checkAssetAccess,
  uploadMiddleware,
  logActivity('update'),
  assetController.uploadVersion
);

module.exports = router;
