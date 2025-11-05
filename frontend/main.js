const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const chokidar = require('chokidar');
const isDev = require('electron-is-dev');

let mainWindow;

function createWindow() {
  // Create the browser window with security best practices
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    webPreferences: {
      // Security: Enable context isolation
      contextIsolation: true,
      // Security: Disable node integration in renderer
      nodeIntegration: false,
      // Security: Enable sandbox
      sandbox: true,
      // Preload script for secure IPC (if needed later)
      preload: path.join(__dirname, 'preload.js')
    },
    // Modern window styling
    backgroundColor: '#ffffff',
    show: false, // Don't show until ready
  });

  // Load the app
  const startUrl = isDev
    ? 'http://localhost:3000'
    : `file://${path.join(__dirname, 'build/index.html')}`;

  mainWindow.loadURL(startUrl);

  // Show window when ready to prevent visual flicker
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Open DevTools in development mode
  if (isDev) {
    mainWindow.webContents.openDevTools();
  }

  // Cleanup on window close
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Security: Prevent navigation to external URLs
  mainWindow.webContents.on('will-navigate', (event, navigationUrl) => {
    const parsedUrl = new URL(navigationUrl);

    // Allow localhost in development
    if (isDev && parsedUrl.origin === 'http://localhost:3000') {
      return;
    }

    // Allow file protocol in production
    if (!isDev && parsedUrl.protocol === 'file:') {
      return;
    }

    // Block all other navigation
    event.preventDefault();
  });

  // Security: Prevent opening new windows
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    // You can open URLs in external browser if needed
    // shell.openExternal(url);
    return { action: 'deny' };
  });
}

// App lifecycle events
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    // On macOS, re-create window when dock icon is clicked
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Quit when all windows are closed (except on macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// Error handling
process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason);
});

// ==================== CONSTANTS ====================
const BACKEND_URL = 'http://localhost:3001';
const AQ_FILES_DIR = path.join(__dirname, '..', 'aq_files');

// File hash tracking for change detection
const fileHashes = new Map();
// Sync queue with debouncing
const syncQueue = new Map();
const SYNC_DEBOUNCE_MS = 2000; // Wait 2 seconds after last change before syncing

// ==================== UTILITY FUNCTIONS ====================

/**
 * Calculate MD5 hash of a file
 */
function calculateFileHash(filePath) {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('md5');
    const stream = fs.createReadStream(filePath);

    stream.on('data', (data) => hash.update(data));
    stream.on('end', () => resolve(hash.digest('hex')));
    stream.on('error', reject);
  });
}

/**
 * Ensure aq_files directory exists
 */
function ensureAqFilesDir() {
  if (!fs.existsSync(AQ_FILES_DIR)) {
    fs.mkdirSync(AQ_FILES_DIR, { recursive: true });
  }
}

/**
 * Sanitize filename to prevent path traversal
 */
function sanitizeFilename(filename) {
  // Get only the basename (strip any directory paths)
  const basename = path.basename(filename);
  // Remove any potentially dangerous characters
  return basename.replace(/[^a-zA-Z0-9._-]/g, '_');
}

/**
 * Download file from backend
 */
function downloadFromBackend(filename) {
  return new Promise((resolve, reject) => {
    const url = `${BACKEND_URL}/api/download/${encodeURIComponent(filename)}`;

    http.get(url, (response) => {
      if (response.statusCode !== 200) {
        reject(new Error(`Failed to download: ${response.statusCode}`));
        return;
      }

      const chunks = [];
      response.on('data', (chunk) => chunks.push(chunk));
      response.on('end', () => resolve(Buffer.concat(chunks)));
      response.on('error', reject);
    }).on('error', reject);
  });
}

/**
 * Upload file to backend (for sync)
 */
function uploadToBackend(filePath, filename) {
  return new Promise(async (resolve, reject) => {
    try {
      const fileBuffer = await fs.promises.readFile(filePath);
      const boundary = '----' + Math.random().toString(36).substring(2);

      // Build multipart form data manually
      const parts = [];
      parts.push(Buffer.from(
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="${filename}"\r\n` +
        `Content-Type: application/octet-stream\r\n\r\n`
      ));
      parts.push(fileBuffer);
      parts.push(Buffer.from(`\r\n--${boundary}--\r\n`));

      const body = Buffer.concat(parts);

      const options = {
        method: 'POST',
        hostname: 'localhost',
        port: 3001,
        path: '/api/upload',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Content-Length': body.length
        }
      };

      const req = http.request(options, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          if (res.statusCode === 200 || res.statusCode === 201) {
            resolve(JSON.parse(data));
          } else {
            reject(new Error(`Upload failed: ${res.statusCode}`));
          }
        });
      });

      req.on('error', reject);
      req.write(body);
      req.end();
    } catch (error) {
      reject(error);
    }
  });
}

// ==================== FILE WATCHER ====================

let fileWatcher = null;

function initializeFileWatcher() {
  if (fileWatcher) return;

  ensureAqFilesDir();

  console.log('Initializing file watcher for:', AQ_FILES_DIR);

  fileWatcher = chokidar.watch(AQ_FILES_DIR, {
    ignored: /(^|[\/\\])\../, // Ignore dotfiles
    persistent: true,
    ignoreInitial: true, // Don't fire events for existing files
    awaitWriteFinish: {
      stabilityThreshold: 500,
      pollInterval: 100
    }
  });

  fileWatcher
    .on('change', async (filePath) => {
      try {
        const filename = path.basename(filePath);
        console.log(`File changed: ${filename}`);

        // Calculate new hash
        const newHash = await calculateFileHash(filePath);
        const oldHash = fileHashes.get(filename);

        // Only process if hash actually changed
        if (oldHash && oldHash !== newHash) {
          console.log(`Hash changed for ${filename}, scheduling sync`);

          // Update hash
          fileHashes.set(filename, newHash);

          // Notify renderer
          if (mainWindow) {
            mainWindow.webContents.send('file-changed', {
              filename,
              filePath,
              timestamp: new Date().toISOString()
            });
          }

          // Schedule sync with debouncing
          if (syncQueue.has(filename)) {
            clearTimeout(syncQueue.get(filename));
          }

          const timeoutId = setTimeout(async () => {
            try {
              console.log(`Auto-syncing ${filename}...`);
              await uploadToBackend(filePath, filename);
              console.log(`Successfully synced ${filename}`);

              if (mainWindow) {
                mainWindow.webContents.send('file-synced', {
                  filename,
                  success: true,
                  timestamp: new Date().toISOString()
                });
              }
            } catch (error) {
              console.error(`Failed to sync ${filename}:`, error);
              if (mainWindow) {
                mainWindow.webContents.send('file-sync-error', {
                  filename,
                  error: error.message
                });
              }
            } finally {
              syncQueue.delete(filename);
            }
          }, SYNC_DEBOUNCE_MS);

          syncQueue.set(filename, timeoutId);
        }
      } catch (error) {
        console.error('Error handling file change:', error);
      }
    })
    .on('error', (error) => {
      console.error('File watcher error:', error);
    });

  console.log('File watcher initialized');
}

// ==================== IPC HANDLERS ====================

// Get aq_files directory path
ipcMain.handle('get-aq-files-path', async () => {
  ensureAqFilesDir();
  return AQ_FILES_DIR;
});

// Open aq_files directory in file explorer
ipcMain.handle('open-file-location', async () => {
  ensureAqFilesDir();
  shell.openPath(AQ_FILES_DIR);
  return { success: true };
});

// Check if file exists locally
ipcMain.handle('check-file-exists', async (event, filename) => {
  const sanitized = sanitizeFilename(filename);
  const filePath = path.join(AQ_FILES_DIR, sanitized);
  return fs.existsSync(filePath);
});

// Download file from backend and save to aq_files
ipcMain.handle('download-file', async (event, filename) => {
  try {
    const sanitized = sanitizeFilename(filename);
    const filePath = path.join(AQ_FILES_DIR, sanitized);

    console.log(`Downloading ${filename} to ${filePath}`);

    ensureAqFilesDir();

    // Download from backend
    const fileBuffer = await downloadFromBackend(filename);

    // Write to aq_files directory
    await fs.promises.writeFile(filePath, fileBuffer);

    // Calculate and store hash
    const hash = await calculateFileHash(filePath);
    fileHashes.set(sanitized, hash);

    console.log(`Successfully downloaded ${filename}`);

    return {
      success: true,
      filename: sanitized,
      path: filePath,
      size: fileBuffer.length
    };
  } catch (error) {
    console.error('Download error:', error);
    throw new Error(`Failed to download file: ${error.message}`);
  }
});

// Manually sync a file
ipcMain.handle('sync-file', async (event, filename) => {
  try {
    const sanitized = sanitizeFilename(filename);
    const filePath = path.join(AQ_FILES_DIR, sanitized);

    if (!fs.existsSync(filePath)) {
      throw new Error('File not found locally');
    }

    console.log(`Manually syncing ${filename}...`);

    // Upload to backend
    const result = await uploadToBackend(filePath, filename);

    // Update hash
    const newHash = await calculateFileHash(filePath);
    fileHashes.set(sanitized, newHash);

    console.log(`Successfully synced ${filename}`);

    return {
      success: true,
      filename: sanitized,
      ...result
    };
  } catch (error) {
    console.error('Sync error:', error);
    throw new Error(`Failed to sync file: ${error.message}`);
  }
});

// Get list of locally downloaded files
ipcMain.handle('get-local-files', async () => {
  try {
    ensureAqFilesDir();
    const files = await fs.promises.readdir(AQ_FILES_DIR);

    const fileDetails = await Promise.all(
      files.map(async (filename) => {
        const filePath = path.join(AQ_FILES_DIR, filename);
        const stats = await fs.promises.stat(filePath);

        return {
          filename,
          path: filePath,
          size: stats.size,
          modified: stats.mtime.toISOString()
        };
      })
    );

    return fileDetails;
  } catch (error) {
    console.error('Error getting local files:', error);
    return [];
  }
});

// Initialize file watcher when app is ready
app.whenReady().then(() => {
  initializeFileWatcher();
});
