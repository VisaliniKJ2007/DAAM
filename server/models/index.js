require('dotenv').config();
const { Sequelize, DataTypes } = require('sequelize');

const sequelize = new Sequelize(process.env.POSTGRES_URL, {
  dialect: 'postgres',
  logging: process.env.NODE_ENV === 'development' ? console.log : false,
  pool: {
    max: 10,
    min: 0,
    acquire: 30000,
    idle: 10000
  }
});

// Import models
const User = require('./User')(sequelize, DataTypes);
const Asset = require('./Asset')(sequelize, DataTypes);
const Folder = require('./Folder')(sequelize, DataTypes);
const Permission = require('./Permission')(sequelize, DataTypes);
const ActivityLog = require('./ActivityLog')(sequelize, DataTypes);
const Notification = require('./Notification')(sequelize, DataTypes);

// Setup associations
User.hasMany(Asset, { foreignKey: 'ownerId', as: 'assets' });
Asset.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

User.hasMany(Folder, { foreignKey: 'ownerId', as: 'folders' });
Folder.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });

Folder.hasMany(Folder, { foreignKey: 'parentFolderId', as: 'subfolders' });
Folder.belongsTo(Folder, { foreignKey: 'parentFolderId', as: 'parentFolder' });

Folder.hasMany(Asset, { foreignKey: 'folderId', as: 'assets' });
Asset.belongsTo(Folder, { foreignKey: 'folderId', as: 'folder' });

Asset.hasMany(Permission, { foreignKey: 'assetId', as: 'permissions' });
Permission.belongsTo(Asset, { foreignKey: 'assetId', as: 'asset' });

User.hasMany(Permission, { foreignKey: 'sharedByUser', as: 'sharedPermissions' });
Permission.belongsTo(User, { foreignKey: 'sharedByUser', as: 'sharer' });

User.hasMany(Permission, { foreignKey: 'sharedWithUser', as: 'receivedPermissions' });
Permission.belongsTo(User, { foreignKey: 'sharedWithUser', as: 'recipient' });

User.hasMany(ActivityLog, { foreignKey: 'userId', as: 'activityLogs' });
ActivityLog.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Asset.hasMany(ActivityLog, { foreignKey: 'assetId', as: 'activityLogs' });
ActivityLog.belongsTo(Asset, { foreignKey: 'assetId', as: 'asset' });

User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });

Asset.hasMany(Notification, { foreignKey: 'assetId', as: 'notifications' });
Notification.belongsTo(Asset, { foreignKey: 'assetId', as: 'asset' });

module.exports = {
  sequelize,
  User,
  Asset,
  Folder,
  Permission,
  ActivityLog,
  Notification
};
