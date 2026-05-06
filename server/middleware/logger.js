const { ActivityLog } = require('../models');

// Activity logging middleware
const logActivity = (action) => {
  return async (req, res, next) => {
    // Store original send function
    const originalSend = res.send;
    
    // Override send to log after response
    res.send = function(data) {
      // Only log if user is authenticated
      if (req.user && req.user.id) {
        // Prepare log data
        const logData = {
          userId: req.user.id,
          action,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          success: res.statusCode < 400,
          details: {}
        };

        // Add asset ID if available
        if (req.asset && req.asset.id) {
          logData.assetId = req.asset.id;
          logData.details.assetName = req.asset.originalName;
        }

        // Add folder ID if available
        if (req.folder && req.folder.id) {
          logData.details.folderId = req.folder.id;
          logData.details.folderName = req.folder.name;
        }

        // Add request-specific details
        if (req.params) {
          logData.details.params = req.params;
        }
        
        if (req.body && Object.keys(req.body).length > 0) {
          // Remove sensitive data from body
          const cleanBody = { ...req.body };
          delete cleanBody.password;
          delete cleanBody.currentPassword;
          delete cleanBody.newPassword;
          logData.details.body = cleanBody;
        }

        // Add error message if response is an error
        if (res.statusCode >= 400) {
          logData.errorMessage = data && data.error ? data.error : 'Request failed';
        }

        // Log asynchronously (don't wait for it)
        ActivityLog.logActivity(logData).catch(err => {
          console.error('Failed to log activity:', err);
        });
      }
      
      // Call original send
      originalSend.call(this, data);
    };
    
    next();
  };
};

// Request logging middleware
const requestLogger = (req, res, next) => {
  const start = Date.now();
  
  // Store original send function
  const originalSend = res.send;
  
  res.send = function(data) {
    const duration = Date.now() - start;
    
    // Log request details
    console.log(`${req.method} ${req.originalUrl} - ${res.statusCode} - ${duration}ms`);
    
    // Log user info if available
    if (req.user) {
      console.log(`User: ${req.user.email} (${req.user.role})`);
    }
    
    // Log IP
    console.log(`IP: ${req.ip}`);
    
    console.log('---');
    
    // Call original send
    originalSend.call(this, data);
  };
  
  next();
};

// Error logging middleware
const errorLogger = (err, req, res, next) => {
  console.error('Error occurred:', {
    message: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    user: req.user ? req.user.email : 'Anonymous',
    timestamp: new Date().toISOString()
  });

  // Log to activity log if user is authenticated
  if (req.user && req.user.id) {
    ActivityLog.logActivity({
      userId: req.user.id,
      action: 'system_error',
      ipAddress: req.ip,
      userAgent: req.get('User-Agent'),
      success: false,
      errorMessage: err.message,
      details: {
        url: req.originalUrl,
        method: req.method,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
      }
    }).catch(logErr => {
      console.error('Failed to log error to activity log:', logErr);
    });
  }

  next(err);
};

// Security event logging
const logSecurityEvent = (eventType, details = {}) => {
  return async (req, res, next) => {
    if (req.user && req.user.id) {
      await ActivityLog.logActivity({
        userId: req.user.id,
        action: eventType,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        details: {
          ...details,
          timestamp: new Date().toISOString()
        }
      }).catch(err => {
        console.error('Failed to log security event:', err);
      });
    }
    next();
  };
};

// File access logging
const logFileAccess = (action) => {
  return async (req, res, next) => {
    // Store original send function
    const originalSend = res.send;
    
    res.send = function(data) {
      if (req.user && req.user.id && req.asset) {
        ActivityLog.logActivity({
          userId: req.user.id,
          action,
          assetId: req.asset.id,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          success: res.statusCode < 400,
          details: {
            fileName: req.asset.originalName,
            fileSize: req.asset.size,
            fileType: req.asset.fileType
          }
        }).catch(err => {
          console.error('Failed to log file access:', err);
        });
      }
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

// Share access logging
const logShareAccess = (action) => {
  return async (req, res, next) => {
    // Store original send function
    const originalSend = res.send;
    
    res.send = function(data) {
      const { link } = req.params;
      
      // Log share access (even for anonymous users)
      ActivityLog.logActivity({
        userId: req.user ? req.user.id : null,
        action,
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        success: res.statusCode < 400,
        details: {
          shareLink: link,
          isAnonymous: !req.user,
          timestamp: new Date().toISOString()
        }
      }).catch(err => {
        console.error('Failed to log share access:', err);
      });
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

// Admin action logging
const logAdminAction = (action) => {
  return async (req, res, next) => {
    // Store original send function
    const originalSend = res.send;
    
    res.send = function(data) {
      if (req.user && req.user.id) {
        ActivityLog.logActivity({
          userId: req.user.id,
          action,
          ipAddress: req.ip,
          userAgent: req.get('User-Agent'),
          success: res.statusCode < 400,
          details: {
            adminAction: true,
            targetUserId: req.params.id || req.body.userId,
            requestBody: req.body,
            timestamp: new Date().toISOString()
          }
        }).catch(err => {
          console.error('Failed to log admin action:', err);
        });
      }
      
      originalSend.call(this, data);
    };
    
    next();
  };
};

module.exports = {
  logActivity,
  requestLogger,
  errorLogger,
  logSecurityEvent,
  logFileAccess,
  logShareAccess,
  logAdminAction
};
