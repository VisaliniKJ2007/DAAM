const express = require('express');
const { body, query } = require('express-validator');
const folderController = require('../controllers/folderController');
const { authenticateToken, checkFolderAccess } = require('../middleware/auth');
const { logActivity } = require('../middleware/logger');

const router = express.Router();

// Validation rules
const createFolderValidation = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Folder name must be between 1 and 255 characters'),
  body('parentFolderId')
    .optional()
    .isUUID()
    .withMessage('Parent folder ID must be a valid UUID'),
  body('color')
    .optional()
    .matches(/^#[0-9A-F]{6}$/i)
    .withMessage('Color must be a valid hex color'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters')
];

const updateFolderValidation = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Folder name must be between 1 and 255 characters'),
  body('color')
    .optional()
    .matches(/^#[0-9A-F]{6}$/i)
    .withMessage('Color must be a valid hex color'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must be less than 1000 characters'),
  body('parentFolderId')
    .optional()
    .custom(value => {
      if (value === null || value === 'null') return true;
      if (typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
        return true;
      }
      throw new Error('Parent folder ID must be a valid UUID or null');
    })
];

const moveAssetsValidation = [
  body('assetIds')
    .isArray({ min: 1 })
    .withMessage('Asset IDs must be a non-empty array'),
  body('assetIds.*')
    .isUUID()
    .withMessage('Each asset ID must be a valid UUID'),
  body('targetFolderId')
    .optional()
    .custom(value => {
      if (value === null || value === 'null') return true;
      if (typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
        return true;
      }
      throw new Error('Target folder ID must be a valid UUID or null');
    })
];

// All routes require authentication
router.use(authenticateToken);

// Create folder
router.post('/', 
  createFolderValidation,
  logActivity('create_folder'),
  folderController.createFolder
);

// Get all folders
router.get('/', 
  [
    query('parentFolderId').optional().custom(value => {
      if (value === 'null') return true;
      if (value && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
        return true;
      }
      throw new Error('Parent folder ID must be a valid UUID or null');
    }),
    query('search').optional().trim().isLength({ min: 1 }).withMessage('Search query cannot be empty')
  ],
  folderController.getFolders
);

// Get folder hierarchy
router.get('/hierarchy', folderController.getFolderHierarchy);

// Get single folder
router.get('/:id', 
  checkFolderAccess,
  folderController.getFolder
);

// Get folder path
router.get('/:id/path', 
  checkFolderAccess,
  folderController.getFolderPath
);

// Update folder
router.put('/:id', 
  checkFolderAccess,
  updateFolderValidation,
  logActivity('update'),
  folderController.updateFolder
);

// Delete folder
router.delete('/:id', 
  checkFolderAccess,
  logActivity('delete_folder'),
  folderController.deleteFolder
);

// Move assets to folder
router.post('/move', 
  moveAssetsValidation,
  logActivity('move'),
  folderController.moveAssets
);

module.exports = router;
