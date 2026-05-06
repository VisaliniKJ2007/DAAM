const express = require('express');
const { query } = require('express-validator');
const notificationController = require('../controllers/notificationController');
const { authenticateToken } = require('../middleware/auth');
const { logActivity } = require('../middleware/logger');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Get all notifications
router.get('/', 
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    query('type').optional().isIn([
      'share_received', 'share_expired', 'asset_uploaded', 'asset_downloaded',
      'permission_granted', 'permission_revoked', 'quota_warning',
      'system_announcement', 'folder_shared', 'asset_deleted', 'login_alert'
    ]).withMessage('Invalid notification type'),
    query('isRead').optional().isBoolean().withMessage('IsRead must be boolean'),
    query('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority')
  ],
  notificationController.getNotifications
);

// Get unread notifications
router.get('/unread', notificationController.getUnreadNotifications);

// Get notification count
router.get('/count', notificationController.getNotificationCount);

// Get notifications by type
router.get('/type/:type', 
  [
    query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
  ],
  notificationController.getNotificationsByType
);

// Mark notification as read
router.put('/:id/read', 
  logActivity('update'),
  notificationController.markAsRead
);

// Mark all notifications as read
router.put('/read-all', 
  logActivity('update'),
  notificationController.markAllAsRead
);

// Delete notification
router.delete('/:id', 
  logActivity('delete'),
  notificationController.deleteNotification
);

module.exports = router;
