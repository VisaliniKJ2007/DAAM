const { validationResult } = require('express-validator');
const { User, ActivityLog } = require('../models');
const { generateToken } = require('../middleware/auth');

// Register new user
const register = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { name, email, password } = req.body;

    // Check if user already exists
    const existingUser = await User.findByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists with this email' });
    }

    // Create new user
    const user = await User.create({
      name,
      email,
      password
    });

    // Log registration activity
    await ActivityLog.logActivity({
      userId: user.id,
      action: 'register',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: { email: user.email }
    });

    // Generate token
    const token = generateToken(user.id);

    res.status(201).json({
      message: 'User registered successfully',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// Login user
const login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { email, password } = req.body;

    // Find user by email
    const user = await User.findByEmail(email);
    if (!user) {
      await ActivityLog.logActivity({
        userId: null,
        action: 'login',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        errorMessage: 'User not found',
        details: { email }
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if user is active
    if (!user.isActive) {
      await ActivityLog.logActivity({
        userId: user.id,
        action: 'login',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        errorMessage: 'Account inactive',
        details: { email }
      });
      return res.status(401).json({ error: 'Account is inactive' });
    }

    // Validate password
    const isValidPassword = await user.validatePassword(password);
    if (!isValidPassword) {
      await ActivityLog.logActivity({
        userId: user.id,
        action: 'login',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        errorMessage: 'Invalid password',
        details: { email }
      });
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    // Log successful login
    await ActivityLog.logActivity({
      userId: user.id,
      action: 'login',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: { email }
    });

    // Generate token
    const token = generateToken(user.id);

    res.json({
      message: 'Login successful',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
};

// Get user profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id, {
      attributes: { exclude: ['password'] }
    });

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Get user statistics
    const { Asset, Folder } = require('../models');
    
    const [assetStats, folderCount] = await Promise.all([
      Asset.getStorageStats(user.id),
      Folder.count({ where: { ownerId: user.id, isDeleted: false } })
    ]);

    const profile = {
      ...user.toJSON(),
      statistics: {
        totalFiles: assetStats.totalFiles,
        totalSize: assetStats.totalSize,
        totalFolders: folderCount,
        storageUsed: user.storageUsed,
        storageLimit: user.storageLimit,
        storagePercentage: Math.round((user.storageUsed / user.storageLimit) * 100)
      }
    };

    res.json(profile);
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ error: 'Failed to get profile' });
  }
};

// Update user profile
const updateProfile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { name, emailNotifications, inAppNotifications } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Update fields
    if (name) user.name = name;
    if (emailNotifications !== undefined) user.emailNotifications = emailNotifications;
    if (inAppNotifications !== undefined) user.inAppNotifications = inAppNotifications;

    await user.save();

    // Log profile update
    await ActivityLog.logActivity({
      userId: user.id,
      action: 'profile_update',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: { updatedFields: Object.keys(req.body) }
    });

    res.json({
      message: 'Profile updated successfully',
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({ error: 'Failed to update profile' });
  }
};

// Change password
const changePassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { currentPassword, newPassword } = req.body;
    const user = await User.findByPk(req.user.id);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }

    // Validate current password
    const isValidPassword = await user.validatePassword(currentPassword);
    if (!isValidPassword) {
      await ActivityLog.logActivity({
        userId: user.id,
        action: 'password_change',
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        success: false,
        errorMessage: 'Current password incorrect'
      });
      return res.status(400).json({ error: 'Current password is incorrect' });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Log password change
    await ActivityLog.logActivity({
      userId: user.id,
      action: 'password_change',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      details: { timestamp: new Date() }
    });

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);
    res.status(500).json({ error: 'Failed to change password' });
  }
};

// Logout user
const logout = async (req, res) => {
  try {
    // Log logout activity
    await ActivityLog.logActivity({
      userId: req.user.id,
      action: 'logout',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent')
    });

    // In a stateless JWT implementation, we don't need to do anything server-side
    // The client should discard the token
    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
};

// Refresh token
const refreshToken = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid user' });
    }

    // Generate new token
    const token = generateToken(user.id);

    res.json({
      message: 'Token refreshed successfully',
      token,
      user: user.toJSON()
    });
  } catch (error) {
    console.error('Refresh token error:', error);
    res.status(500).json({ error: 'Failed to refresh token' });
  }
};

// Get user activity
const getUserActivity = async (req, res) => {
  try {
    const { page = 1, limit = 20, action } = req.query;
    const offset = (page - 1) * limit;

    const whereClause = { userId: req.user.id };
    if (action) {
      whereClause.action = action;
    }

    const { count, rows: activities } = await ActivityLog.findAndCountAll({
      where: whereClause,
      include: [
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
      activities,
      pagination: {
        total: count,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(count / limit)
      }
    });
  } catch (error) {
    console.error('Get user activity error:', error);
    res.status(500).json({ error: 'Failed to get user activity' });
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
  logout,
  refreshToken,
  getUserActivity
};
