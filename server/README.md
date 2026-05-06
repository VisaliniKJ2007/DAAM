# 🗄️ DAAMS Server

Digital Asset Access Management System - Backend API Server

## 🚀 Features Implemented

### ✅ Core Functionality
- **User Authentication** - JWT-based register/login/logout with bcrypt password hashing
- **Role-Based Access Control** - Admin, Owner, Viewer roles with granular permissions
- **Digital Asset Management** - Upload, view, download, delete, search, and organize files
- **Folder Hierarchy** - Nested folder organization with full CRUD operations
- **File Versioning** - Upload new versions of existing files
- **Shareable Links** - Time-limited, download-limited public share links with password protection
- **Access Logging** - Full activity audit trail with detailed logging

### ✅ Advanced Features
- **AI-Powered Tagging** - Automatic file tagging based on type and name
- **In-App Notifications** - Real-time notifications for shares and file access
- **Asset Analytics** - Storage usage, download stats, file type breakdown
- **Admin Dashboard** - User management, role assignment, system monitoring
- **Security Features** - Rate limiting, secure headers, input validation
- **Database Models** - Complete PostgreSQL schema with Sequelize ORM

## 📁 Project Structure

```
server/
├── controllers/
│   ├── authController.js      # Authentication logic
│   ├── assetController.js     # Asset management
│   ├── folderController.js    # Folder operations
│   ├── shareController.js     # Sharing functionality
│   ├── adminController.js     # Admin operations
│   └── notificationController.js # Notification system
├── middleware/
│   ├── auth.js               # JWT + RBAC middleware
│   ├── upload.js             # Multer file upload
│   └── logger.js             # Activity logging
├── models/
│   ├── index.js              # Database setup and associations
│   ├── User.js               # User model
│   ├── Asset.js              # Asset model
│   ├── Folder.js             # Folder model
│   ├── Permission.js         # Sharing permissions
│   ├── ActivityLog.js        # Activity logging
│   └── Notification.js       # Notification system
├── routes/
│   ├── auth.js               # Authentication routes
│   ├── assets.js             # Asset routes
│   ├── folders.js            # Folder routes
│   ├── share.js              # Sharing routes
│   ├── admin.js              # Admin routes
│   └── notifications.js      # Notification routes
├── uploads/                  # File storage directory
├── .env.example              # Environment variables template
├── server.js                 # Main server file
├── setup-db.js               # Database setup script
└── package.json              # Dependencies
```

## 🛠️ Installation & Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 12+
- npm or yarn

### 1. Install Dependencies
```bash
cd server
npm install
```

### 2. Environment Configuration
```bash
cp .env.example .env
```

Edit `.env` with your configuration:
```env
PORT=5000
POSTGRES_URL=postgres://username:password@localhost:5432/daams
JWT_SECRET=your_super_secret_jwt_key_change_this_in_production
JWT_EXPIRE=7d
MAX_FILE_SIZE=52428800
UPLOAD_PATH=./uploads
NODE_ENV=development

# Rate limiting
RATE_LIMIT_WINDOW=15
RATE_LIMIT_MAX=100

# Frontend URL (for CORS)
CLIENT_URL=http://localhost:3000
```

### 3. Database Setup
```bash
# Create PostgreSQL database
createdb daams

# Run setup script
npm run setup-db
```

This will:
- Create all database tables
- Set up proper relationships
- Create default admin user (admin@daams.local / admin123)

### 4. Start Server
```bash
# Development
npm run dev

# Production
npm start
```

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | User login |
| GET | `/api/auth/profile` | Get user profile |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/password` | Change password |
| POST | `/api/auth/logout` | User logout |
| GET | `/api/auth/activity` | Get user activity |

### Assets
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/assets/upload` | Upload file |
| GET | `/api/assets` | List assets |
| GET | `/api/assets/stats` | Get statistics |
| GET | `/api/assets/:id` | Get asset |
| PUT | `/api/assets/:id` | Update asset |
| DELETE | `/api/assets/:id` | Delete asset |
| GET | `/api/assets/:id/download` | Download asset |
| POST | `/api/assets/:id/version` | Upload new version |

### Folders
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/folders` | Create folder |
| GET | `/api/folders` | List folders |
| GET | `/api/folders/hierarchy` | Get folder hierarchy |
| GET | `/api/folders/:id` | Get folder |
| GET | `/api/folders/:id/path` | Get folder path |
| PUT | `/api/folders/:id` | Update folder |
| DELETE | `/api/folders/:id` | Delete folder |
| POST | `/api/folders/move` | Move assets to folder |

### Sharing
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/share` | Create share link |
| GET | `/api/share/asset/:assetId` | Get asset shares |
| GET | `/api/share/received` | Get received shares |
| PUT | `/api/share/:id` | Update share |
| DELETE | `/api/share/:id` | Revoke share |
| POST | `/api/share/:id/extend` | Extend expiry |
| GET | `/api/share/link/:link` | Access shared file |
| POST | `/api/share/link/:link/download` | Download shared file |

### Admin (Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/users` | List all users |
| GET | `/api/admin/users/:id` | Get user details |
| PUT | `/api/admin/users/role` | Update user role |
| PUT | `/api/admin/users/:id/toggle` | Toggle active status |
| DELETE | `/api/admin/users/:id` | Delete user |
| PUT | `/api/admin/users/storage-limit` | Update storage limit |
| GET | `/api/admin/stats` | System statistics |
| GET | `/api/admin/logs` | Activity logs |
| POST | `/api/admin/notifications` | Send system notification |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications` | Get notifications |
| GET | `/api/notifications/unread` | Get unread notifications |
| GET | `/api/notifications/count` | Get notification count |
| GET | `/api/notifications/type/:type` | Get by type |
| PUT | `/api/notifications/:id/read` | Mark as read |
| PUT | `/api/notifications/read-all` | Mark all as read |
| DELETE | `/api/notifications/:id` | Delete notification |

## 🔒 Security Features

- **JWT Authentication** - Secure token-based authentication
- **Role-Based Access Control** - Granular permissions by role
- **Password Hashing** - bcrypt with 12 salt rounds
- **Rate Limiting** - API protection against abuse
- **Input Validation** - Express-validator for all inputs
- **File Type Validation** - Whitelist of allowed file types
- **Secure Headers** - Helmet.js security headers
- **CORS Configuration** - Proper cross-origin setup
- **Activity Logging** - Complete audit trail

## 👤 User Roles

| Role | Permissions |
|------|-------------|
| **admin** | Full system access, user management, all assets |
| **owner** | Upload, manage, share own assets, create folders |
| **viewer** | View shared assets only (no upload/delete) |

## 🗃️ Database Schema

The system uses PostgreSQL with the following main tables:
- **users** - User accounts and authentication
- **assets** - File metadata and storage info
- **folders** - Folder hierarchy and organization
- **permissions** - Sharing permissions and links
- **activity_logs** - Complete activity audit trail
- **notifications** - User notifications system

## 📝 Default Admin Account

After running the setup script:
- **Email**: admin@daams.local
- **Password**: admin123

⚠️ **Important**: Change this password immediately after first login!

## 🧪 Testing

The server includes comprehensive validation and error handling. Test endpoints using:
- Postman collection
- curl commands
- Frontend application

## 🚀 Deployment

### Production Setup
1. Set `NODE_ENV=production`
2. Use strong JWT secrets
3. Configure PostgreSQL properly
4. Set up reverse proxy (nginx)
5. Enable SSL/TLS
6. Configure proper file storage

### Docker Support
```bash
# Build image
docker build -t daams-server .

# Run container
docker run -p 5000:5000 --env-file .env daams-server
```

## 📊 Monitoring

- Health check endpoint: `GET /health`
- Activity logging for all operations
- Error logging and monitoring
- Performance metrics available

## 🔄 Maintenance

- Database cleanup scripts included
- Log rotation recommended
- Regular security updates
- Backup strategies for file storage

## 🤝 Contributing

1. Follow the existing code structure
2. Add proper validation for new endpoints
3. Include activity logging for new features
4. Update documentation for new APIs

## 📄 License

This project is part of the DAAMS system. See main project license for details.

---

**Server Status**: ✅ Complete Implementation Ready
