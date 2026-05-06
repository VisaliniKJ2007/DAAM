import axios from 'axios';

const api = axios.create({
  baseURL: process.env.REACT_APP_API_URL || '/api',
  timeout: 30000
});

// Response interceptor
api.interceptors.response.use(
  response => response,
  error => {
    if (error.response?.status === 401) {
      localStorage.removeItem('daams_token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// ─── Asset Services ──────────────────────────────────────────────────────────
export const assetService = {
  upload: (formData, onProgress) =>
    api.post('/assets/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: e => onProgress && onProgress(Math.round((e.loaded * 100) / e.total))
    }),
  getAll: (params) => api.get('/assets', { params }),
  getOne: (id) => api.get(`/assets/${id}`),
  update: (data) => api.put('/assets/update', data),
  delete: (id) => api.delete(`/assets/${id}`),
  download: (id) => api.get(`/assets/download/${id}`, { responseType: 'blob' }),
  getStats: () => api.get('/assets/stats'),
  uploadVersion: (id, formData) =>
    api.post(`/assets/${id}/version`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    })
};

// ─── Share Services ───────────────────────────────────────────────────────────
export const shareService = {
  create: (data) => api.post('/share', data),
  getByLink: (link) => api.get(`/share/${link}`),
  downloadByLink: (link) => api.get(`/share/${link}/download`, { responseType: 'blob' }),
  getAssetShares: (assetId) => api.get(`/share/asset/${assetId}`),
  revoke: (id) => api.delete(`/share/${id}`)
};

// ─── Folder Services ──────────────────────────────────────────────────────────
export const folderService = {
  create: (data) => api.post('/folders', data),
  getAll: (params) => api.get('/folders', { params }),
  update: (id, data) => api.put(`/folders/${id}`, data),
  delete: (id) => api.delete(`/folders/${id}`)
};

// ─── Notification Services ────────────────────────────────────────────────────
export const notificationService = {
  getAll: (params) => api.get('/notifications', { params }),
  markRead: (ids) => api.put('/notifications/read', { ids }),
  delete: (id) => api.delete(`/notifications/${id}`)
};

// ─── Admin Services ───────────────────────────────────────────────────────────
export const adminService = {
  getUsers: (params) => api.get('/admin/users', { params }),
  updateRole: (userId, role) => api.put('/admin/role', { userId, role }),
  toggleStatus: (id) => api.put(`/admin/users/${id}/toggle`),
  deleteUser: (id) => api.delete(`/admin/users/${id}`),
  getLogs: (params) => api.get('/admin/logs', { params }),
  getStats: () => api.get('/admin/stats')
};

// ─── Auth Services ────────────────────────────────────────────────────────────
export const authService = {
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data) => api.put('/auth/profile', data),
  changePassword: (data) => api.put('/auth/password', data)
};
