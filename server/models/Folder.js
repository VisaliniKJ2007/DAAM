const { DataTypes } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  const Folder = sequelize.define('Folder', {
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
    name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [1, 255],
        notEmpty: true
      }
    },
    parentFolderId: {
      type: DataTypes.UUID,
      allowNull: true,
      references: {
        model: 'folders',
        key: 'id'
      }
    },
    color: {
      type: DataTypes.STRING,
      defaultValue: '#3B82F6',
      validate: {
        is: /^#[0-9A-F]{6}$/i
      }
    },
    assetCount: {
      type: DataTypes.INTEGER,
      defaultValue: 0
    },
    totalSize: {
      type: DataTypes.BIGINT,
      defaultValue: 0
    },
    isDeleted: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    },
    deletedAt: {
      type: DataTypes.DATE
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    isPublic: {
      type: DataTypes.BOOLEAN,
      defaultValue: false
    }
  }, {
    tableName: 'folders',
    timestamps: true,
    paranoid: true,
    indexes: [
      {
        fields: ['ownerId']
      },
      {
        fields: ['parentFolderId']
      },
      {
        fields: ['name']
      }
    ]
  });

  // Instance methods
  Folder.prototype.updateAssetCount = async function() {
    const Asset = sequelize.models.Asset;
    const count = await Asset.count({
      where: { 
        folderId: this.id,
        isDeleted: false 
      }
    });
    this.assetCount = count;
    await this.save();
  };

  Folder.prototype.updateTotalSize = async function() {
    const Asset = sequelize.models.Asset;
    const totalSize = await Asset.sum('size', {
      where: { 
        folderId: this.id,
        isDeleted: false 
      }
    });
    this.totalSize = totalSize || 0;
    await this.save();
  };

  Folder.prototype.updateStats = async function() {
    await this.updateAssetCount();
    await this.updateTotalSize();
  };

  Folder.prototype.softDelete = async function() {
    this.isDeleted = true;
    this.deletedAt = new Date();
    await this.save();
  };

  Folder.prototype.getPath = async function() {
    const path = [this.name];
    let currentFolder = this;
    
    while (currentFolder.parentFolderId) {
      currentFolder = await Folder.findByPk(currentFolder.parentFolderId);
      if (!currentFolder) break;
      path.unshift(currentFolder.name);
    }
    
    return path.join('/');
  };

  Folder.prototype.getHierarchy = async function() {
    const Asset = sequelize.models.Asset;
    const subfolders = await Folder.findAll({
      where: { 
        parentFolderId: this.id,
        isDeleted: false 
      }
    });

    const assets = await Asset.findAll({
      where: { 
        folderId: this.id,
        isDeleted: false 
      }
    });

    const result = {
      folder: this,
      subfolders: await Promise.all(
        subfolders.map(folder => folder.getHierarchy())
      ),
      assets
    };

    return result;
  };

  // Class methods
  Folder.findByOwner = function(ownerId, options = {}) {
    return this.findAll({
      where: { 
        ownerId,
        isDeleted: false 
      },
      ...options
    });
  };

  Folder.findRootFolders = function(ownerId) {
    return this.findAll({
      where: { 
        ownerId,
        parentFolderId: null,
        isDeleted: false 
      },
      order: [['name', 'ASC']]
    });
  };

  Folder.searchFolders = function(ownerId, query, options = {}) {
    return this.findAll({
      where: {
        ownerId,
        isDeleted: false,
        [sequelize.Sequelize.Op.or]: [
          {
            name: {
              [sequelize.Sequelize.Op.iLike]: `%${query}%`
            }
          },
          {
            description: {
              [sequelize.Sequelize.Op.iLike]: `%${query}%`
            }
          }
        ]
      },
      ...options
    });
  };

  Folder.validateFolderName = async function(ownerId, name, parentFolderId = null, excludeId = null) {
    const whereClause = {
      ownerId,
      name,
      parentFolderId,
      isDeleted: false
    };

    if (excludeId) {
      whereClause.id = { [sequelize.Sequelize.Op.ne]: excludeId };
    }

    const existingFolder = await this.findOne({ where: whereClause });
    return !existingFolder;
  };

  return Folder;
};
