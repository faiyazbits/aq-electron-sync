import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs/promises';
import { fileURLToPath } from 'url';
import {
  getAllMetadata,
  getMetadata,
  saveMetadata,
  deleteMetadata,
  fileExists
} from '../utils/metadata.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// Get upload directory from environment or use default
const UPLOAD_DIR = process.env.UPLOAD_DIR || 'uploads';
const uploadPath = path.join(__dirname, '..', UPLOAD_DIR);

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: async (req, file, cb) => {
    try {
      // Ensure upload directory exists
      await fs.mkdir(uploadPath, { recursive: true });
      cb(null, uploadPath);
    } catch (error) {
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    // Use original filename (will overwrite if exists)
    cb(null, file.originalname);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 52428800 // 50MB default
  }
});

/**
 * POST /api/upload
 * Upload a file
 */
router.post('/upload', upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file provided',
        message: 'Please provide a file to upload'
      });
    }

    const fileMetadata = {
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimetype: req.file.mimetype,
      uploadDate: new Date().toISOString(),
      path: req.file.path,
      lastModified: new Date().toISOString()
    };

    // Save metadata
    await saveMetadata(req.file.filename, fileMetadata);

    console.log(`File uploaded successfully: ${req.file.filename}`);

    res.status(201).json({
      success: true,
      message: 'File uploaded successfully',
      file: fileMetadata
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/files
 * Get list of all uploaded files with metadata
 */
router.get('/files', async (req, res, next) => {
  try {
    const allMetadata = await getAllMetadata();
    const files = Object.values(allMetadata);

    res.json({
      success: true,
      count: files.length,
      files: files
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/files/:filename
 * Get metadata for a specific file
 */
router.get('/files/:filename', async (req, res, next) => {
  try {
    const { filename } = req.params;
    const metadata = await getMetadata(filename);

    if (!metadata) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
        message: `No file found with filename: ${filename}`
      });
    }

    res.json({
      success: true,
      file: metadata
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/download/:filename
 * Download a specific file
 */
router.get('/download/:filename', async (req, res, next) => {
  try {
    const { filename } = req.params;
    const metadata = await getMetadata(filename);

    if (!metadata) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
        message: `No file found with filename: ${filename}`
      });
    }

    const filePath = path.join(uploadPath, filename);

    // Check if file exists on disk
    try {
      await fs.access(filePath);
    } catch (error) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
        message: 'File exists in metadata but not on disk'
      });
    }

    // Set appropriate headers
    res.setHeader('Content-Disposition', `attachment; filename="${metadata.originalName}"`);
    res.setHeader('Content-Type', metadata.mimetype);

    // Send file
    res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/files/:filename
 * Delete a file and its metadata
 */
router.delete('/files/:filename', async (req, res, next) => {
  try {
    const { filename } = req.params;
    const metadata = await getMetadata(filename);

    if (!metadata) {
      return res.status(404).json({
        success: false,
        error: 'File not found',
        message: `No file found with filename: ${filename}`
      });
    }

    const filePath = path.join(uploadPath, filename);

    // Delete file from disk
    try {
      await fs.unlink(filePath);
      console.log(`File deleted from disk: ${filename}`);
    } catch (error) {
      console.warn(`File not found on disk: ${filename}`);
      // Continue to delete metadata even if file doesn't exist on disk
    }

    // Delete metadata
    await deleteMetadata(filename);

    res.json({
      success: true,
      message: 'File deleted successfully',
      filename: filename
    });
  } catch (error) {
    next(error);
  }
});

export default router;
