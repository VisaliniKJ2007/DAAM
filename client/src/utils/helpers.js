export const formatBytes = (bytes, decimals = 1) => {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`;
};

export const formatDate = (date) => {
  if (!date) return 'N/A';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit'
  }).format(new Date(date));
};

export const formatRelative = (date) => {
  if (!date) return '';
  const now = new Date();
  const then = new Date(date);
  const diff = now - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return then.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export const getFileIcon = (fileType) => {
  const icons = {
    image: '🖼️', video: '🎬', audio: '🎵', pdf: '📄',
    document: '📝', spreadsheet: '📊', presentation: '📋',
    archive: '📦', code: '💻', text: '📃', other: '📁'
  };
  return icons[fileType] || '📁';
};

export const getFileColor = (fileType) => {
  const colors = {
    image: 'text-pink-500 bg-pink-50 dark:bg-pink-900/20',
    video: 'text-purple-500 bg-purple-50 dark:bg-purple-900/20',
    audio: 'text-yellow-500 bg-yellow-50 dark:bg-yellow-900/20',
    pdf: 'text-red-500 bg-red-50 dark:bg-red-900/20',
    document: 'text-blue-500 bg-blue-50 dark:bg-blue-900/20',
    spreadsheet: 'text-green-500 bg-green-50 dark:bg-green-900/20',
    presentation: 'text-orange-500 bg-orange-50 dark:bg-orange-900/20',
    archive: 'text-amber-500 bg-amber-50 dark:bg-amber-900/20',
    code: 'text-cyan-500 bg-cyan-50 dark:bg-cyan-900/20',
    text: 'text-slate-500 bg-slate-50 dark:bg-slate-700/30',
    other: 'text-slate-500 bg-slate-50 dark:bg-slate-700/30'
  };
  return colors[fileType] || colors.other;
};

export const getRoleBadgeColor = (role) => {
  const colors = {
    admin: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400',
    owner: 'bg-primary-100 text-primary-700 dark:bg-primary-900/30 dark:text-primary-400',
    viewer: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
    editor: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
  };
  return colors[role] || colors.viewer;
};

export const downloadBlob = (data, filename) => {
  const url = window.URL.createObjectURL(new Blob([data]));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};
