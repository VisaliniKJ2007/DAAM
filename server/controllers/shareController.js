const { validationResult } = require('express-validator');
const { Permission, Asset, User, ActivityLog, Notification } = require('../models');
const { v4: uuidv4 } = require('uuid');

// Create share link
const createShareLink = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { 
      assetId, 
      sharedWithUser, 
      role = 'viewer', 
      expiryDays, 
      maxDownloads,
      password,
      allowDownload = true,
      allowPreview = true,
      notes
    } = req.body;

    // Verify asset ownership
    const asset = await Asset.findByPk(assetId);
    if (!asset || asset.ownerId !== req.user.id) {
      return res.status(404).json({ error: 'Asset not found or access denied' });
    }

    // Validate recipient user if provided
    let recipientUser = null;
    if (sharedWithUser) {
      recipientUser = await User.findByPk(sharedWithUser);
      if (!recipientUser) {
        return res.status(400).json({ error: 'Recipient user not found' });
      }
    }

    // Calculate expiry date
    let expiryDate = null;
    if (expiryDays) {
      expiryDate = new Date();
      expiryDate.setDate(expiryDate.getDate() + expiryDays);
    }

    // Generate unique share link
    const shareLink = await Permission.generateShareLink();

    // Create permission
    const permission = await Permission.create({
      assetId,
      sharedByUser: req.user.id,
      sharedWithUser: sharedWithUser || null,
      shareLink,
      role,
      expiryDate,
      maxDownloads: maxDownloads || null,
      password: password || null,
      allowDownload,
      allowPreview,
      notes: notes || null
    });

    // Send notification to recipient if user-specific share
    if (recipientUser) {
      await Notification.createShareNotification(
        recipientUser.id,
        assetId,
        req.user.name,
        asset.originalName
      );
    }

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'share',
      assetId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        shareLink,
        role,
        sharedWithUser: recipientUser ? recipientUser.email : 'public',
        expiryDate,
        maxDownloads
      }
    });

    res.status(201).json({
      message: 'Share link created successfully',
      permission: permission.toJSON()
    });
  } catch (error) {
    console.error('Create share link error:', error);
    res.status(500).json({ error: 'Failed to create share link' });
  }
};

// Access shared file via link
const accessSharedFile = async (req, res) => {
  try {
    const { link } = req.params;

    const permission = await Permission.findByShareLink(link, {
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
      ]
    });

    if (!permission) {
      return res.status(404).json({ error: 'Share link not found' });
    }

    // Check if permission is valid
    if (!permission.isValid()) {
      return res.status(403).json({ 
        error: 'Share link expired or inactive',
        reason: !permission.isActive ? 'inactive' : 'expired'
      });
    }

    // Check password protection
    if (permission.password) {
      const { password } = req.body;
      if (!password || password !== permission.password) {
        return res.status(401).json({ 
          error: 'Password required',
          isPasswordProtected: true
        });
      }
    }

    // Check preview permission
    if (!permission.allowPreview) {
      return res.status(403).json({ error: 'Preview not allowed for this share' });
    }

    // Increment view count (optional, for analytics)
    if (req.user) {
      await ActivityLog.logActivity({
        userId: req.user.id,
        action: 'view',
        assetId: permission.assetId,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        details: {
          shareLink: link,
          sharedVia: 'link'
        }
      });
    }

    res.json({
      asset: permission.asset,
      permission: {
        role: permission.role,
        allowDownload: permission.allowDownload,
        allowPreview: permission.allowPreview,
        expiryDate: permission.expiryDate,
        maxDownloads: permission.maxDownloads,
        downloadCount: permission.downloadCount
      },
      sharer: permission.sharer
    });
  } catch (error) {
    console.error('Access shared file error:', error);
    res.status(500).json({ error: 'Failed to access shared file' });
  }
};

// Download shared file
const downloadSharedFile = async (req, res) => {
  try {
    const { link } = req.params;

    const permission = await Permission.findByShareLink(link, {
      include: [
        {
          association: 'asset',
          include: [
            {
              association: 'owner',
              attributes: ['id', 'name', 'email']
            }
          ]
        }
      ]
    });

    if (!permission) {
      return res.status(404).json({ error: 'Share link not found' });
    }

    // Check if permission is valid
    if (!permission.isValid()) {
      return res.status(403).json({ 
        error: 'Share link expired or inactive',
        reason: !permission.isActive ? 'inactive' : 'expired'
      });
    }

    // Check password protection
    if (permission.password) {
      const { password } = req.body;
      if (!password || password !== permission.password) {
        return res.status(401).json({ error: 'Password required' });
      }
    }

    // Check download permission
    if (!permission.allowDownload) {
      return res.status(403).json({ error: 'Download not allowed for this share' });
    }

    const asset = permission.asset;

    // Check if file exists
    const fs = require('fs').promises;
    try {
      await fs.access(asset.filePath);
    } catch (error) {
      return res.status(404).json({ error: 'File not found on disk' });
    }

    // Increment download count
    await permission.incrementDownloadCount();

    // Log activity
    if (req.user) {
      await ActivityLog.logActivity({
        userId: req.user.id,
        action: 'download',
        assetId: asset.id,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        details: {
          shareLink: link,
          sharedVia: 'link'
        }
      });
    }

    // Send notification to owner
    if (req.user && asset.ownerId !== req.user.id) {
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
    console.error('Download shared file error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
};

// Get asset shares
const getAssetShares = async (req, res) => {
  try {
    const { assetId } = req.params;

    // Verify asset ownership
    const asset = await Asset.findByPk(assetId);
    if (!asset || asset.ownerId !== req.user.id) {
      return res.status(404).json({ error: 'Asset not found or access denied' });
    }

    const permissions = await Permission.findByAsset(assetId, {
      order: [['createdAt', 'DESC']]
    });

    res.json({ permissions });
  } catch (error) {
    console.error('Get asset shares error:', error);
    res.status(500).json({ error: 'Failed to get asset shares' });
  }
};

// Get user's received shares
const getReceivedShares = async (req, res) => {
  try {
    const permissions = await Permission.findActiveByUser(req.user.id, {
      order: [['createdAt', 'DESC']]
    });

    res.json({ permissions });
  } catch (error) {
    console.error('Get received shares error:', error);
    res.status(500).json({ error: 'Failed to get received shares' });
  }
};

// Update share permission
const updateShare = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { id } = req.params;
    const { role, expiryDays, maxDownloads, password, allowDownload, allowPreview, notes } = req.body;

    const permission = await Permission.findByPk(id, {
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'ownerId']
        }
      ]
    });

    if (!permission) {
      return res.status(404).json({ error: 'Share permission not found' });
    }

    // Verify ownership
    if (permission.asset.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Update permission
    const updates = {};
    if (role !== undefined) updates.role = role;
    if (expiryDays !== undefined) {
      if (expiryDays === null) {
        updates.expiryDate = null;
      } else {
        const newExpiry = new Date();
        newExpiry.setDate(newExpiry.getDate() + expiryDays);
        updates.expiryDate = newExpiry;
      }
    }
    if (maxDownloads !== undefined) updates.maxDownloads = maxDownloads;
    if (password !== undefined) updates.password = password;
    if (allowDownload !== undefined) updates.allowDownload = allowDownload;
    if (allowPreview !== undefined) updates.allowPreview = allowPreview;
    if (notes !== undefined) updates.notes = notes;

    await permission.update(updates);

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'permission_granted',
      assetId: permission.assetId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        shareId: permission.id,
        updatedFields: Object.keys(updates)
      }
    });

    res.json({
      message: 'Share permission updated successfully',
      permission: permission.toJSON()
    });
  } catch (error) {
    console.error('Update share error:', error);
    res.status(500).json({ error: 'Failed to update share' });
  }
};

// Revoke share
const revokeShare = async (req, res) => {
  try {
    const { id } = req.params;

    const permission = await Permission.findByPk(id, {
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'ownerId']
        }
      ]
    });

    if (!permission) {
      return res.status(404).json({ error: 'Share permission not found' });
    }

    // Verify ownership
    if (permission.asset.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await permission.revoke();

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'permission_revoked',
      assetId: permission.assetId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        shareId: permission.id,
        shareLink: permission.shareLink
      }
    });

    res.json({ message: 'Share permission revoked successfully' });
  } catch (error) {
    console.error('Revoke share error:', error);
    res.status(500).json({ error: 'Failed to revoke share' });
  }
};

// Extend share expiry
const extendShareExpiry = async (req, res) => {
  try {
    const { id } = req.params;
    const { days } = req.body;

    if (!days || days <= 0) {
      return res.status(400).json({ error: 'Invalid number of days' });
    }

    const permission = await Permission.findByPk(id, {
      include: [
        {
          association: 'asset',
          attributes: ['id', 'originalName', 'ownerId']
        }
      ]
    });

    if (!permission) {
      return res.status(404).json({ error: 'Share permission not found' });
    }

    // Verify ownership
    if (permission.asset.ownerId !== req.user.id) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await permission.extendExpiry(days);

    // Log activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'permission_granted',
      assetId: permission.assetId,
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: {
        shareId: permission.id,
        action: 'expiry_extended',
        days
      }
    });

    res.json({
      message: 'Share expiry extended successfully',
      permission: permission.toJSON()
    });
  } catch (error) {
    console.error('Extend share expiry error:', error);
    res.status(500).json({ error: 'Failed to extend share expiry' });
  }
};

module.exports = {
  createShareLink,
  accessSharedFile,
  downloadSharedFile,
  getAssetShares,
  getReceivedShares,
  updateShare,
  revokeShare,
  extendShareExpiry
};
