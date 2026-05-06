import React, { useState, useEffect } from 'react';
import { notificationService } from '../services/api';
import { formatRelative } from '../utils/helpers';
import toast from 'react-hot-toast';
import { BellIcon, CheckIcon, TrashIcon } from '@heroicons/react/24/outline';

const TYPE_COLORS = {
  share: 'bg-green-100 text-green-600 dark:bg-green-900/20 dark:text-green-400',
  download: 'bg-blue-100 text-blue-600 dark:bg-blue-900/20 dark:text-blue-400',
  upload: 'bg-primary-100 text-primary-600 dark:bg-primary-900/20 dark:text-primary-400',
  access: 'bg-amber-100 text-amber-600 dark:bg-amber-900/20 dark:text-amber-400',
  expiry: 'bg-red-100 text-red-600 dark:bg-red-900/20 dark:text-red-400',
  system: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400',
  version: 'bg-purple-100 text-purple-600 dark:bg-purple-900/20 dark:text-purple-400'
};

const TYPE_ICONS = {
  share: '🔗', download: '⬇️', upload: '⬆️', access: '👁️',
  expiry: '⏰', system: '🔔', version: '📌'
};

const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const r = await notificationService.getAll();
      setNotifications(r.data.notifications);
      setUnreadCount(r.data.unreadCount);
    } catch { toast.error('Failed to load notifications'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchNotifications(); }, []);

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markRead([]);
      setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All marked as read');
    } catch { toast.error('Failed'); }
  };

  const handleDelete = async (id) => {
    try {
      await notificationService.delete(id);
      setNotifications(prev => prev.filter(n => n._id !== id));
    } catch { toast.error('Failed'); }
  };

  const handleMarkOne = async (id) => {
    try {
      await notificationService.markRead([id]);
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, isRead: true } : n));
      setUnreadCount(prev => Math.max(0, prev - 1));
    } catch {}
  };

  return (
    <div className="max-w-2xl mx-auto space-y-5 animate-slide-up">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Notifications</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
          </p>
        </div>
        {unreadCount > 0 && (
          <button onClick={handleMarkAllRead} className="btn-secondary text-sm">
            <CheckIcon className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="animate-spin w-7 h-7 border-2 border-primary-600 border-t-transparent rounded-full" />
        </div>
      ) : notifications.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <BellIcon className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium">No notifications yet</p>
          <p className="text-sm text-slate-400 mt-1">You'll see notifications here when activity occurs</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map(n => (
            <div
              key={n._id}
              className={`card px-4 py-3.5 flex items-start gap-3 transition-all ${!n.isRead ? 'border-l-4 border-l-primary-500' : ''}`}
            >
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${TYPE_COLORS[n.type] || TYPE_COLORS.system}`}>
                {TYPE_ICONS[n.type] || '🔔'}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <p className={`text-sm font-semibold ${n.isRead ? 'text-slate-600 dark:text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                    {n.title}
                  </p>
                  <span className="text-xs text-slate-400 flex-shrink-0">{formatRelative(n.createdAt)}</span>
                </div>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">{n.message}</p>
              </div>
              <div className="flex gap-1 flex-shrink-0">
                {!n.isRead && (
                  <button onClick={() => handleMarkOne(n._id)} className="p-1.5 text-slate-400 hover:text-primary-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                    <CheckIcon className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => handleDelete(n._id)} className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                  <TrashIcon className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
