const express = require('express');
const { body } = require('express-validator');
const shareController = require('../controllers/shareController');
const { authenticateToken, authorizeRoles, optionalAuth } = require('../middleware/auth');
const { logActivity, logShareAccess } = require('../middleware/logger');

const router = express.Router();

// Validation rules
const createShareValidation = [
  body('assetId')
    .isUUID()
    .withMessage('Asset ID must be a valid UUID'),
  body('sharedWithUser')
    .optional()
    .isUUID()
    .withMessage('Shared with user ID must be a valid UUID'),
  body('role')
    .optional()
    .isIn(['viewer', 'editor'])
    .withMessage('Role must be viewer or editor'),
  body('expiryDays')
    .optional()
    .isInt({ min: 1, max: 365 })
    .withMessage('Expiry days must be between 1 and 365'),
  body('maxDownloads')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Max downloads must be a positive integer'),
  body('password')
    .optional()
    .isLength({ min: 4 })
    .withMessage('Password must be at least 4 characters long'),
  body('allowDownload')
    .optional()
    .isBoolean()
    .withMessage('Allow download must be a boolean'),
  body('allowPreview')
    .optional()
    .isBoolean()
    .withMessage('Allow preview must be a boolean'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes must be less than 1000 characters')
];

const updateShareValidation = [
  body('role')
    .optional()
    .isIn(['viewer', 'editor'])
    .withMessage('Role must be viewer or editor'),
  body('expiryDays')
    .optional()
    .custom(value => {
      if (value === null) return true;
      if (Number.isInteger(value) && value >= 1 && value <= 365) return true;
      throw new Error('Expiry days must be between 1 and 365, or null');
    }),
  body('maxDownloads')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Max downloads must be a positive integer'),
  body('password')
    .optional()
    .isLength({ min: 4 })
    .withMessage('Password must be at least 4 characters long'),
  body('allowDownload')
    .optional()
    .isBoolean()
    .withMessage('Allow download must be a boolean'),
  body('allowPreview')
    .optional()
    .isBoolean()
    .withMessage('Allow preview must be a boolean'),
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes must be less than 1000 characters')
];

const extendExpiryValidation = [
  body('days')
    .isInt({ min: 1, max: 365 })
    .withMessage('Days must be between 1 and 365')
];

// Protected routes (require authentication)
router.use(authenticateToken);

// Create share link
router.post('/', 
  createShareValidation,
  logActivity('share'),
  shareController.createShareLink
);

// Get asset shares
router.get('/asset/:assetId', shareController.getAssetShares);

// Get received shares
router.get('/received', shareController.getReceivedShares);

// Update share permission
router.put('/:id', 
  updateShareValidation,
  logActivity('permission_granted'),
  shareController.updateShare
);

// Revoke share
router.delete('/:id', 
  logActivity('permission_revoked'),
  shareController.revokeShare
);

// Extend share expiry
router.post('/:id/extend', 
  extendExpiryValidation,
  logActivity('permission_granted'),
  shareController.extendShareExpiry
);

// Public routes (no authentication required)
// Access shared file via link
router.get('/link/:link', 
  optionalAuth,
  logShareAccess('view'),
  shareController.accessSharedFile
);

// Download shared file
router.post('/link/:link/download', 
  optionalAuth,
  logShareAccess('download'),
  shareController.downloadSharedFile
);

module.exports = router;
