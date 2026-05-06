const { validationResult } = require('express-validator');
const path = require('path');
const fs = require('fs').promises;
const crypto = require('crypto');
const { Asset, Folder, User, ActivityLog, Notification } = require('../models');

// Upload file
const uploadFile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const { folderId, description, tags } = req.body;
    const file = req.file;

    // Check user storage limit
    const user = await User.findByPk(req.user.id);
    const newTotalSize = user.storageUsed + file.size;
    
    if (newTotalSize > user.storageLimit) {
      // Delete uploaded file
      await fs.unlink(file.path);
      return res.status(400).json({ 
        error: 'Storage limit exceeded',
        currentUsage: user.storageUsed,
        limit: user.storageLimit
      });
    }

    // Validate folder if provided
    if (folderId) {
      const folder = await Folder.findByPk(folderId);
      if (!folder || folder.ownerId !== req.user.id) {
        await fs.unlink(file.path);
        return res.status(400).json({ error: 'Invalid folder' });
      }
    }

    // Generate file checksum
    const fileBuffer = await fs.readFile(file.path);
    const checksum = crypto.createHash('sha256').update(fileBuffer).digest('hex');

    // Check for duplicate files
    const existingAsset = await Asset.findOne({
      where: {
        ownerId: req.user.id,
        checksum,
        isDeleted: false
      }
    });

    if (existingAsset) {
      await fs.unlink(file.path);
      return res.status(400).json({ 
        error: 'File already exists',
        existingFile: existingAsset.toJSON()
      });
    }

    // Create asset record
    const asset = await Asset.create({
      ownerId: req.user.id,
      fileName: file.filename,
      originalName: file.originalname,
      filePath: file.path,
      fileType: path.extname(file.originalname).toLowerCase().substring(1),
      mimeType: file.mimetype,
      size: file.size,
      folderId: folderId || null,
      description: description || null,
      tags: tags ? JSON.parse(tags) : [],
      checksum
    });

    // Update user storage usage
    user.storageUsed = newTotalSize;
    await user.save();

    // Update folder stats if applicable
    if (folderId) {
      const folder = await Folder.findByPk(folderId);
      await folder.updateStats();
    }

    // Generate AI-like tags based on file type and name
    const autoTags = generateAutoTags(file.originalname, file.mimetype);
    if (autoTags.length > 0) {
      asset.tags = [...new Set([...asset.tags, ...autoTags])];
      await asset.save();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'upload',
      assetId: asset.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        fileName: asset.originalName,
        fileSize: asset.size,
        fileType: asset.fileType
      }
    });

    // Check storage quota and send warning if needed
    const usagePercentage = (user.storageUsed / user.storageLimit) * 100;
    if (usagePercentage > 80) {
      await Notification.createQuotaWarningNotification(
        user.id,
        Math.round(usagePercentage)
      );
    }

    res.status(201).json({
      message: 'File uploaded successfully',
      asset: asset.toJSON()
    });
  } catch (error) {
    console.error('Upload error:', error);
    
    // Clean up uploaded file if error occurs
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (cleanupError) {
        console.error('Cleanup error:', cleanupError);
      }
    }
    
    res.status(500).json({ error: 'Upload failed' });
  }
};

// Get all assets for user
const getAssets = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20, 
      folderId, 
      fileType, 
      search, 
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;
    
    const offset = (page - 1) * limit;

    const whereClause = {
      ownerId: req.user.id,
      isDeleted: false
    };

    if (folderId) {
      whereClause.folderId = folderId;
    }

    if (fileType) {
      whereClause.fileType = fileType;
    }

    if (search) {
      const { Asset } = require('../models');
      const searchResults = await Asset.searchAssets(req.user.id, search, {
        limit: parseInt(limit),
        offset: parseInt(offset),
        include: [
          {
            association: 'folder',
            attributes: ['id', 'name']
          }
        ],
        order: [[sortBy, sortOrder.toUpperCase()]]
      });

      const totalCount = await Asset.count({
        where: {
          ownerId: req.user.id,
          isDeleted: false,
          [require('../models').sequelize.Sequelize.Op.or]: [
            {
              originalName: {
                [require('../models').sequelize.Sequelize.Op.iLike]: `%${search}%`
              }
            },
            {
              description: {
                [require('../models').sequelize.Sequelize.Op.iLike]: `%${search}%`
              }
            },
            {
              tags: {
                [require('../models').sequelize.Sequelize.Op.contains]: [search]
              }
            }
          ]
        }
      });

      return res.json({
        assets: searchResults,
        pagination: {
          total: totalCount,
          page: parseInt(page),
          limit: parseInt(limit),
          pages: Math.ceil(totalCount / limit)
        }
      });
    }

    const { count, rows: assets } = await Asset.findAndCountAll({
      where: whereClause,
      include: [
        {
          association: 'folder',
          attributes: ['id', 'name'],
          required: false
        }
      ],
      order: [[sortBy, sortOrder.toUpperCase()]],
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      assets,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get assets error:', error);
    res.status(500).json({ error: 'Failed to get assets' });
  }
};

// Get single asset
const getAsset = async (req, res) => {
  try {
    const asset = req.asset; // From middleware

    // Increment view count
    await asset.incrementViewCount();

    // Log view activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'view',
      assetId: asset.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        fileName: asset.originalName
      }
    });

    res.json(asset);
  } catch (error) {
    console.error('Get asset error:', error);
    res.status(500).json({ error: 'Failed to get asset' });
  }
};

// Update asset metadata
const updateAsset = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const asset = req.asset; // From middleware
    const { originalName, description, tags, folderId } = req.body;

    // Validate new folder if provided
    if (folderId && folderId !== asset.folderId) {
      const folder = await Folder.findByPk(folderId);
      if (!folder || folder.ownerId !== req.user.id) {
        return res.status(400).json({ error: 'Invalid folder' });
      }
    }

    // Update asset
    const updates = {};
    if (originalName !== undefined) updates.originalName = originalName;
    if (description !== undefined) updates.description = description;
    if (tags !== undefined) updates.tags = Array.isArray(tags) ? tags : JSON.parse(tags);
    if (folderId !== undefined) updates.folderId = folderId;

    await asset.update(updates);

    // Update folder stats
    if (asset.folderId) {
      const oldFolder = await Folder.findByPk(asset.folderId);
      if (oldFolder) await oldFolder.updateStats();
    }
    if (updates.folderId && updates.folderId !== asset.folderId) {
      const newFolder = await Folder.findByPk(updates.folderId);
      if (newFolder) await newFolder.updateStats();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'update',
      assetId: asset.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        updatedFields: Object.keys(updates)
      }
    });

    res.json({
      message: 'Asset updated successfully',
      asset: asset.toJSON()
    });
  } catch (error) {
    console.error('Update asset error:', error);
    res.status(500).json({ error: 'Failed to update asset' });
  }
};

// Delete asset
const deleteAsset = async (req, res) => {
  try {
    const asset = req.asset; // From middleware

    // Soft delete
    await asset.softDelete();

    // Update user storage usage
    const user = await User.findByPk(req.user.id);
    user.storageUsed = Math.max(0, user.storageUsed - asset.size);
    await user.save();

    // Update folder stats
    if (asset.folderId) {
      const folder = await Folder.findByPk(asset.folderId);
      if (folder) await folder.updateStats();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'delete',
      assetId: asset.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        fileName: asset.originalName,
        fileSize: asset.size
      }
    });

    res.json({ message: 'Asset deleted successfully' });
  } catch (error) {
    console.error('Delete asset error:', error);
    res.status(500).json({ error: 'Failed to delete asset' });
  }
};

// Download asset
const downloadAsset = async (req, res) => {
  try {
    const asset = req.asset; // From middleware

    // Check if file exists
    try {
      await fs.access(asset.filePath);
    } catch (error) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    // Increment download count
    await asset.incrementDownloadCount();

    // Log download activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'download',
      assetId: asset.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        fileName: asset.originalName,
        fileSize: asset.size
      }
    });

    // Send notification to owner if downloader is not the owner
    if (asset.ownerId !== req.user.id) {
      await Notification.createDownloadNotification(
        asset.ownerId,
        asset.id,
        asset.originalName,
        req.user.name
      );
    }

    // Send file
    res.setHeader('Content-Disposition', `attachment; filename="${asset.originalName}"`);
    res.setHeader('Content-Type', asset.mimeType);
    
    const fileStream = require('fs').createReadStream(asset.filePath);
    fileStream.pipe(res);
  } catch (error) {
    console.error('Download asset error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
};

// Upload new version
const uploadVersion = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const asset = req.asset; // From middleware
    const file = req.file;

    // Check user storage limit
    const user = await User.findByPk(req.user.id);
    const sizeDifference = file.size - asset.size;
    const newTotalSize = user.storageUsed + sizeDifference;
    
    if (newTotalSize > user.storageLimit) {
      await fs.unlink(file.path);
      return res.status(400).json({ 
        error: 'Storage limit exceeded',
        currentUsage: user.storageUsed,
        limit: user.storageLimit
      });
    }

    // Add new version
    await asset.addVersion(file.filename, file.path);

    // Update user storage usage
    user.storageUsed = newTotalSize;
    await user.save();

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'update',
      assetId: asset.id,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        action: 'version_upload',
        newVersion: asset.currentVersion,
        fileName: asset.originalName
      }
    });

    res.json({
      message: 'New version uploaded successfully',
      asset: asset.toJSON()
    });
  } catch (error) {
    console.error('Upload version error:', error);
    
    if (req.file) {
      try {
        await fs.unlink(req.file.path);
      } catch (cleanupError) {
        console.error('Cleanup error:', cleanupError);
      }
    }
    
    res.status(500).json({ error: 'Version upload failed' });
  }
};

// Get asset statistics
const getAssetStats = async (req, res) => {
  try {
    const stats = await Asset.getStorageStats(req.user.id);
    
    // Get file type breakdown
    const fileTypeStats = await Asset.findAll({
      where: {
        ownerId: req.user.id,
        isDeleted: false
      },
      attributes: [
        'fileType',
        [require('../models').sequelize.fn('COUNT', require('../models').sequelize.col('id')), 'count'],
        [require('../models').sequelize.fn('SUM', require('../models').sequelize.col('size')), 'totalSize']
      ],
      group: ['fileType'],
      raw: true
    });

    // Get recent activity
    const recentActivity = await ActivityLog.findAll({
      where: {
        userId: req.user.id,
        action: ['upload', 'download', 'delete'],
        assetId: { [require('../models').sequelize.Op.ne]: null }
      },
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

    res.json({
      overview: stats,
      fileTypeBreakdown: fileTypeStats,
      recentActivity
    });
  } catch (error) {
    console.error('Get asset stats error:', error);
    res.status(500).json({ error: 'Failed to get asset statistics' });
  }
};

// Helper function to generate auto-tags
function generateAutoTags(fileName, mimeType) {
  const tags = [];
  const name = fileName.toLowerCase();
  
  // File type tags
  if (mimeType.startsWith('image/')) {
    tags.push('image');
    if (mimeType.includes('png')) tags.push('png');
    if (mimeType.includes('jpeg') || mimeType.includes('jpg')) tags.push('jpg');
    if (mimeType.includes('gif')) tags.push('gif');
    if (mimeType.includes('svg')) tags.push('svg');
  }
  
  if (mimeType.startsWith('video/')) {
    tags.push('video');
    if (mimeType.includes('mp4')) tags.push('mp4');
    if (mimeType.includes('avi')) tags.push('avi');
    if (mimeType.includes('mov')) tags.push('mov');
  }
  
  if (mimeType.startsWith('audio/')) {
    tags.push('audio');
    if (mimeType.includes('mp3')) tags.push('mp3');
    if (mimeType.includes('wav')) tags.push('wav');
  }
  
  if (mimeType.includes('pdf')) tags.push('pdf');
  if (mimeType.includes('document') || mimeType.includes('word')) tags.push('document');
  if (mimeType.includes('spreadsheet') || mimeType.includes('excel')) tags.push('spreadsheet');
  if (mimeType.includes('presentation') || mimeType.includes('powerpoint')) tags.push('presentation');
  
  // Name-based tags
  if (name.includes('contract')) tags.push('contract');
  if (name.includes('invoice')) tags.push('invoice');
  if (name.includes('receipt')) tags.push('receipt');
  if (name.includes('report')) tags.push('report');
  if (name.includes('proposal')) tags.push('proposal');
  if (name.includes('meeting')) tags.push('meeting');
  if (name.includes('project')) tags.push('project');
  
  return [...new Set(tags)];
}

module.exports = {
  uploadFile,
  getAssets,
  getAsset,
  updateAsset,
  deleteAsset,
  downloadAsset,
  uploadVersion,
  getAssetStats
};
