import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { adminService } from '../services/api';
import { formatBytes, formatRelative, getRoleBadgeColor } from '../utils/helpers';
import {
  UsersIcon, ChartBarIcon, ClipboardDocumentListIcon,
  ShieldCheckIcon, TrashIcon, PencilSquareIcon,
  CheckCircleIcon, XCircleIcon, MagnifyingGlassIcon
} from '@heroicons/react/24/outline';

const TABS = [
  { id: 'overview', label: 'Overview', icon: ChartBarIcon },
  { id: 'users', label: 'Users', icon: UsersIcon },
  { id: 'logs', label: 'Activity Logs', icon: ClipboardDocumentListIcon }
];

const AdminPage = () => {
  const [tab, setTab] = useState('overview');
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [editUser, setEditUser] = useState(null);
  const [newRole, setNewRole] = useState('');

  useEffect(() => {
    if (tab === 'overview') loadStats();
    else if (tab === 'users') loadUsers();
    else if (tab === 'logs') loadLogs();
  }, [tab, search, roleFilter]);

  const loadStats = async () => {
    setLoading(true);
    try { const r = await adminService.getStats(); setStats(r.data); }
    catch { toast.error('Failed to load stats'); }
    finally { setLoading(false); }
  };

  const loadUsers = async () => {
    setLoading(true);
    try {
      const r = await adminService.getUsers({ search, role: roleFilter });
      setUsers(r.data.users);
    } catch { toast.error('Failed to load users'); }
    finally { setLoading(false); }
  };

  const loadLogs = async () => {
    setLoading(true);
    try { const r = await adminService.getLogs({ limit: 100 }); setLogs(r.data.logs); }
    catch { toast.error('Failed to load logs'); }
    finally { setLoading(false); }
  };

  const handleRoleChange = async () => {
    if (!editUser || !newRole) return;
    try {
      await adminService.updateRole(editUser._id, newRole);
      toast.success('Role updated');
      setEditUser(null);
      loadUsers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const handleToggle = async (id) => {
    try {
      const r = await adminService.toggleStatus(id);
      toast.success(r.data.message);
      loadUsers();
    } catch { toast.error('Failed'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this user permanently?')) return;
    try {
      await adminService.deleteUser(id);
      toast.success('User deleted');
      loadUsers();
    } catch (err) { toast.error(err.response?.data?.error || 'Failed'); }
  };

  const ACTION_COLORS = {
    upload: 'text-green-600 bg-green-50 dark:bg-green-900/20',
    download: 'text-blue-600 bg-blue-50 dark:bg-blue-900/20',
    delete: 'text-red-600 bg-red-50 dark:bg-red-900/20',
    share: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20',
    login: 'text-slate-600 bg-slate-50 dark:bg-slate-700',
    register: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-900/20',
    view: 'text-amber-600 bg-amber-50 dark:bg-amber-900/20'
  };

  return (
    <div className="space-y-6 animate-slide-up">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-red-100 dark:bg-red-900/20 flex items-center justify-center">
          <ShieldCheckIcon className="w-5 h-5 text-red-600 dark:text-red-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Admin Panel</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm">System administration and monitoring</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl w-fit">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              tab === id ? 'bg-white dark:bg-slate-700 shadow-sm text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-700'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* Overview */}
      {tab === 'overview' && stats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Users', value: stats.totalUsers, sub: `${stats.activeUsers} active`, color: 'text-primary-600 bg-primary-50 dark:bg-primary-900/20', icon: UsersIcon },
              { label: 'Total Assets', value: stats.totalAssets, color: 'text-green-600 bg-green-50 dark:bg-green-900/20', icon: ChartBarIcon },
              { label: 'Storage Used', value: formatBytes(stats.totalStorageUsed), color: 'text-orange-600 bg-orange-50 dark:bg-orange-900/20', icon: ChartBarIcon },
              { label: 'Asset Types', value: stats.assetsByType?.length || 0, color: 'text-purple-600 bg-purple-50 dark:bg-purple-900/20', icon: ClipboardDocumentListIcon }
            ].map(({ label, value, sub, color, icon: Icon }) => (
              <div key={label} className="card p-5">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{value}</p>
                {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
              </div>
            ))}
          </div>

          {/* Asset breakdown */}
          {stats.assetsByType?.length > 0 && (
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">Assets by Type</h3>
              <div className="space-y-2">
                {stats.assetsByType.map(({ _id, count, size }) => {
                  const pct = Math.round((count / stats.totalAssets) * 100);
                  return (
                    <div key={_id} className="flex items-center gap-3">
                      <span className="text-sm text-slate-600 dark:text-slate-400 w-24 capitalize">{_id || 'other'}</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
                        <div className="h-full bg-primary-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                      <span className="text-xs text-slate-500 w-12 text-right">{count} files</span>
                      <span className="text-xs text-slate-400 w-16 text-right">{formatBytes(size)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Recent Activity */}
          {stats.recentActivity?.length > 0 && (
            <div className="card p-5">
              <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">Recent Activity</h3>
              <div className="space-y-3">
                {stats.recentActivity.map(log => (
                  <div key={log._id} className="flex items-center gap-3">
                    <span className={`badge ${ACTION_COLORS[log.action] || 'text-slate-600 bg-slate-50'}`}>{log.action}</span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">{log.userId?.name || 'Unknown'}</span>
                        {log.assetId && <span className="text-slate-400"> — {log.assetId.originalName}</span>}
                      </p>
                    </div>
                    <span className="text-xs text-slate-400 flex-shrink-0">{formatRelative(log.createdAt)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Users */}
      {tab === 'users' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <div className="relative flex-1 min-w-48">
              <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" className="input-field pl-9 dark:text-slate-200" placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} />
            </div>
            <select className="input-field w-auto dark:text-slate-200 dark:bg-slate-800" value={roleFilter} onChange={e => setRoleFilter(e.target.value)}>
              <option value="">All roles</option>
              <option value="admin">Admin</option>
              <option value="owner">Owner</option>
              <option value="viewer">Viewer</option>
            </select>
          </div>

          {loading ? (
            <div className="flex justify-center py-10"><div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" /></div>
          ) : (
            <div className="card overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-700/30 border-b border-slate-100 dark:border-slate-700">
                  <tr>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">User</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400 hidden sm:table-cell">Role</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400 hidden md:table-cell">Storage</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400 hidden lg:table-cell">Joined</th>
                    <th className="text-left px-4 py-3 font-semibold text-slate-600 dark:text-slate-400">Status</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                  {users.map(user => (
                    <tr key={user._id} className="hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                            {user.name?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">{user.name}</p>
                            <p className="text-xs text-slate-400">{user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden sm:table-cell">
                        <span className={`badge ${getRoleBadgeColor(user.role)}`}>{user.role}</span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 hidden md:table-cell">
                        {formatBytes(user.storageUsed)} / {formatBytes(user.storageLimit)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 hidden lg:table-cell">{formatRelative(user.createdAt)}</td>
                      <td className="px-4 py-3">
                        <span className={`badge ${user.isActive ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400'}`}>
                          {user.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1 justify-end">
                          <button onClick={() => { setEditUser(user); setNewRole(user.role); }} className="p-1.5 text-slate-400 hover:text-primary-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            <PencilSquareIcon className="w-4 h-4" />
                          </button>
                          <button onClick={() => handleToggle(user._id)} className="p-1.5 text-slate-400 hover:text-amber-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            {user.isActive ? <XCircleIcon className="w-4 h-4" /> : <CheckCircleIcon className="w-4 h-4" />}
                          </button>
                          <button onClick={() => handleDelete(user._id)} className="p-1.5 text-slate-400 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {users.length === 0 && (
                <div className="text-center py-10 text-slate-400 text-sm">No users found</div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Logs */}
      {tab === 'logs' && (
        <div className="card overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-10"><div className="animate-spin w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full" /></div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-700/50 max-h-[600px] overflow-y-auto">
              {logs.map(log => (
                <div key={log._id} className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-700/20">
                  <span className={`badge mt-0.5 flex-shrink-0 ${ACTION_COLORS[log.action] || 'text-slate-600 bg-slate-50'}`}>{log.action}</span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      <span className="font-semibold">{log.userId?.name || 'Unknown'}</span>
                      {log.assetId && <span className="text-slate-400"> — {log.assetId.originalName}</span>}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">{log.userId?.email}</p>
                  </div>
                  <span className="text-xs text-slate-400 flex-shrink-0">{formatRelative(log.createdAt)}</span>
                </div>
              ))}
              {logs.length === 0 && <div className="text-center py-10 text-slate-400 text-sm">No logs yet</div>}
            </div>
          )}
        </div>
      )}

      {/* Edit Role Modal */}
      {editUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl p-6 w-full max-w-sm shadow-xl animate-slide-up">
            <h3 className="font-bold text-slate-900 dark:text-white mb-1">Change Role</h3>
            <p className="text-sm text-slate-500 mb-4">{editUser.name} ({editUser.email})</p>
            <select className="input-field dark:text-slate-200 dark:bg-slate-700 mb-4" value={newRole} onChange={e => setNewRole(e.target.value)}>
              <option value="admin">Admin</option>
              <option value="owner">Owner</option>
              <option value="viewer">Viewer</option>
            </select>
            <div className="flex gap-3">
              <button onClick={handleRoleChange} className="btn-primary flex-1 justify-center">Update Role</button>
              <button onClick={() => setEditUser(null)} className="btn-secondary px-4">Cancel</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPage;
