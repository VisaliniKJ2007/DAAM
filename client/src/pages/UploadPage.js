import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { assetService, folderService } from '../services/api';
import { formatBytes, getFileIcon } from '../utils/helpers';
import { CloudArrowUpIcon, XMarkIcon, TagIcon, FolderIcon, CheckCircleIcon } from '@heroicons/react/24/outline';

const UploadPage = () => {
  const navigate = useNavigate();
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState({});
  const [uploaded, setUploaded] = useState({});
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [folderId, setFolderId] = useState('');
  const [folders, setFolders] = useState([]);

  React.useEffect(() => {
    folderService.getAll().then(r => setFolders(r.data.folders)).catch(() => {});
  }, []);

  const onDrop = useCallback((accepted) => {
    setFiles(prev => [...prev, ...accepted.map(f => Object.assign(f, { preview: URL.createObjectURL(f) }))]);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    multiple: true,
    maxSize: 50 * 1024 * 1024
  });

  const removeFile = (idx) => setFiles(files.filter((_, i) => i !== idx));

  const handleUpload = async () => {
    if (!files.length) return toast.error('Please select files to upload');
    setUploading(true);

    let success = 0;
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const formData = new FormData();
      formData.append('file', file);
      formData.append('description', description);
      formData.append('tags', JSON.stringify(
        tags.split(',').map(t => t.trim().toLowerCase()).filter(Boolean)
      ));
      if (folderId) formData.append('folderId', folderId);

      try {
        await assetService.upload(formData, (pct) => {
          setProgress(prev => ({ ...prev, [i]: pct }));
        });
        setUploaded(prev => ({ ...prev, [i]: true }));
        success++;
      } catch (err) {
        toast.error(`Failed to upload ${file.name}`);
        setProgress(prev => ({ ...prev, [i]: -1 }));
      }
    }

    setUploading(false);
    if (success > 0) {
      toast.success(`${success} file${success > 1 ? 's' : ''} uploaded successfully!`);
      setTimeout(() => navigate('/assets'), 1500);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-slide-up">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Upload Assets</h1>
        <p className="text-slate-500 dark:text-slate-400 mt-1">Upload files to your secure asset storage</p>
      </div>

      {/* Dropzone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-2xl p-10 text-center cursor-pointer transition-all duration-200 ${
          isDragActive
            ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/20'
            : 'border-slate-200 dark:border-slate-700 hover:border-primary-400 hover:bg-slate-50 dark:hover:bg-slate-800/50'
        }`}
      >
        <input {...getInputProps()} />
        <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${
          isDragActive ? 'bg-primary-100 dark:bg-primary-900/40' : 'bg-slate-100 dark:bg-slate-700'
        }`}>
          <CloudArrowUpIcon className={`w-8 h-8 ${isDragActive ? 'text-primary-600' : 'text-slate-400'}`} />
        </div>
        {isDragActive ? (
          <p className="text-primary-600 font-semibold">Drop files here...</p>
        ) : (
          <>
            <p className="text-slate-700 dark:text-slate-300 font-semibold">Drag & drop files here</p>
            <p className="text-slate-400 text-sm mt-1">or click to browse</p>
            <p className="text-xs text-slate-400 mt-3">Max 50MB per file. Images, Videos, PDFs, Documents and more.</p>
          </>
        )}
      </div>

      {/* File List */}
      {files.length > 0 && (
        <div className="card p-4 space-y-3">
          <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">Selected Files ({files.length})</h3>
          {files.map((file, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-700/30">
              <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center text-xl flex-shrink-0">
                {file.type.startsWith('image/') && file.preview
                  ? <img src={file.preview} alt="" className="w-10 h-10 rounded-xl object-cover" />
                  : getFileIcon(file.type.split('/')[0])
                }
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{file.name}</p>
                <p className="text-xs text-slate-400">{formatBytes(file.size)}</p>
                {progress[i] !== undefined && (
                  <div className="mt-1.5 h-1 rounded-full bg-slate-200 dark:bg-slate-600 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-200 ${
                        progress[i] === -1 ? 'bg-red-500' : uploaded[i] ? 'bg-green-500' : 'bg-primary-500'
                      }`}
                      style={{ width: `${progress[i] === -1 ? 100 : progress[i] || 0}%` }}
                    />
                  </div>
                )}
              </div>
              {uploaded[i] ? (
                <CheckCircleIcon className="w-5 h-5 text-green-500 flex-shrink-0" />
              ) : (
                <button onClick={() => removeFile(i)} disabled={uploading}
                  className="text-slate-400 hover:text-red-500 transition-colors flex-shrink-0 disabled:opacity-40">
                  <XMarkIcon className="w-5 h-5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Metadata */}
      <div className="card p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700 dark:text-slate-300">File Metadata</h3>

        <div>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5">Description (optional)</label>
          <textarea
            className="input-field dark:text-slate-200 resize-none"
            rows={2}
            placeholder="Describe these files..."
            value={description}
            onChange={e => setDescription(e.target.value)}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
            <TagIcon className="w-4 h-4" />
            Tags (comma-separated)
          </label>
          <input
            type="text"
            className="input-field dark:text-slate-200"
            placeholder="e.g. marketing, Q4, report"
            value={tags}
            onChange={e => setTags(e.target.value)}
          />
          <p className="text-xs text-slate-400 mt-1">✨ AI tags will be auto-generated based on file content</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
            <FolderIcon className="w-4 h-4" />
            Folder (optional)
          </label>
          <select
            className="input-field dark:text-slate-200 dark:bg-slate-800"
            value={folderId}
            onChange={e => setFolderId(e.target.value)}
          >
            <option value="">Root (no folder)</option>
            {folders.map(f => (
              <option key={f._id} value={f._id}>{f.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          onClick={handleUpload}
          disabled={uploading || files.length === 0}
          className="btn-primary flex-1 justify-center py-3"
        >
          {uploading ? (
            <span className="flex items-center gap-2">
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
              Uploading...
            </span>
          ) : (
            <>
              <CloudArrowUpIcon className="w-4 h-4" />
              Upload {files.length > 0 ? `${files.length} File${files.length > 1 ? 's' : ''}` : 'Files'}
            </>
          )}
        </button>
        <button onClick={() => setFiles([])} disabled={uploading} className="btn-secondary px-6">
          Clear
        </button>
      </div>
    </div>
  );
};

export default UploadPage;
