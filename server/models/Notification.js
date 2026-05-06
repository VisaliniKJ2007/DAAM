const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Notification = sequelize.define('Notification', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    userId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    type: {
      type: DataTypes.ENUM(
        'share_received',
        'share_expired',
        'asset_uploaded',
        'asset_downloaded',
        'permission_granted',
        'permission_revoked',
        'quota_warning',
        'system_announcement',
        'folder_shared',
        'asset_deleted',
        'login_alert'
      ),
      allowNull: false
    },
    title: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 200],
        notEmpty: true
      }
    },
    message: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    assetId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'assets',
        key: 'id'
      }
    },
    isRead: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    readAt: {
      type: DataTypes.DATE,
      allowNull: true
    },
    actionUrl: {
      type: DataTypes.STRING,
      allowNull: true
    },
    actionText: {
      type: DataTypes.STRING,
      allowNull: true
    },
    priority: {
      type: DataTypes.ENUM('low', 'medium', 'high'),
      defaultValue: 'medium'
    },
    metadata: {
      type: DataTypes.JSON,
      allowNull: true
    },
    expiresAt: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    tableName: 'notifications',
    timestamps: true,
    hooks: {
      beforeCreate: (notification) => {
        if (!notification.metadata) notification.metadata = {};
      },
      beforeUpdate: (notification) => {
        if (!notification.metadata) notification.metadata = {};
      }
    },
    indexes: [
      {
        fields: ['userId']
      },
      {
        fields: ['isRead']
      },
      {
        fields: ['type']
      },
      {
        fields: ['createdAt']
      },
      {
        fields: ['priority']
      },
      {
        fields: ['expiresAt']
      }
    ]
  });

  // Instance methods
  Notification.prototype.markAsRead = async function() {
    if (!this.isRead) {
      this.isRead = true;
      this.readAt = new Date();
      await this.save();
    }
  };

  Notification.prototype.markAsUnread = async function() {
    if (this.isRead) {
      this.isRead = false;
      this.readAt = null;
      await this.save();
    }
  };

  Notification.prototype.isExpired = function() {
    return this.expiresAt && new Date() > this.expiresAt;
  };

  // Class methods
  Notification.createNotification = async function(data) {
    return await this.create({
      userId: data.userId,
      type: data.type,
      title: data.title,
      message: data.message,
      assetId: data.assetId || null,
      actionUrl: data.actionUrl || null,
      actionText: data.actionText || null,
      priority: data.priority || 'medium',
      metadata: data.metadata || {},
      expiresAt: data.expiresAt || null
    });
  };

  Notification.findByUser = function(userId, options = {}) {
    const defaultOptions = {
      where: { userId },
      include: [
        {
          association: 'user',
          attributes: ['id', 'name', 'email']
        },
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'fileType'],
          required: false
        }
      ],
      order: [['createdAt', 'DESC']]
    };

    return this.findAll({ ...defaultOptions, ...options });
  };

  Notification.findUnreadByUser = function(userId, options = {}) {
    return this.findByUser(userId, {
      where: { 
        userId,
        isRead: false 
      },
      ...options
    });
  };

  Notification.findByType = function(userId, type, options = {}) {
    return this.findAll({
      where: { 
        userId,
        type 
      },
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'fileType'],
          required: false
        }
      ],
      order: [['createdAt', 'DESC']],
      ...options
    });
  };

  Notification.markAllAsRead = async function(userId) {
    await this.update(
      { 
        isRead: true,
        readAt: new Date()
      },
      { 
        where: { 
          userId,
          isRead: false 
        } 
      }
    );
  };

  Notification.getUnreadCount = function(userId) {
    return this.count({
      where: { 
        userId,
        isRead: false 
      }
    });
  };

  Notification.getRecentNotifications = function(userId, limit = 10) {
    return this.findByUser(userId, { limit });
  };

  Notification.createShareNotification = async function(sharedWithUserId, assetId, sharerName, assetName) {
    return await this.createNotification({
      userId: sharedWithUserId,
      type: 'share_received',
      title: 'Asset Shared With You',
      message: `${sharerName} has shared "${assetName}" with you.`,
      assetId,
      actionUrl: `/assets/${assetId}`,
      actionText: 'View Asset',
      priority: 'medium'
    });
  };

  Notification.createPermissionGrantedNotification = async function(userId, assetId, assetName, role) {
    return await this.createNotification({
      userId,
      type: 'permission_granted',
      title: 'Permission Granted',
      message: `You have been granted ${role} access to "${assetName}".`,
      assetId,
      actionUrl: `/assets/${assetId}`,
      actionText: 'View Asset',
      priority: 'medium'
    });
  };

  Notification.createQuotaWarningNotification = async function(userId, usagePercentage) {
    return await this.createNotification({
      userId,
      type: 'quota_warning',
      title: 'Storage Quota Warning',
      message: `You have used ${usagePercentage}% of your storage quota. Consider deleting unused files or upgrading your plan.`,
      actionUrl: '/profile',
      actionText: 'Manage Storage',
      priority: 'high'
    });
  };

  Notification.createDownloadNotification = async function(ownerId, assetId, assetName, downloaderName) {
    return await this.createNotification({
      userId: ownerId,
      type: 'asset_downloaded',
      title: 'Asset Downloaded',
      message: `${downloaderName} has downloaded "${assetName}".`,
      assetId,
      priority: 'low'
    });
  };

  Notification.cleanupExpiredNotifications = async function() {
    const deletedCount = await this.destroy({
      where: {
        expiresAt: {
          [sequelize.Sequelize.Op.lt]: new Date()
        }
      }
    });

    return deletedCount;
  };

  Notification.cleanupOldReadNotifications = async function(daysToKeep = 30) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const deletedCount = await this.destroy({
      where: {
        isRead: true,
        readAt: {
          [sequelize.Sequelize.Op.lt]: cutoffDate
        }
      }
    });

    return deletedCount;
  };

  return Notification;
};
