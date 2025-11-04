const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  // Example: API call to backend through Electron
  // apiCall: (endpoint) => ipcRenderer.invoke('api-call', endpoint),

  // Add other secure APIs here as needed
  // platform: process.platform,

  // Example: Listen to events from main process
  // onUpdateAvailable: (callback) => ipcRenderer.on('update-available', callback),
});

// Note: This preload script establishes a secure bridge between
// the main process and renderer process while maintaining security
// through context isolation.
