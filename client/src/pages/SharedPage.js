import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { shareService } from '../services/api';
import { formatBytes, getFileIcon, downloadBlob } from '../utils/helpers';
import { ArrowDownTrayIcon, DocumentIcon, ExclamationTriangleIcon, ClockIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';

const SharedPage = () => {
  const { link } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    shareService.getByLink(link)
      .then(r => setData(r.data))
      .catch(err => setError(err.response?.data?.error || 'Link not found or expired'))
      .finally(() => setLoading(false));
  }, [link]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await shareService.downloadByLink(link);
      downloadBlob(res.data, data.asset.originalName);
      toast.success('Download started!');
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
      <div className="animate-spin w-8 h-8 border-3 border-primary-600 border-t-transparent rounded-full" />
    </div>
  );

  if (error) return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-4">
      <div className="text-center">
        <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/20 flex items-center justify-center mx-auto mb-4">
          <ExclamationTriangleIcon className="w-8 h-8 text-red-500" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white mb-2">Link Unavailable</h2>
        <p className="text-slate-500 dark:text-slate-400">{error}</p>
      </div>
    </div>
  );

  const { asset, permission } = data;
  const isImage = asset.fileType === 'image';
  const isPdf = asset.fileType === 'pdf';
  const isVideo = asset.fileType === 'video';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl animate-slide-up">
        {/* Header */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-primary-600 flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 20 20">
              <path d="M3 4a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1V4zm0 6a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1v-2zm0 6a1 1 0 011-1h12a1 1 0 011 1v2a1 1 0 01-1 1H4a1 1 0 01-1-1v-2z"/>
            </svg>
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-sm">Shared via DAAMS</p>
        </div>

        <div className="card overflow-hidden">
          {/* File Preview */}
          <div className="bg-slate-100 dark:bg-slate-800 flex items-center justify-center min-h-48 max-h-80 overflow-hidden">
            {isImage && (
              <img
                src={`/uploads/${asset.ownerId._id || asset.ownerId}/${asset.fileName}`}
                alt={asset.originalName}
                className="max-w-full max-h-80 object-contain"
              />
            )}
            {isVideo && (
              <video
                controls
                className="max-w-full max-h-80"
                src={`/uploads/${asset.ownerId._id || asset.ownerId}/${asset.fileName}`}
              />
            )}
            {!isImage && !isVideo && (
              <div className="py-12 text-center">
                <div className="text-6xl mb-3">{getFileIcon(asset.fileType)}</div>
                <p className="text-sm text-slate-500 capitalize">{asset.fileType} file</p>
              </div>
            )}
          </div>

          {/* File Info */}
          <div className="p-6">
            <h1 className="text-xl font-bold text-slate-900 dark:text-white mb-1 break-all">{asset.originalName}</h1>
            {asset.description && (
              <p className="text-slate-500 dark:text-slate-400 text-sm mb-4">{asset.description}</p>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5 text-center">
              {[
                { label: 'Size', value: formatBytes(asset.size) },
                { label: 'Type', value: asset.fileType?.toUpperCase() || 'FILE' },
                { label: 'Downloads', value: asset.downloadCount || 0 },
                { label: 'Owner', value: asset.ownerId?.name || 'User' }
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-50 dark:bg-slate-700/30 rounded-xl p-3">
                  <p className="text-xs text-slate-400">{label}</p>
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-300 mt-0.5 truncate">{value}</p>
                </div>
              ))}
            </div>

            {permission.expiryDate && (
              <div className="flex items-center gap-2 text-sm text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-xl px-4 py-2 mb-4">
                <ClockIcon className="w-4 h-4 flex-shrink-0" />
                <span>Expires {new Date(permission.expiryDate).toLocaleString()}</span>
              </div>
            )}

            {asset.tags?.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-5">
                {asset.tags.map(tag => (
                  <span key={tag} className="text-xs px-2.5 py-1 rounded-full bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400">{tag}</span>
                ))}
              </div>
            )}

            <button
              onClick={handleDownload}
              disabled={downloading}
              className="btn-primary w-full justify-center py-3"
            >
              {downloading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                  </svg>
                  Downloading...
                </span>
              ) : (
                <>
                  <ArrowDownTrayIcon className="w-5 h-5" />
                  Download {asset.originalName}
                </>
              )}
            </button>
            {permission.maxDownloads && (
              <p className="text-xs text-center text-slate-400 mt-2">
                {permission.downloadCount} / {permission.maxDownloads} downloads used
              </p>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-4">
          Powered by <span className="font-semibold text-primary-500">DAAMS</span> — Digital Asset Access Management System
        </p>
      </div>
    </div>
  );
};

export default SharedPage;
