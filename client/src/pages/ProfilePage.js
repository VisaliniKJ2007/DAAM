// ProfilePage.js
import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/api';
import toast from 'react-hot-toast';
import { formatBytes, formatDate } from '../utils/helpers';
import { UserIcon, KeyIcon, BellIcon, CheckCircleIcon } from '@heroicons/react/24/outline';

const ProfilePage = () => {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [notifications, setNotifications] = useState(user?.notifications || { email: true, inApp: true });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const handleProfileSave = async () => {
    setSavingProfile(true);
    try {
      const r = await authService.updateProfile({ name, notifications });
      updateUser({ name, notifications });
      toast.success('Profile updated!');
    } catch { toast.error('Failed to update profile'); }
    finally { setSavingProfile(false); }
  };

  const handlePasswordChange = async () => {
    if (pwForm.newPassword !== pwForm.confirm) return toast.error('Passwords do not match');
    if (pwForm.newPassword.length < 6) return toast.error('Password must be 6+ characters');
    setSavingPw(true);
    try {
      await authService.changePassword({ currentPassword: pwForm.currentPassword, newPassword: pwForm.newPassword });
      toast.success('Password changed!');
      setPwForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
    finally { setSavingPw(false); }
  };

  const storagePercent = user ? Math.min(100, Math.round((user.storageUsed / user.storageLimit) * 100)) : 0;

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-slide-up">
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Profile Settings</h1>

      {/* Avatar & Info */}
      <div className="card p-6 flex items-center gap-5">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold text-3xl flex-shrink-0">
          {user?.name?.charAt(0).toUpperCase()}
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">{user?.name}</h2>
          <p className="text-slate-500 dark:text-slate-400">{user?.email}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="badge bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400 capitalize">{user?.role}</span>
            <span className="text-xs text-slate-400">Joined {formatDate(user?.createdAt)}</span>
          </div>
        </div>
      </div>

      {/* Storage */}
      <div className="card p-5">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-3">Storage Usage</h3>
        <div className="flex justify-between text-sm mb-2">
          <span className="text-slate-500 dark:text-slate-400">{formatBytes(user?.storageUsed || 0)} used</span>
          <span className="text-slate-500 dark:text-slate-400">{formatBytes(user?.storageLimit || 0)} total</span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
          <div className={`h-full rounded-full ${storagePercent > 80 ? 'bg-red-500' : storagePercent > 60 ? 'bg-yellow-500' : 'bg-primary-500'}`} style={{ width: `${storagePercent}%` }} />
        </div>
        <p className="text-xs text-slate-400 mt-1.5">{storagePercent}% used</p>
      </div>

      {/* Edit Profile */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <UserIcon className="w-4 h-4 text-primary-500" />
          Personal Information
        </h3>
        <div>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Full Name</label>
          <input type="text" className="input-field dark:text-slate-200" value={name} onChange={e => setName(e.target.value)} />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Email (read-only)</label>
          <input type="email" className="input-field dark:text-slate-200 opacity-70" value={user?.email || ''} readOnly />
        </div>
        <button onClick={handleProfileSave} disabled={savingProfile} className="btn-primary">
          {savingProfile ? 'Saving...' : 'Save Changes'}
        </button>
      </div>

      {/* Notifications */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <BellIcon className="w-4 h-4 text-primary-500" />
          Notification Preferences
        </h3>
        {[
          { key: 'email', label: 'Email Notifications', desc: 'Receive email when files are shared or accessed' },
          { key: 'inApp', label: 'In-App Notifications', desc: 'Show notifications inside the app' }
        ].map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</p>
              <p className="text-xs text-slate-400 mt-0.5">{desc}</p>
            </div>
            <button
              onClick={() => setNotifications(n => ({ ...n, [key]: !n[key] }))}
              className={`relative w-11 h-6 rounded-full transition-colors duration-200 ${notifications[key] ? 'bg-primary-600' : 'bg-slate-200 dark:bg-slate-700'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${notifications[key] ? 'translate-x-6' : 'translate-x-1'}`} />
            </button>
          </div>
        ))}
        <button onClick={handleProfileSave} disabled={savingProfile} className="btn-secondary text-sm">
          <CheckCircleIcon className="w-4 h-4" />
          Save Preferences
        </button>
      </div>

      {/* Change Password */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-2">
          <KeyIcon className="w-4 h-4 text-primary-500" />
          Change Password
        </h3>
        {[
          { label: 'Current Password', key: 'currentPassword', placeholder: '••••••••' },
          { label: 'New Password', key: 'newPassword', placeholder: 'Min. 6 characters' },
          { label: 'Confirm New Password', key: 'confirm', placeholder: 'Repeat new password' }
        ].map(({ label, key, placeholder }) => (
          <div key={key}>
            <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">{label}</label>
            <input type="password" className="input-field dark:text-slate-200" placeholder={placeholder}
              value={pwForm[key]} onChange={e => setPwForm(p => ({ ...p, [key]: e.target.value }))} />
          </div>
        ))}
        <button onClick={handlePasswordChange} disabled={savingPw} className="btn-primary">
          {savingPw ? 'Changing...' : 'Change Password'}
        </button>
      </div>
    </div>
  );
};

export default ProfilePage;
