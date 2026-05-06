const { validationResult } = require('express-validator');
const { Folder, Asset, ActivityLog } = require('../models');

// Create folder
const createFolder = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { name, parentFolderId, color, description } = req.body;

    // Validate parent folder if provided
    if (parentFolderId) {
      const parentFolder = await Folder.findByPk(parentFolderId);
      if (!parentFolder || parentFolder.ownerId !== req.user.id) {
        return res.status(400).json({ error: 'Invalid parent folder' });
      }
    }

    // Check for duplicate folder name in the same parent
    const isNameValid = await Folder.validateFolderName(
      req.user.id, 
      name, 
      parentFolderId
    );

    if (!isNameValid) {
      return res.status(400).json({ error: 'Folder name already exists in this location' });
    }

    // Create folder
    const folder = await Folder.create({
      ownerId: req.user.id,
      name,
      parentFolderId: parentFolderId || null,
      color: color || '#3B82F6',
      description: description || null
    });

    // Update parent folder stats
    if (parentFolderId) {
      const parentFolder = await Folder.findByPk(parentFolderId);
      await parentFolder.updateStats();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'create_folder',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        folderName: folder.name,
        parentFolderId
      }
    });

    res.status(201).json({
      message: 'Folder created successfully',
      folder: folder.toJSON()
    });
  } catch (error) {
    console.error('Create folder error:', error);
    res.status(500).json({ error: 'Failed to create folder' });
  }
};

// Get all folders for user
const getFolders = async (req, res) => {
  try {
    const { parentFolderId, search } = req.query;

    let folders;
    
    if (search) {
      folders = await Folder.searchFolders(req.user.id, search, {
        include: [
          {
            association: 'parentFolder',
            attributes: ['id', 'name'],
            required: false
          }
        ],
        order: [['name', 'ASC']]
      });
    } else {
      const whereClause = { ownerId: req.user.id };
      
      if (parentFolderId !== undefined) {
        whereClause.parentFolderId = parentFolderId === 'null' ? null : parentFolderId;
      }

      folders = await Folder.findAll({
        where: whereClause,
        include: [
          {
            association: 'parentFolder',
            attributes: ['id', 'name'],
            required: false
          },
          {
            association: 'subfolders',
            attributes: ['id'],
            required: false
          }
        ],
        order: [['name', 'ASC']]
      });
    }

    res.json({ folders });
  } catch (error) {
    console.error('Get folders error:', error);
    res.status(500).json({ error: 'Failed to get folders' });
  }
};

// Get single folder
const getFolder = async (req, res) => {
  try {
    const folder = req.folder; // From middleware

    // Get folder contents
    const [subfolders, assets] = await Promise.all([
      Folder.findAll({
        where: { 
          parentFolderId: folder.id,
          isDeleted: false 
        },
        order: [['name', 'ASC']]
      }),
      Asset.findAll({
        where: { 
          folderId: folder.id,
          isDeleted: false 
        },
        order: [['originalName', 'ASC']]
      })
    ]);

    const folderWithContents = {
      ...folder.toJSON(),
      subfolders,
      assets
    };

    res.json(folderWithContents);
  } catch (error) {
    console.error('Get folder error:', error);
    res.status(500).json({ error: 'Failed to get folder' });
  }
};

// Update folder
const updateFolder = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const folder = req.folder; // From middleware
    const { name, color, description, parentFolderId } = req.body;

    // Validate new parent folder if provided
    if (parentFolderId !== undefined && parentFolderId !== folder.parentFolderId) {
      if (parentFolderId) {
        const newParentFolder = await Folder.findByPk(parentFolderId);
        if (!newParentFolder || newParentFolder.ownerId !== req.user.id) {
          return res.status(400).json({ error: 'Invalid parent folder' });
        }
        
        // Prevent circular reference
        if (parentFolderId === folder.id) {
          return res.status(400).json({ error: 'Cannot set folder as its own parent' });
        }
      }
    }

    // Check for duplicate name if changing name or parent
    if (name || parentFolderId !== undefined) {
      const newName = name || folder.name;
      const newParentId = parentFolderId !== undefined ? parentFolderId : folder.parentFolderId;
      
      const isNameValid = await Folder.validateFolderName(
        req.user.id,
        newName,
        newParentId,
        folder.id
      );

      if (!isNameValid) {
        return res.status(400).json({ error: 'Folder name already exists in this location' });
      }
    }

    // Update folder
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (color !== undefined) updates.color = color;
    if (description !== undefined) updates.description = description;
    if (parentFolderId !== undefined) updates.parentFolderId = parentFolderId;

    const oldParentId = folder.parentFolderId;
    await folder.update(updates);

    // Update parent folder stats
    if (oldParentId && oldParentId !== folder.parentFolderId) {
      const oldParent = await Folder.findByPk(oldParentId);
      if (oldParent) await oldParent.updateStats();
    }
    if (folder.parentFolderId && folder.parentFolderId !== oldParentId) {
      const newParent = await Folder.findByPk(folder.parentFolderId);
      if (newParent) await newParent.updateStats();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'update',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        folderName: folder.name,
        updatedFields: Object.keys(updates)
      }
    });

    res.json({
      message: 'Folder updated successfully',
      folder: folder.toJSON()
    });
  } catch (error) {
    console.error('Update folder error:', error);
    res.status(500).json({ error: 'Failed to update folder' });
  }
};

// Delete folder
const deleteFolder = async (req, res) => {
  try {
    const folder = req.folder; // From middleware

    // Check if folder contains assets
    const assetCount = await Asset.count({
      where: { 
        folderId: folder.id,
        isDeleted: false 
      }
    });

    if (assetCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete folder containing assets',
        assetCount
      });
    }

    // Check if folder has subfolders
    const subfolderCount = await Folder.count({
      where: { 
        parentFolderId: folder.id,
        isDeleted: false 
      }
    });

    if (subfolderCount > 0) {
      return res.status(400).json({ 
        error: 'Cannot delete folder containing subfolders',
        subfolderCount
      });
    }

    // Soft delete folder
    await folder.softDelete();

    // Update parent folder stats
    if (folder.parentFolderId) {
      const parentFolder = await Folder.findByPk(folder.parentFolderId);
      if (parentFolder) await parentFolder.updateStats();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'delete_folder',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        folderName: folder.name
      }
    });

    res.json({ message: 'Folder deleted successfully' });
  } catch (error) {
    console.error('Delete folder error:', error);
    res.status(500).json({ error: 'Failed to delete folder' });
  }
};

// Move assets to folder
const moveAssets = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { assetIds, targetFolderId } = req.body;

    // Validate target folder
    if (targetFolderId) {
      const targetFolder = await Folder.findByPk(targetFolderId);
      if (!targetFolder || targetFolder.ownerId !== req.user.id) {
        return res.status(400).json({ error: 'Invalid target folder' });
      }
    }

    // Get assets to move
    const assets = await Asset.findAll({
      where: {
        id: assetIds,
        ownerId: req.user.id,
        isDeleted: false
      }
    });

    if (assets.length === 0) {
      return res.status(404).json({ error: 'No valid assets found' });
    }

    // Track old folder IDs for stats update
    const oldFolderIds = [...new Set(assets.map(asset => asset.folderId).filter(Boolean))];

    // Move assets
    await Asset.update(
      { folderId: targetFolderId || null },
      {
        where: {
          id: assetIds,
          ownerId: req.user.id
        }
      }
    );

    // Update folder stats
    const allFolderIds = [...new Set([...oldFolderIds, ...(targetFolderId ? [targetFolderId] : [])])];
    for (const folderId of allFolderIds) {
      const folder = await Folder.findByPk(folderId);
      if (folder) await folder.updateStats();
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'move',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        assetCount: assets.length,
        targetFolderId,
        assetNames: assets.map(asset => asset.originalName)
      }
    });

    res.json({
      message: 'Assets moved successfully',
      movedCount: assets.length
    });
  } catch (error) {
    console.error('Move assets error:', error);
    res.status(500).json({ error: 'Failed to move assets' });
  }
};

// Get folder hierarchy
const getFolderHierarchy = async (req, res) => {
  try {
    const rootFolders = await Folder.findRootFolders(req.user.id);
    
    const hierarchy = await Promise.all(
      rootFolders.map(folder => folder.getHierarchy())
    );

    res.json({ hierarchy });
  } catch (error) {
    console.error('Get folder hierarchy error:', error);
    res.status(500).json({ error: 'Failed to get folder hierarchy' });
  }
};

// Get folder path
const getFolderPath = async (req, res) => {
  try {
    const folder = req.folder; // From middleware
    const path = await folder.getPath();
    
    res.json({ path });
  } catch (error) {
    console.error('Get folder path error:', error);
    res.status(500).json({ error: 'Failed to get folder path' });
  }
};

module.exports = {
  createFolder,
  getFolders,
  getFolder,
  updateFolder,
  deleteFolder,
  moveAssets,
  getFolderHierarchy,
  getFolderPath
};
