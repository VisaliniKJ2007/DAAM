const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Asset = sequelize.define('Asset', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true
    },
    ownerId: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    fileName: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    originalName: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    filePath: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        notEmpty: true
      }
    },
    fileType: {
      type: DataTypes.STRING,
      allowNull: false
    },
    mimeType: {
      type: DataTypes.STRING,
      allowNull: false
    },
    size: {
      type: DataTypes.BIGINT,
      allowNull: false,
      validate: {
        min: 0
      }
    },
    folderId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'folders',
        key: 'id'
      }
    },
    tags: {
      type: DataTypes.JSON,
      allowNull: true
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    isPublic: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    downloadCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    viewCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    isDeleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    deletedAt: {
      type: DataTypes.DATE
    },
    versions: {
      type: DataTypes.JSON,
      allowNull: true
    },
    currentVersion: {
      type: DataTypes.INTEGER,
      defaultValue: 1
    },
    checksum: {
      type: DataTypes.STRING,
      allowNull: true
    }
  }, {
    tableName: 'assets',
    timestamps: true,
    paranoid: true, // Soft deletes
    hooks: {
      beforeCreate: (asset) => {
        if (!asset.tags) asset.tags = [];
        if (!asset.versions) asset.versions = [];
      },
      beforeUpdate: (asset) => {
        if (!asset.tags) asset.tags = [];
        if (!asset.versions) asset.versions = [];
      }
    },
    indexes: [
      {
        fields: ['ownerId']
      },
      {
        fields: ['folderId']
      },
      {
        fields: ['fileType']
      },
      {
        fields: ['createdAt']
      },
      {
        fields: ['originalName']
      }
    ]
  });

  // Instance methods
  Asset.prototype.incrementDownloadCount = async function() {
    this.downloadCount += 1;
    await this.save();
  };

  Asset.prototype.incrementViewCount = async function() {
    this.viewCount += 1;
    await this.save();
  };

  Asset.prototype.addVersion = async function(newFileName, newFilePath) {
    const version = {
      version: this.currentVersion + 1,
      fileName: newFileName,
      filePath: newFilePath,
      createdAt: new Date()
    };
    
    this.versions.push(version);
    this.currentVersion += 1;
    this.fileName = newFileName;
    this.filePath = newFilePath;
    await this.save();
  };

  Asset.prototype.softDelete = async function() {
    this.isDeleted = true;
    this.deletedAt = new Date();
    await this.save();
  };

  // Class methods
  Asset.findByOwner = function(ownerId, options = {}) {
    return this.findAll({
      where: { 
        ownerId,
        isDeleted: false 
      },
      ...options
    });
  };

  Asset.findByFolder = function(folderId, options = {}) {
    return this.findAll({
      where: { 
        folderId,
        isDeleted: false 
      },
      ...options
    });
  };

  Asset.searchAssets = function(ownerId, query, options = {}) {
    return this.findAll({
      where: {
        ownerId,
        isDeleted: false,
        [sequelize.Sequelize.Op.or]: [
          {
            originalName: {
              [sequelize.Sequelize.Op.iLike]: `%${query}%`
            }
          },
          {
            description: {
              [sequelize.Sequelize.Op.iLike]: `%${query}%`
            }
          },
          {
            tags: {
              [sequelize.Sequelize.Op.contains]: [query]
            }
          }
        ]
      },
      ...options
    });
  };

  Asset.getStorageStats = async function(ownerId) {
    const stats = await this.findOne({
      where: { ownerId, isDeleted: false },
      attributes: [
        [sequelize.fn('COUNT', sequelize.col('id')), 'totalFiles'],
        [sequelize.fn('SUM', sequelize.col('size')), 'totalSize']
      ]
    });

    return {
      totalFiles: parseInt(stats.dataValues.totalFiles) || 0,
      totalSize: parseInt(stats.dataValues.totalSize) || 0
    };
  };

  return Asset;
};
