import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { assetService, shareService, folderService } from '../services/api';
import { formatBytes, formatRelative, getFileIcon, getFileColor, downloadBlob } from '../utils/helpers';
import {
  MagnifyingGlassIcon, FunnelIcon, Squares2X2Icon, ListBulletIcon,
  ArrowDownTrayIcon, TrashIcon, ShareIcon, EyeIcon, TagIcon,
  FolderIcon, FolderPlusIcon, XMarkIcon, CloudArrowUpIcon,
  DocumentDuplicateIcon, PencilSquareIcon
} from '@heroicons/react/24/outline';

const FILE_TYPES = ['', 'image', 'video', 'audio', 'pdf', 'document', 'spreadsheet', 'code', 'archive', 'other'];

const AssetCard = ({ asset, view, onDelete, onShare, onDownload }) => {
  const isGrid = view === 'grid';
  const colorCls = getFileColor(asset.fileType);

  return isGrid ? (
    <div className="card overflow-hidden group hover:shadow-md transition-all duration-200 hover:-translate-y-0.5">
      {/* Preview */}
      <div className="h-36 bg-slate-50 dark:bg-slate-700/30 flex items-center justify-center relative overflow-hidden">
        {asset.fileType === 'image' ? (
          <img
            src={`/uploads/${asset.ownerId._id || asset.ownerId}/${asset.fileName}`}
            alt={asset.originalName}
            className="w-full h-full object-cover"
            onError={e => { e.target.style.display = 'none'; e.target.nextSibling.style.display = 'flex'; }}
          />
        ) : null}
        <div className={`${asset.fileType !== 'image' ? 'flex' : 'hidden'} items-center justify-center w-full h-full text-4xl`}>
          {getFileIcon(asset.fileType)}
        </div>
        {/* Overlay actions */}
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center gap-2">
          <button onClick={() => onDownload(asset)} className="p-2 bg-white/20 rounded-xl text-white hover:bg-white/30" title="Download">
            <ArrowDownTrayIcon className="w-4 h-4" />
          </button>
          <button onClick={() => onShare(asset)} className="p-2 bg-white/20 rounded-xl text-white hover:bg-white/30" title="Share">
            <ShareIcon className="w-4 h-4" />
          </button>
          <button onClick={() => onDelete(asset._id)} className="p-2 bg-red-500/70 rounded-xl text-white hover:bg-red-500" title="Delete">
            <TrashIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
      <div className="p-3">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{asset.originalName}</p>
        <div className="flex items-center justify-between mt-1">
          <span className="text-xs text-slate-400">{formatBytes(asset.size)}</span>
          <span className="text-xs text-slate-400">{formatRelative(asset.createdAt)}</span>
        </div>
        {asset.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {asset.tags.slice(0, 3).map(tag => (
              <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-primary-50 dark:bg-primary-900/20 text-primary-600 dark:text-primary-400">{tag}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  ) : (
    <div className="card px-4 py-3 flex items-center gap-4 hover:bg-slate-50 dark:hover:bg-slate-700/20 transition-colors group">
      <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0 ${colorCls}`}>
        {getFileIcon(asset.fileType)}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-slate-800 dark:text-slate-200 truncate">{asset.originalName}</p>
        <div className="flex items-center gap-3 mt-0.5 flex-wrap">
          <span className="text-xs text-slate-400">{formatBytes(asset.size)}</span>
          <span className="text-xs text-slate-400">{formatRelative(asset.createdAt)}</span>
          {asset.folderId && <span className="text-xs text-primary-500">📁 {asset.folderId.name}</span>}
          <span className="text-xs text-slate-400 flex items-center gap-1">
            <ArrowDownTrayIcon className="w-3 h-3" />{asset.downloadCount}
          </span>
        </div>
      </div>
      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
        <button onClick={() => onDownload(asset)} className="p-1.5 text-slate-500 hover:text-primary-600 dark:hover:text-primary-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
          <ArrowDownTrayIcon className="w-4 h-4" />
        </button>
        <button onClick={() => onShare(asset)} className="p-1.5 text-slate-500 hover:text-green-600 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
          <ShareIcon className="w-4 h-4" />
        </button>
        <button onClick={() => onDelete(asset._id)} className="p-1.5 text-slate-500 hover:text-red-500 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700">
          <TrashIcon className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

const ShareModal = ({ asset, onClose }) => {
  const [form, setForm] = useState({ email: '', role: 'viewer', expiryDate: '', maxDownloads: '' });
  const [created, setCreated] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleShare = async () => {
    setLoading(true);
    try {
      const res = await shareService.create({
        assetId: asset._id,
        sharedWithEmail: form.email || undefined,
        role: form.role,
        expiryDate: form.expiryDate || undefined,
        maxDownloads: form.maxDownloads ? parseInt(form.maxDownloads) : undefined
      });
      setCreated(res.data.permission);
      toast.success('Share link created!');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to create share');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white dark:bg-slate-800 rounded-2xl w-full max-w-md shadow-xl animate-slide-up">
        <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
          <div>
            <h2 className="font-bold text-slate-900 dark:text-white">Share Asset</h2>
            <p className="text-xs text-slate-500 truncate max-w-xs">{asset.originalName}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {created ? (
          <div className="p-5 space-y-4">
            <div className="p-4 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800">
              <p className="text-sm font-semibold text-green-700 dark:text-green-400 mb-2">Share link created!</p>
              <div className="flex gap-2">
                <input type="text" readOnly value={created.shareUrl} className="input-field text-xs py-2" />
                <button onClick={() => { navigator.clipboard.writeText(created.shareUrl); toast.success('Copied!'); }}
                  className="btn-secondary px-3 py-2 text-xs">Copy</button>
              </div>
            </div>
            <button onClick={onClose} className="btn-primary w-full justify-center">Done</button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Share with (email, optional)</label>
              <input type="email" className="input-field dark:text-slate-200 dark:bg-slate-700" placeholder="user@example.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Permission</label>
              <select className="input-field dark:text-slate-200 dark:bg-slate-700" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                <option value="viewer">Viewer (view only)</option>
                <option value="editor">Editor (can download)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Expiry Date</label>
                <input type="datetime-local" className="input-field dark:text-slate-200 dark:bg-slate-700 text-xs" value={form.expiryDate} onChange={e => setForm({ ...form, expiryDate: e.target.value })} />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Max Downloads</label>
                <input type="number" min="1" className="input-field dark:text-slate-200 dark:bg-slate-700" placeholder="Unlimited" value={form.maxDownloads} onChange={e => setForm({ ...form, maxDownloads: e.target.value })} />
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={handleShare} disabled={loading} className="btn-primary flex-1 justify-center">
                {loading ? 'Creating...' : 'Create Share Link'}
              </button>
              <button onClick={onClose} className="btn-secondary px-4">Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

const AssetsPage = () => {
  const [assets, setAssets] = useState([]);
  const [folders, setFolders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('grid');
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterFolder, setFilterFolder] = useState('');
  const [shareAsset, setShareAsset] = useState(null);
  const [pagination, setPagination] = useState({});
  const [page, setPage] = useState(1);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolder, setShowNewFolder] = useState(false);

  const fetchAssets = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 24, search, ...(filterType && { fileType: filterType }), ...(filterFolder !== '' && { folderId: filterFolder || 'null' }) };
      const res = await assetService.getAll(params);
      setAssets(res.data.assets);
      setPagination(res.data.pagination);
    } catch { toast.error('Failed to load assets'); }
    finally { setLoading(false); }
  }, [page, search, filterType, filterFolder]);

  useEffect(() => { fetchAssets(); }, [fetchAssets]);
  useEffect(() => { folderService.getAll().then(r => setFolders(r.data.folders)); }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this asset permanently?')) return;
    try {
      await assetService.delete(id);
      toast.success('Asset deleted');
      fetchAssets();
    } catch { toast.error('Delete failed'); }
  };

  const handleDownload = async (asset) => {
    try {
      const res = await assetService.download(asset._id);
      downloadBlob(res.data, asset.originalName);
      toast.success('Download started');
    } catch { toast.error('Download failed'); }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await folderService.create({ name: newFolderName });
      toast.success('Folder created');
      setNewFolderName('');
      setShowNewFolder(false);
      folderService.getAll().then(r => setFolders(r.data.folders));
    } catch { toast.error('Failed to create folder'); }
  };

  return (
    <div className="space-y-5 animate-slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">My Assets</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-0.5">{pagination.total || 0} files</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setShowNewFolder(true)} className="btn-secondary gap-2">
            <FolderPlusIcon className="w-4 h-4" />
            New Folder
          </button>
          <Link to="/upload" className="btn-primary">
            <CloudArrowUpIcon className="w-4 h-4" />
            Upload
          </Link>
        </div>
      </div>

      {/* New Folder Input */}
      {showNewFolder && (
        <div className="card p-4 flex gap-3 animate-slide-down">
          <input
            type="text"
            className="input-field dark:text-slate-200 flex-1"
            placeholder="Folder name"
            value={newFolderName}
            onChange={e => setNewFolderName(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleCreateFolder()}
            autoFocus
          />
          <button onClick={handleCreateFolder} className="btn-primary px-4">Create</button>
          <button onClick={() => setShowNewFolder(false)} className="btn-secondary px-3"><XMarkIcon className="w-4 h-4" /></button>
        </div>
      )}

      {/* Folders */}
      {folders.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilterFolder('')}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium transition-colors ${
              filterFolder === '' ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            <FolderIcon className="w-4 h-4" /> All
          </button>
          {folders.map(f => (
            <button
              key={f._id}
              onClick={() => setFilterFolder(filterFolder === f._id ? '' : f._id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-sm font-medium transition-colors ${
                filterFolder === f._id ? 'bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-400' : 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              <span style={{ color: f.color }}>📁</span> {f.name}
              {f.assetCount > 0 && <span className="text-xs opacity-60">{f.assetCount}</span>}
            </button>
          ))}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-48">
          <MagnifyingGlassIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            className="input-field pl-9 dark:text-slate-200"
            placeholder="Search assets..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select
          className="input-field w-auto dark:text-slate-200 dark:bg-slate-800"
          value={filterType}
          onChange={e => { setFilterType(e.target.value); setPage(1); }}
        >
          <option value="">All types</option>
          {FILE_TYPES.filter(Boolean).map(t => (
            <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
          ))}
        </select>
        <div className="flex gap-1 bg-slate-100 dark:bg-slate-800 rounded-xl p-1">
          <button onClick={() => setView('grid')} className={`p-1.5 rounded-lg transition-colors ${view === 'grid' ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-400'}`}>
            <Squares2X2Icon className="w-4 h-4" />
          </button>
          <button onClick={() => setView('list')} className={`p-1.5 rounded-lg transition-colors ${view === 'list' ? 'bg-white dark:bg-slate-700 shadow-sm' : 'text-slate-400'}`}>
            <ListBulletIcon className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Assets */}
      {loading ? (
        <div className="flex justify-center py-20">
          <svg className="animate-spin w-8 h-8 text-primary-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
        </div>
      ) : assets.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center mx-auto mb-4">
            <FolderIcon className="w-8 h-8 text-slate-400" />
          </div>
          <p className="text-slate-500 dark:text-slate-400 font-medium">No assets found</p>
          <p className="text-sm text-slate-400 mt-1">
            {search ? 'Try a different search term' : 'Upload your first file to get started'}
          </p>
          {!search && (
            <Link to="/upload" className="btn-primary mt-4 inline-flex">
              <CloudArrowUpIcon className="w-4 h-4" /> Upload Now
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className={view === 'grid'
            ? 'grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4'
            : 'space-y-2'
          }>
            {assets.map(asset => (
              <AssetCard
                key={asset._id}
                asset={asset}
                view={view}
                onDelete={handleDelete}
                onShare={setShareAsset}
                onDownload={handleDownload}
              />
            ))}
          </div>

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="flex justify-center gap-2 pt-4">
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)} className="btn-secondary px-3 py-2 disabled:opacity-40">‹</button>
              {Array.from({ length: Math.min(5, pagination.pages) }, (_, i) => {
                const p = Math.max(1, Math.min(pagination.pages - 4, page - 2)) + i;
                return (
                  <button key={p} onClick={() => setPage(p)}
                    className={`px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                      p === page ? 'bg-primary-600 text-white' : 'btn-secondary'
                    }`}>{p}</button>
                );
              })}
              <button disabled={page === pagination.pages} onClick={() => setPage(p => p + 1)} className="btn-secondary px-3 py-2 disabled:opacity-40">›</button>
            </div>
          )}
        </>
      )}

      {shareAsset && <ShareModal asset={shareAsset} onClose={() => setShareAsset(null)} />}
    </div>
  );
};

export default AssetsPage;
