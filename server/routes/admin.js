const express = require('express');
const { body, query } = require('express-validator');
const adminController = require('../controllers/adminController');
const { authenticateToken, authorizeRoles } = require('../middleware/auth');
const { logActivity, logAdminAction } = require('../middleware/logger');

const router = express.Router();

// All admin routes require authentication and admin role
router.use(authenticateToken);
router.use(authorizeRoles('admin'));

// Validation rules
const updateUserRoleValidation = [
  body('userId')
    .isUUID()
    .withMessage('User ID must be a valid UUID'),
  body('role')
    .isIn(['admin', 'owner', 'viewer'])
    .withMessage('Role must be admin, owner, or viewer')
];

const updateUserStorageLimitValidation = [
  body('userId')
    .isUUID()
    .withMessage('User ID must be a valid UUID'),
  body('storageLimit')
    .isInt({ min: 0 })
    .withMessage('Storage limit must be a non-negative integer')
];

const sendSystemNotificationValidation = [
  body('title')
    .trim()
    .isLength({ min: 1, max: 200 })
    .withMessage('Title must be between 1 and 200 characters'),
  body('message')
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage('Message must be between 1 and 2000 characters'),
  body('userIds')
    .optional()
    .isArray()
    .withMessage('User IDs must be an array'),
  body('userIds.*')
    .optional()
    .isUUID()
    .withMessage('Each user ID must be a valid UUID'),
  body('priority')
    .optional()
    .isIn(['low', 'medium', 'high'])
    .withMessage('Priority must be low, medium, or high'),
  body('actionUrl')
    .optional()
    .isURL()
    .withMessage('Action URL must be a valid URL'),
  body('actionText')
    .optional()
    .trim()
    .isLength({ max: 50 })
    .withMessage('Action text must be less than 50 characters')
];

// User management routes
router.get('/users', 
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('search').optional().trim().isLength({ min: 1 }).withMessage('Search query cannot be empty'),
    query('role').optional().isIn(['admin', 'owner', 'viewer']).withMessage('Invalid role'),
    query('isActive').optional().isBoolean().withMessage('IsActive must be boolean'),
    query('sortBy').optional().isIn(['createdAt', 'name', 'email', 'lastLogin', 'storageUsed']).withMessage('Invalid sort field'),
    query('sortOrder').optional().isIn(['ASC', 'DESC']).withMessage('Sort order must be ASC or DESC')
  ],
  logAdminAction('user_list'),
  adminController.getAllUsers
);

router.get('/users/:id', 
  logAdminAction('user_view'),
  adminController.getUserById
);

router.put('/users/role', 
  updateUserRoleValidation,
  logAdminAction('role_update'),
  adminController.updateUserRole
);

router.put('/users/:id/toggle', 
  logAdminAction('user_toggle'),
  adminController.toggleUserStatus
);

router.delete('/users/:id', 
  logAdminAction('user_delete'),
  adminController.deleteUser
);

router.put('/users/storage-limit', 
  updateUserStorageLimitValidation,
  logAdminAction('storage_update'),
  adminController.updateUserStorageLimit
);

// System statistics
router.get('/stats', 
  logAdminAction('stats_view'),
  adminController.getSystemStats
);

// Activity logs
router.get('/logs', 
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('userId').optional().isUUID().withMessage('User ID must be a valid UUID'),
    query('action').optional().isIn([
      'login', 'logout', 'register', 'upload', 'download', 'delete', 
      'share', 'view', 'update', 'create_folder', 'delete_folder',
      'permission_granted', 'permission_revoked', 'password_change',
      'profile_update', 'system_error'
    ]).withMessage('Invalid action'),
    query('startDate').optional().isISO8601().withMessage('Start date must be a valid date'),
    query('endDate').optional().isISO8601().withMessage('End date must be a valid date')
  ],
  logAdminAction('logs_view'),
  adminController.getActivityLogs
);

// System notifications
router.post('/notifications', 
  sendSystemNotificationValidation,
  logAdminAction('notification_send'),
  adminController.sendSystemNotification
);

module.exports = router;
