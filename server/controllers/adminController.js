const { validationResult } = require('express-validator');
const { User, Asset, Folder, ActivityLog, Notification } = require('../models');
const { sequelize } = require('../models');

// Get all users (admin only)
const getAllUsers = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      search, 
      role, 
      isActive,
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;
    
    const offset = (page - 1) * limit;

    const whereClause = {};
    
    if (search) {
      whereClause[sequelize.Sequelize.Op.or] = [
        {
          name: {
            [sequelize.Sequelize.Op.iLike]: `%${search}%`
          }
        },
        {
          email: {
            [sequelize.Sequelize.Op.iLike]: `%${search}%`
          }
        }
      ];
    }

    if (role) {
      whereClause.role = role;
    }

    if (isActive !== undefined) {
      whereClause.isActive = isActive === 'true';
    }

    const { count, rows: users } = await User.findAndCountAll({
      where: whereClause,
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Asset,
          as: 'assets',
          attributes: ['id'],
          required: false
        },
        {
          model: Folder,
          as: 'folders',
          attributes: ['id'],
          required: false
        }
      ],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    // Add statistics to each user
    const usersWithStats = users.map(user => {
      const userData = user.toJSON();
      userData.statistics = {
        assetCount: userData.assets?.length || 0,
        folderCount: userData.folders?.length || 0,
        storagePercentage: Math.round((userData.storageUsed / userData.storageLimit) * 100)
      };
      delete userData.assets;
      delete userData.folders;
      return userData;
    });

    res.json({
      users: usersWithStats,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ error: 'Failed to get users' });
  }
};

// Get user by ID (admin only)
const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id, {
      attributes: { exclude: ['password'] },
      include: [
        {
          model: Asset,
          as: 'assets',
          attributes: ['id', 'originalName', 'fileType', 'size', 'createdAt'],
          required: false
        },
        {
          model: Folder,
          as: 'folders',
          attributes: ['id', 'name', 'createdAt'],
          required: false
        }
      ]
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user activity
    const recentActivity = await ActivityLog.findAll({
      where: { userId: id },
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'fileType'],
          required: false
        }
      ],
      order: [['createdAt', 'DESC']],
      limit: 10
    });

    const userData = user.toJSON();
    userData.statistics = {
      assetCount: userData.assets?.length || 0,
      folderCount: userData.folders?.length || 0,
      storagePercentage: Math.round((userData.storageUsed / userData.storageLimit) * 100)
    };
    userData.recentActivity = recentActivity;

    res.json(userData);
  } catch (error) {
    console.error('Get user by ID error:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
};

// Update user role (admin only)
const updateUserRole = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { userId, role } = req.body;

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent admin from changing their own role
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot change your own role' });
    }

    const oldRole = user.role;
    user.role = role;
    await user.save();

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'permission_granted',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        targetUserId: user.id,
        oldRole,
        newRole: role
      }
    });

    res.json({
      message: 'User role updated successfully',
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Update user role error:', error);
    res.status(500).json({ error: 'Failed to update user role' });
  }
};

// Toggle user active status (admin only)
const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent admin from deactivating themselves
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot change your own status' });
    }

    user.isActive = !user.isActive;
    await user.save();

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: user.isActive ? 'permission_granted' : 'permission_revoked',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        targetUserId: user.id,
        action: user.isActive ? 'activated' : 'deactivated'
      }
    });

    res.json({
      message: `User ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Toggle user status error:', error);
    res.status(500).json({ error: 'Failed to toggle user status' });
  }
};

// Delete user (admin only)
const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Prevent admin from deleting themselves
    if (user.id === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete your own account' });
    }

    // Start transaction
    const transaction = await sequelize.transaction();

    try {
      // Delete user's assets
      await Asset.update(
        { isDeleted: true, deletedAt: new Date() },
        {
          where: { ownerId: user.id },
          transaction
        }
      );

      // Delete user's folders
      await Folder.update(
        { isDeleted: true, deletedAt: new Date() },
        {
          where: { ownerId: user.id },
          transaction
        }
      );

      // Delete user's activity logs
      await ActivityLog.destroy({
        where: { userId: user.id },
        transaction
      });

      // Delete user's notifications
      await Notification.destroy({
        where: { userId: user.id },
        transaction
      });

      // Delete user
      await user.destroy({ transaction });

      await transaction.commit();

      // Log activity
      await ActivityLog.logActivity({
        userId: req.user.id,
        action: 'delete',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        details: {
          targetUserId: user.id,
          targetUserEmail: user.email
        }
      });

      res.json({ message: 'User deleted successfully' });
    } catch (transactionError) {
      await transaction.rollback();
      throw transactionError;
    }
  } catch (error) {
    console.error('Delete user error:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
};

// Get system statistics (admin only)
const getSystemStats = async (req, res) => {
  try {
    const [
      userStats,
      assetStats,
      folderStats,
      activityStats,
      storageStats
    ] = await Promise.all([
      // User statistics
      User.findAll({
        attributes: [
          [sequelize.fn('COUNT', sequelize.col('id')), 'total'],
          [sequelize.fn('COUNT', sequelize.literal("CASE WHEN role = 'admin' THEN 1 END")), 'admins'],
          [sequelize.fn('COUNT', sequelize.literal("CASE WHEN role = 'owner' THEN 1 END")), 'owners'],
          [sequelize.fn('COUNT', sequelize.literal("CASE WHEN role = 'viewer' THEN 1 END")), 'viewers'],
          [sequelize.fn('COUNT', sequelize.literal("CASE WHEN isActive = true THEN 1 END")), 'active']
        ],
        raw: true
      }),
      
      // Asset statistics
      Asset.findAll({
        attributes: [
          [sequelize.fn('COUNT', sequelize.col('id')), 'total'],
          [sequelize.fn('SUM', sequelize.col('size')), 'totalSize'],
          [sequelize.fn('AVG', sequelize.col('size')), 'avgSize']
        ],
        where: { isDeleted: false },
        raw: true
      }),

      // Folder statistics
      Folder.findAll({
        attributes: [
          [sequelize.fn('COUNT', sequelize.col('id')), 'total']
        ],
        where: { isDeleted: false },
        raw: true
      }),

      // Activity statistics (last 30 days)
      ActivityLog.getStats(null, 30),

      // Storage statistics by user
      User.findAll({
        attributes: [
          'id',
          'name',
          'email',
          'storageUsed',
          'storageLimit',
          [sequelize.literal('(storageUsed::float / storageLimit * 100)'), 'usagePercentage']
        ],
        order: [[sequelize.literal('storageUsed'), 'DESC']],
        limit: 10,
        raw: true
      })
    ]);

    // Get daily activity for last 30 days
    const dailyActivity = await ActivityLog.getDailyActivity(30);

    // Get file type breakdown
    const fileTypeBreakdown = await Asset.findAll({
      where: { isDeleted: false },
      attributes: [
        'fileType',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        [sequelize.fn('SUM', sequelize.col('size')), 'totalSize']
      ],
      group: ['fileType'],
      order: [[sequelize.fn('COUNT', sequelize.col('id')), 'DESC']],
      limit: 10,
      raw: true
    });

    res.json({
      users: userStats[0],
      assets: assetStats[0],
      folders: folderStats[0],
      activity: activityStats,
      topStorageUsers: storageStats,
      dailyActivity,
      fileTypeBreakdown
    });
  } catch (error) {
    console.error('Get system stats error:', error);
    res.status(500).json({ error: 'Failed to get system statistics' });
  }
};

// Get activity logs (admin only)
const getActivityLogs = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 50, 
      userId, 
      action, 
      startDate,
      endDate
    } = req.query;
    
    const offset = (page - 1) * limit;

    const whereClause = {};
    
    if (userId) whereClause.userId = userId;
    if (action) whereClause.action = action;
    
    if (startDate || endDate) {
      whereClause.createdAt = {};
      if (startDate) whereClause.createdAt[sequelize.Sequelize.Op.gte] = new Date(startDate);
      if (endDate) whereClause.createdAt[sequelize.Sequelize.Op.lte] = new Date(endDate);
    }

    const { count, rows: logs } = await ActivityLog.findAndCountAll({
      where: whereClause,
      include: [
        {
          association: 'user',
          attributes: ['id', 'name', 'email'],
          required: false
        },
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
      logs,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get activity logs error:', error);
    res.status(500).json({ error: 'Failed to get activity logs' });
  }
};

// Update user storage limit (admin only)
const updateUserStorageLimit = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { userId, storageLimit } = req.body;

    const user = await User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    const oldLimit = user.storageLimit;
    user.storageLimit = storageLimit;
    await user.save();

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'permission_granted',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        targetUserId: user.id,
        oldStorageLimit: oldLimit,
        newStorageLimit: storageLimit
      }
    });

    res.json({
      message: 'Storage limit updated successfully',
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Update storage limit error:', error);
    res.status(500).json({ error: 'Failed to update storage limit' });
  }
};

// Send system notification (admin only)
const sendSystemNotification = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { title, message, userIds, priority = 'medium', actionUrl, actionText } = req.body;

    let targetUsers;
    if (userIds && userIds.length > 0) {
      targetUsers = await User.findAll({
        where: { id: userIds, isActive: true }
      });
    } else {
      targetUsers = await User.findActiveUsers();
    }

    const notifications = await Promise.all(
      targetUsers.map(user =>
        Notification.createNotification({
          userId: user.id,
          type: 'system_announcement',
          title,
          message,
          actionUrl,
          actionText,
          priority
        })
      )
    );

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'permission_granted',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        action: 'system_notification',
        recipientCount: notifications.length,
        title
      }
    });

    res.json({
      message: 'System notification sent successfully',
      sentCount: notifications.length
    });
  } catch (error) {
    console.error('Send system notification error:', error);
    res.status(500).json({ error: 'Failed to send system notification' });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUserRole,
  toggleUserStatus,
  deleteUser,
  getSystemStats,
  getActivityLogs,
  updateUserStorageLimit,
  sendSystemNotification
};
