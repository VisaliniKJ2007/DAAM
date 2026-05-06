# 🗄️ DAAMS — Digital Asset Access Management System

A production-ready full-stack web application for securely storing, managing, and controlling access to digital assets with role-based and time-controlled permissions.

---

## ✨ Features

### Core
- **User Authentication** — JWT-based register/login/logout with bcrypt password hashing
- **Digital Asset Management** — Upload, view, download, delete, search, and organize files
- **Role-Based Access Control** — Admin, Owner, Viewer roles with granular permissions
- **Folder Hierarchy** — Nested folder organization
- **File Versioning** — Upload new versions of existing files
- **Shareable Links** — Time-limited, download-limited public share links
- **Access Logging** — Full activity audit trail

### Advanced
- **AI-Powered Tagging** — Simulated AI auto-tags files based on type and name
- **In-App Notifications** — Real-time notifications for shares and file access
- **Asset Analytics** — Dashboard with storage usage, download stats, file type breakdown
- **File Preview** — Image and video preview in browser and share pages
- **Admin Dashboard** — User management, role assignment, system monitoring
- **Dark/Light Theme** — Persistent theme toggle
- **Responsive Design** — Mobile-first, works on all screen sizes
- **Rate Limiting** — API protection against abuse
- **Secure Headers** — Helmet.js security headers

---

## 🏗️ Architecture

```
Client (React + Tailwind)
       ↓ Axios HTTP
REST API (Express.js)
       ↓
Auth/Role Middleware ─→ JWT Verification
       ↓
Controllers
       ↓
MongoDB (Mongoose)
       ↓
Local File Storage (Multer)
```

---

## 📁 Project Structure

```
daams/
├── server/
│   ├── controllers/
│   │   ├── authController.js
│   │   ├── assetController.js
│   │   ├── shareController.js
│   │   ├── adminController.js
│   │   ├── folderController.js
│   │   └── notificationController.js
│   ├── models/
│   │   ├── User.js
│   │   ├── Asset.js
│   │   ├── Permission.js
│   │   ├── ActivityLog.js
│   │   ├── Folder.js
│   │   └── Notification.js
│   ├── routes/
│   │   ├── auth.js
│   │   ├── assets.js
│   │   ├── share.js
│   │   ├── admin.js
│   │   ├── folders.js
│   │   └── notifications.js
│   ├── middleware/
│   │   ├── auth.js        (JWT + RBAC)
│   │   ├── upload.js      (Multer)
│   │   └── logger.js      (Activity logging)
│   ├── uploads/           (file storage)
│   ├── .env.example
│   ├── server.js
│   └── Dockerfile
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── LoginPage.js
│   │   │   ├── RegisterPage.js
│   │   │   ├── DashboardPage.js
│   │   │   ├── AssetsPage.js
│   │   │   ├── UploadPage.js
│   │   │   ├── AdminPage.js
│   │   │   ├── SharedPage.js
│   │   │   ├── ProfilePage.js
│   │   │   └── NotificationsPage.js
│   │   ├── components/layout/
│   │   │   └── AppLayout.js
│   │   ├── context/
│   │   │   ├── AuthContext.js
│   │   │   └── ThemeContext.js
│   │   ├── services/api.js
│   │   ├── utils/helpers.js
│   │   └── App.js
│   ├── public/index.html
│   ├── Dockerfile
│   └── nginx.conf
└── docker-compose.yml
```

---

## 🗃️ Database Schema (ER Diagram)

```
Users ──────────────────────────────────────────────┐
  _id, name, email, password, role,                  │
  storageUsed, storageLimit, isActive,               │
  notifications{email, inApp}                        │
                                                     │ ownerId
Folders                                             Assets
  _id, name, ownerId, parentFolderId,         _id, ownerId, fileName, originalName,
  color, assetCount, totalSize               filePath, fileType, mimeType, size,
                                             tags[], folderId, versions[],
                  folderId ──────────────── downloadCount, viewCount
                                                     │
                                             assetId ↓
Permissions                              ActivityLogs
  _id, assetId, sharedByUser,           _id, userId, action, assetId,
  sharedWithUser, shareLink, role,      ipAddress, timestamp, details
  expiryDate, maxDownloads,
  downloadCount, isActive              Notifications
                                        _id, userId, type, title,
                                        message, assetId, isRead
```

---

## 🚀 Quick Start (Local)

### Prerequisites
- Node.js 18+
- MongoDB running on localhost:27017
- npm or yarn

### 1. Clone and install

```bash
# Install server dependencies
cd daams/server
cp .env.example .env
# Edit .env with your values
npm install

# Install client dependencies
cd ../client
npm install
```

### 2. Start MongoDB
```bash
mongod --dbpath /data/db
# or use MongoDB Atlas connection string in .env
```

### 3. Start the server
```bash
cd server
npm run dev   # development with nodemon
# or
npm start     # production
```

### 4. Start the client
```bash
cd client
npm start
```

Visit: http://localhost:3000

---

## 🐳 Docker Setup

```bash
cd daams
docker-compose up --build
```

Services:
- Frontend: http://localhost:3000
- Backend: http://localhost:5000
- MongoDB: localhost:27017

---

## 🔑 Environment Variables

```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/daams
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRE=7d
MAX_FILE_SIZE=52428800       # 50MB in bytes
UPLOAD_PATH=./uploads
NODE_ENV=development
CLIENT_URL=http://localhost:3000

# Optional Email
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your@email.com
EMAIL_PASS=app_password
```

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/auth/register | Register |
| POST | /api/auth/login | Login |
| GET | /api/auth/profile | Get profile |
| PUT | /api/auth/profile | Update profile |
| PUT | /api/auth/password | Change password |

### Assets
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/assets/upload | Upload file |
| GET | /api/assets | List assets |
| GET | /api/assets/:id | Get asset |
| DELETE | /api/assets/:id | Delete asset |
| PUT | /api/assets/update | Update asset metadata |
| GET | /api/assets/download/:id | Download asset |
| GET | /api/assets/stats | Get statistics |
| POST | /api/assets/:id/version | Upload new version |

### Sharing
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/share | Create share link |
| GET | /api/share/:link | Access shared file |
| GET | /api/share/:link/download | Download via link |
| GET | /api/share/asset/:assetId | Get asset shares |
| DELETE | /api/share/:id | Revoke share |

### Folders
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | /api/folders | Create folder |
| GET | /api/folders | List folders |
| PUT | /api/folders/:id | Update folder |
| DELETE | /api/folders/:id | Delete folder |

### Admin (Admin only)
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | /api/admin/users | List all users |
| PUT | /api/admin/role | Update user role |
| PUT | /api/admin/users/:id/toggle | Toggle active status |
| DELETE | /api/admin/users/:id | Delete user |
| GET | /api/admin/logs | Activity logs |
| GET | /api/admin/stats | System statistics |

---

## 🔒 Security Features

- JWT authentication with expiration
- Bcrypt password hashing (12 salt rounds)
- Role-based middleware on all protected routes
- Asset ownership verification
- File type whitelist validation (multer)
- Express rate limiting
- Helmet.js security headers
- CORS configuration
- Input validation with express-validator
- Share link expiry + max download enforcement

---

## 👤 Roles

| Role | Can do |
|------|--------|
| **admin** | Everything: manage users, view all logs, all assets |
| **owner** | Upload, manage, share own assets |
| **viewer** | View shared assets only |

---

## 🎨 Tech Stack

**Frontend:** React 18 · React Router v6 · Tailwind CSS · Axios · Recharts · React Dropzone · React Hot Toast

**Backend:** Node.js · Express.js · JWT · Multer · Mongoose · Helmet · Express Rate Limit · Express Validator

**Database:** MongoDB

**DevOps:** Docker · Docker Compose · Nginx

---

## 📝 Making First Admin

After registering, connect to MongoDB and update your user:

```javascript
// In MongoDB shell
use daams
db.users.updateOne(
  { email: "your@email.com" },
  { $set: { role: "admin" } }
)
```

---

*Built with ❤️ — DAAMS v1.0.0*
