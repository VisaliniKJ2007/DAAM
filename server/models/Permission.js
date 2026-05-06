const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Permission = sequelize.define('Permission', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    assetId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'assets',
        key: 'id'
      }
    },
    sharedByUser: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    sharedWithUser: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    shareLink: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true
    },
    role: {
      type: DataTypes.ENUM('viewer', 'editor'),
      defaultValue: 'viewer'
    },
    expiryDate: {
      type: DataTypes.DATE,
      allowNull: true
    },
    maxDownloads: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    downloadCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    password: {
      type: DataTypes.STRING,
      allowNull: true
    },
    allowDownload: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    allowPreview: {
      type: DataTypes.BOOLEAN,
      defaultValue: true
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    }
  }, {
    tableName: 'permissions',
    timestamps: true,
    indexes: [
      {
        fields: ['assetId']
      },
      {
        fields: ['sharedByUser']
      },
      {
        fields: ['sharedWithUser']
      },
      {
        fields: ['shareLink']
      },
      {
        fields: ['isActive']
      },
      {
        fields: ['expiryDate']
      }
    ]
  });

  // Instance methods
  Permission.prototype.isValid = function() {
    if (!this.isActive) return false;
    if (this.expiryDate && new Date() > this.expiryDate) return false;
    if (this.maxDownloads && this.downloadCount >= this.maxDownloads) return false;
    return true;
  };

  Permission.prototype.incrementDownloadCount = async function() {
    this.downloadCount += 1;
    
    // Deactivate if max downloads reached
    if (this.maxDownloads && this.downloadCount >= this.maxDownloads) {
      this.isActive = false;
    }
    
    await this.save();
  };

  Permission.prototype.revoke = async function() {
    this.isActive = false;
    await this.save();
  };

  Permission.prototype.extendExpiry = async function(days) {
    const newExpiry = new Date();
    newExpiry.setDate(newExpiry.getDate() + days);
    this.expiryDate = newExpiry;
    await this.save();
  };

  // Class methods
  Permission.findByAsset = function(assetId, options = {}) {
    return this.findAll({
      where: { assetId },
      include: [
        {
          association: 'sharer',
          attributes: ['id', 'name', 'email']
        },
        {
          association: 'recipient',
          attributes: ['id', 'name', 'email']
        }
      ],
      ...options
    });
  };

  Permission.findByUser = function(userId, options = {}) {
    return this.findAll({
      where: { sharedWithUser: userId },
      include: [
        {
          association: 'asset',
          include: [
            {
              association: 'owner',
              attributes: ['id', 'name', 'email']
            }
          ]
        },
        {
          association: 'sharer',
          attributes: ['id', 'name', 'email']
        }
      ],
      ...options
    });
  };

  Permission.findByShareLink = function(shareLink, options = {}) {
    return this.findOne({
      where: { shareLink },
      include: [
        {
          association: 'asset',
          include: [
            {
              association: 'owner',
              attributes: ['id', 'name', 'email']
            }
          ]
        },
        {
          association: 'sharer',
          attributes: ['id', 'name', 'email']
        }
      ],
      ...options
    });
  };

  Permission.findActiveByUser = function(userId, options = {}) {
    return this.findAll({
      where: { 
        sharedWithUser: userId,
        isActive: true
      },
      include: [
        {
          association: 'asset',
          where: { isDeleted: false },
          include: [
            {
              association: 'owner',
              attributes: ['id', 'name', 'email']
            }
          ]
        }
      ],
      ...options
    });
  };

  Permission.generateShareLink = async function() {
    const { v4: uuidv4 } = require('uuid');
    let shareLink;
    let isUnique = false;
    
    while (!isUnique) {
      shareLink = uuidv4().replace(/-/g, '');
      const existing = await this.findOne({ where: { shareLink } });
      if (!existing) isUnique = true;
    }
    
    return shareLink;
  };

  Permission.cleanupExpired = async function() {
    const expired = await this.findAll({
      where: {
        isActive: true,
        expiryDate: {
          [sequelize.Sequelize.Op.lt]: new Date()
        }
      }
    });

    await Promise.all(
      expired.map(permission => {
        permission.isActive = false;
        return permission.save();
      })
    );

    return expired.length;
  };

  return Permission;
};
