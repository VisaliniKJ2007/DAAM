const jwt = require('jsonwebtoken');
const { User } = require('../models');

// JWT Authentication Middleware
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
      return res.status(401).json({ error: 'Access token required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or inactive user' });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ error: 'Invalid token' });
    }
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired' });
    }
    return res.status(500).json({ error: 'Authentication error' });
  }
};

// Role-based Authorization Middleware
const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        error: 'Access denied',
        message: `Required roles: ${roles.join(', ')}`
      });
    }

    next();
  };
};

// Resource Ownership Middleware
const checkOwnership = (resourceModel, resourceIdParam = 'id', ownerField = 'ownerId') => {
  return async (req, res, next) => {
    try {
      const resourceId = req.params[resourceIdParam];
      
      if (!resourceId) {
        return res.status(400).json({ error: 'Resource ID required' });
      }

      const resource = await resourceModel.findByPk(resourceId);
      
      if (!resource) {
        return res.status(404).json({ error: 'Resource not found' });
      }

      // Admin can access everything
      if (req.user.role === 'admin') {
        req.resource = resource;
        return next();
      }

      // Check ownership
      if (resource[ownerField] !== req.user.id) {
        return res.status(403).json({ error: 'Access denied: Not the owner' });
      }

      req.resource = resource;
      next();
    } catch (error) {
      console.error('Ownership check error:', error);
      return res.status(500).json({ error: 'Authorization error' });
    }
  };
};

// Asset Access Middleware (checks ownership and permissions)
const checkAssetAccess = async (req, res, next) => {
  try {
    const assetId = req.params.id || req.params.assetId;
    
    if (!assetId) {
      return res.status(400).json({ error: 'Asset ID required' });
    }

    const { Asset, Permission } = require('../models');
    const asset = await Asset.findByPk(assetId, {
      include: [
        {
          model: Permission,
          as: 'permissions',
          where: {
            sharedWithUser: req.user.id,
            isActive: true
          },
          required: false
        }
      ]
    });

    if (!asset) {
      return res.status(404).json({ error: 'Asset not found' });
    }

    // Admin can access everything
    if (req.user.role === 'admin') {
      req.asset = asset;
      return next();
    }

    // Owner can access their own assets
    if (asset.ownerId === req.user.id) {
      req.asset = asset;
      return next();
    }

    // Check if user has permission
    const hasPermission = asset.permissions && asset.permissions.length > 0;
    if (!hasPermission) {
      return res.status(403).json({ error: 'Access denied: No permission' });
    }

    req.asset = asset;
    req.permission = asset.permissions[0]; // Use the first active permission
    next();
  } catch (error) {
    console.error('Asset access check error:', error);
    return res.status(500).json({ error: 'Authorization error' });
  }
};

// Folder Access Middleware
const checkFolderAccess = async (req, res, next) => {
  try {
    const folderId = req.params.id || req.params.folderId;
    
    if (!folderId) {
      return res.status(400).json({ error: 'Folder ID required' });
    }

    const { Folder } = require('../models');
    const folder = await Folder.findByPk(folderId);

    if (!folder) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    // Admin can access everything
    if (req.user.role === 'admin') {
      req.folder = folder;
      return next();
    }

    // Owner can access their own folders
    if (folder.ownerId === req.user.id) {
      req.folder = folder;
      return next();
    }

    return res.status(403).json({ error: 'Access denied: Not the owner' });
  } catch (error) {
    console.error('Folder access check error:', error);
    return res.status(500).json({ error: 'Authorization error' });
  }
};

// Optional Authentication (doesn't fail if no token)
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader && authHeader.split(' ')[1];

    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findByPk(decoded.userId);
      
      if (user && user.isActive) {
        req.user = user;
      }
    }

    next();
  } catch (error) {
    // Ignore errors for optional auth
    next();
  }
};

// Generate JWT Token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Verify Token (for internal use)
const verifyToken = (token) => {
  return jwt.verify(token, process.env.JWT_SECRET);
};

// Refresh Token (optional implementation)
const refreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    
    if (!refreshToken) {
      return res.status(401).json({ error: 'Refresh token required' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await User.findByPk(decoded.userId);

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid refresh token' });
    }

    const newAccessToken = generateToken(user.id);
    
    res.json({
      accessToken: newAccessToken,
      user: user.toJSON()
    });
  } catch (error) {
    return res.status(401).json({ error: 'Invalid refresh token' });
  }
};

module.exports = {
  authenticateToken,
  authorizeRoles,
  checkOwnership,
  checkAssetAccess,
  checkFolderAccess,
  optionalAuth,
  generateToken,
  verifyToken,
  refreshToken
};
