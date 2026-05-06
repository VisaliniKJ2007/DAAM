const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const ActivityLog = sequelize.define('ActivityLog', {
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
    action: {
      type: DataTypes.ENUM(
        'login',
        'logout',
        'register',
        'upload',
        'download',
        'delete',
        'share',
        'view',
        'update',
        'create_folder',
        'delete_folder',
        'rename',
        'copy',
        'move',
        'permission_granted',
        'permission_revoked',
        'password_change',
        'profile_update'
      ),
      allowNull: false
    },
    assetId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'assets',
        key: 'id'
      }
    },
    ipAddress: {
      type: DataTypes.STRING,
      allowNull: true
    },
    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    details: {
      type: DataTypes.JSON,
      allowNull: true
    },
    success: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    errorMessage: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'activity_logs',
    timestamps: true,
    hooks: {
      beforeCreate: (log) => {
        if (!log.details) log.details = {};
      },
      beforeUpdate: (log) => {
        if (!log.details) log.details = {};
      }
    },
    indexes: [
      {
        fields: ['userId']
      },
      {
        fields: ['action']
      },
      {
        fields: ['assetId']
      },
      {
        fields: ['createdAt']
      },
      {
        fields: ['ipAddress']
      },
      {
        fields: ['success']
      }
    ]
  });

  // Class methods
  ActivityLog.logActivity = async function(data) {
    return await this.create({
      userId: data.userId,
      action: data.action,
      assetId: data.assetId || null,
      ipAddress: data.ipAddress || null,
      userAgent: data.userAgent || null,
      details: data.details || {},
      success: data.success !== false,
      errorMessage: data.errorMessage || null
    });
  };

  ActivityLog.findByUser = function(userId, options = {}) {
    return this.findAll({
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
      order: [['createdAt', 'DESC']],
      ...options
    });
  };

  ActivityLog.findByAsset = function(assetId, options = {}) {
    return this.findAll({
      where: { assetId },
      include: [
        {
          association: 'user',
          attributes: ['id', 'name', 'email']
        }
      ],
      order: [['createdAt', 'DESC']],
      ...options
    });
  };

  ActivityLog.findByAction = function(action, options = {}) {
    return this.findAll({
      where: { action },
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
      order: [['createdAt', 'DESC']],
      ...options
    });
  };

  ActivityLog.getRecentActivity = function(limit = 50, options = {}) {
    return this.findAll({
      limit,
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
      order: [['createdAt', 'DESC']],
      ...options
    });
  };

  ActivityLog.getStats = async function(userId = null, days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const whereClause = {
      createdAt: {
        [sequelize.Sequelize.Op.gte]: startDate
      }
    };

    if (userId) {
      whereClause.userId = userId;
    }

    const stats = await this.findAll({
      where: whereClause,
      attributes: [
        'action',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count'],
        [sequelize.fn('SUM', sequelize.literal("CASE WHEN success = true THEN 1 ELSE 0 END")), 'successCount']
      ],
      group: ['action'],
      raw: true
    });

    return stats.map(stat => ({
      action: stat.action,
      total: parseInt(stat.count),
      successful: parseInt(stat.successCount),
      failed: parseInt(stat.count) - parseInt(stat.successCount)
    }));
  };

  ActivityLog.getDailyActivity = async function(days = 30) {
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);

    const dailyStats = await this.findAll({
      where: {
        createdAt: {
          [sequelize.Sequelize.Op.gte]: startDate
        }
      },
      attributes: [
        [sequelize.fn('DATE', sequelize.col('createdAt')), 'date'],
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: [sequelize.fn('DATE', sequelize.col('createdAt'))],
      order: [[sequelize.fn('DATE', sequelize.col('createdAt')), 'ASC']],
      raw: true
    });

    return dailyStats.map(stat => ({
      date: stat.date,
      activities: parseInt(stat.count)
    }));
  };

  ActivityLog.cleanupOldLogs = async function(daysToKeep = 90) {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

    const deletedCount = await this.destroy({
      where: {
        createdAt: {
          [sequelize.Sequelize.Op.lt]: cutoffDate
        }
      }
    });

    return deletedCount;
  };

  return ActivityLog;
};
