import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { assetService } from '../services/api';
import { formatBytes, formatRelative, getFileIcon, getFileColor } from '../utils/helpers';
import {
  CloudArrowUpIcon, FolderIcon, EyeIcon, ArrowDownTrayIcon,
  ChartBarIcon, SparklesIcon
} from '@heroicons/react/24/outline';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

const StatCard = ({ icon: Icon, label, value, sub, color }) => (
  <div className="card p-5 flex items-start gap-4">
    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 ${color}`}>
      <Icon className="w-6 h-6" />
    </div>
    <div>
      <p className="text-sm text-slate-500 dark:text-slate-400">{label}</p>
      <p className="text-2xl font-bold text-slate-900 dark:text-white mt-0.5">{value}</p>
      {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
    </div>
  </div>
);

const PIE_COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ef4444'];

const DashboardPage = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    assetService.getStats()
      .then(r => setStats(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="animate-spin w-8 h-8 border-3 border-primary-600 border-t-transparent rounded-full" />
    </div>
  );

  const storagePercent = stats?.storage ? Math.min(100, stats.storage.percentage) : 0;

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 17 ? 'afternoon' : 'evening'},{' '}
            <span className="text-primary-600 dark:text-primary-400">{user?.name?.split(' ')[0]}</span> 👋
          </h1>
          <p className="text-slate-500 dark:text-slate-400 mt-1">Here's what's happening with your assets.</p>
        </div>
        <Link to="/upload" className="btn-primary self-start sm:self-auto">
          <CloudArrowUpIcon className="w-4 h-4" />
          Upload Files
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={FolderIcon} label="Total Assets" value={stats?.totalAssets || 0} color="text-primary-600 bg-primary-50 dark:bg-primary-900/20" />
        <StatCard icon={ArrowDownTrayIcon} label="Total Downloads" value={stats?.topDownloaded?.reduce((a, b) => a + b.downloadCount, 0) || 0} color="text-green-600 bg-green-50 dark:bg-green-900/20" />
        <StatCard icon={EyeIcon} label="Total Views" value={stats?.topDownloaded?.reduce((a, b) => a + b.viewCount, 0) || 0} color="text-blue-600 bg-blue-50 dark:bg-blue-900/20" />
        <StatCard
          icon={ChartBarIcon}
          label="Storage Used"
          value={formatBytes(stats?.storage?.used || 0)}
          sub={`${storagePercent}% of ${formatBytes(stats?.storage?.limit || 0)}`}
          color="text-orange-600 bg-orange-50 dark:bg-orange-900/20"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Storage Breakdown Pie */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">File Types</h3>
          {stats?.byType?.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={stats.byType} dataKey="count" nameKey="_id" cx="50%" cy="50%" outerRadius={70} innerRadius={40}>
                    {stats.byType.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v, n) => [v, n]} />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-2 mt-3">
                {stats.byType.slice(0, 5).map((item, i) => (
                  <div key={item._id} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: PIE_COLORS[i % PIE_COLORS.length] }} />
                      <span className="capitalize text-slate-600 dark:text-slate-400">{item._id || 'other'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-700 dark:text-slate-300">{item.count}</span>
                      <span className="text-slate-400">{formatBytes(item.totalSize)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center justify-center h-40 text-slate-400">
              <FolderIcon className="w-10 h-10 mb-2 opacity-40" />
              <p className="text-sm">No assets yet</p>
            </div>
          )}
        </div>

        {/* Top Downloaded */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4 flex items-center gap-2">
            <SparklesIcon className="w-4 h-4 text-primary-500" />
            Most Accessed
          </h3>
          <div className="space-y-3">
            {stats?.topDownloaded?.length > 0 ? stats.topDownloaded.map((asset, i) => (
              <div key={asset._id} className="flex items-center gap-3">
                <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-sm flex-shrink-0">
                  {getFileIcon(asset.fileType)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{asset.originalName}</p>
                  <p className="text-xs text-slate-400">{asset.downloadCount} downloads · {asset.viewCount} views</p>
                </div>
                <span className="text-lg font-bold text-slate-300 dark:text-slate-600">#{i+1}</span>
              </div>
            )) : (
              <div className="text-center py-8 text-slate-400">
                <ArrowDownTrayIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No downloads yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div className="card p-5">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300 mb-4">Recent Uploads</h3>
          <div className="space-y-3">
            {stats?.recentActivity?.length > 0 ? stats.recentActivity.map(asset => (
              <div key={asset._id} className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm flex-shrink-0 ${getFileColor(asset.fileType)}`}>
                  {getFileIcon(asset.fileType)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{asset.originalName}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{formatBytes(asset.size)}</span>
                    <span>·</span>
                    <span>{formatRelative(asset.createdAt)}</span>
                  </div>
                </div>
              </div>
            )) : (
              <div className="text-center py-8 text-slate-400">
                <CloudArrowUpIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
                <p className="text-sm">No uploads yet</p>
                <Link to="/upload" className="text-xs text-primary-500 hover:underline mt-1 block">Upload your first file →</Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Storage Bar */}
      <div className="card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Storage Usage</h3>
            <p className="text-xs text-slate-400 mt-0.5">{formatBytes(stats?.storage?.used || 0)} used of {formatBytes(stats?.storage?.limit || 0)}</p>
          </div>
          <span className={`text-sm font-bold ${storagePercent > 80 ? 'text-red-500' : storagePercent > 60 ? 'text-yellow-500' : 'text-green-500'}`}>
            {storagePercent}% used
          </span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 dark:bg-slate-700 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-700 ${
              storagePercent > 80 ? 'bg-red-500' : storagePercent > 60 ? 'bg-yellow-500' : 'bg-gradient-to-r from-primary-500 to-primary-400'
            }`}
            style={{ width: `${storagePercent}%` }}
          />
        </div>
      </div>
    </div>
  );
};

export default DashboardPage;
