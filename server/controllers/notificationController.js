const { Notification } = require('../models');

// Get user notifications
const getNotifications = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      type, 
      isRead,
      priority
    } = req.query;
    
    const offset = (page - 1) * limit;

    const whereClause = { userId: req.user.id };
    
    if (type) whereClause.type = type;
    if (isRead !== undefined) whereClause.isRead = isRead === 'true';
    if (priority) whereClause.priority = priority;

    const { count, rows: notifications } = await Notification.findAndCountAll({
      where: whereClause,
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'fileType'],
          required: false
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      notifications,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ error: 'Failed to get notifications' });
  }
};

// Get unread notifications
const getUnreadNotifications = async (req, res) => {
  try {
    const notifications = await Notification.findUnreadByUser(req.user.id, {
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'fileType'],
          required: false
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    res.json({ notifications });
  } catch (error) {
    console.error('Get unread notifications error:', error);
    res.status(500).json({ error: 'Failed to get unread notifications' });
  }
};

// Mark notification as read
const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await Notification.findOne({
      where: { 
        id, 
        userId: req.user.id 
      }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    await notification.markAsRead();

    res.json({
      message: 'Notification marked as read',
      notification: notification.toJSON()
    });
  } catch (error) {
    console.error('Mark as read error:', error);
    res.status(500).json({ error: 'Failed to mark notification as read' });
  }
};

// Mark all notifications as read
const markAllAsRead = async (req, res) => {
  try {
    await Notification.markAllAsRead(req.user.id);

    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    console.error('Mark all as read error:', error);
    res.status(500).json({ error: 'Failed to mark all notifications as read' });
  }
};

// Delete notification
const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await Notification.findOne({
      where: { 
        id, 
        userId: req.user.id 
      }
    });

    if (!notification) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    await notification.destroy();

    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    console.error('Delete notification error:', error);
    res.status(500).json({ error: 'Failed to delete notification' });
  }
};

// Get notification count
const getNotificationCount = async (req, res) => {
  try {
    const [totalCount, unreadCount] = await Promise.all([
      Notification.count({
        where: { userId: req.user.id }
      }),
      Notification.getUnreadCount(req.user.id)
    ]);

    res.json({
      total: totalCount,
      unread: unreadCount,
      read: totalCount - unreadCount
    });
  } catch (error) {
    console.error('Get notification count error:', error);
    res.status(500).json({ error: 'Failed to get notification count' });
  }
};

// Get notifications by type
const getNotificationsByType = async (req, res) => {
  try {
    const { type } = req.params;
    const { page = 1, limit = 20 } = req.query;
    
    const offset = (page - 1) * limit;

    const notifications = await Notification.findByType(req.user.id, type, {
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    const totalCount = await Notification.count({
      where: { 
        userId: req.user.id,
        type 
      }
    });

    res.json({
      notifications,
      pagination: {
        total: totalCount,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(totalCount / limit)
      }
    });
  } catch (error) {
    console.error('Get notifications by type error:', error);
    res.status(500).json({ error: 'Failed to get notifications by type' });
  }
};

module.exports = {
  getNotifications,
  getUnreadNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  getNotificationCount,
  getNotificationsByType
};
