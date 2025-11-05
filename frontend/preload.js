const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  // File operations
  downloadFile: (filename) => ipcRenderer.invoke('download-file', filename),
  syncFile: (filename) => ipcRenderer.invoke('sync-file', filename),
  checkFileExists: (filename) => ipcRenderer.invoke('check-file-exists', filename),
  getLocalFiles: () => ipcRenderer.invoke('get-local-files'),

  // Directory operations
  getAqFilesPath: () => ipcRenderer.invoke('get-aq-files-path'),
  openFileLocation: () => ipcRenderer.invoke('open-file-location'),

  // Event listeners for file changes and sync
  onFileChanged: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('file-changed', subscription);
    // Return cleanup function
    return () => ipcRenderer.removeListener('file-changed', subscription);
  },

  onFileSynced: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('file-synced', subscription);
    return () => ipcRenderer.removeListener('file-synced', subscription);
  },

  onFileSyncError: (callback) => {
    const subscription = (event, data) => callback(data);
    ipcRenderer.on('file-sync-error', subscription);
    return () => ipcRenderer.removeListener('file-sync-error', subscription);
  },

  // System info
  platform: process.platform,
});

// Note: This preload script establishes a secure bridge between
// the main process and renderer process while maintaining security
// through context isolation.
