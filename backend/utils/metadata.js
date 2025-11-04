import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const METADATA_FILE = path.join(__dirname, '..', 'metadata.json');

/**
 * Initialize metadata file if it doesn't exist
 */
async function initMetadataFile() {
  try {
    await fs.access(METADATA_FILE);
  } catch (error) {
    // File doesn't exist, create it with empty object
    await fs.writeFile(METADATA_FILE, JSON.stringify({}, null, 2), 'utf-8');
    console.log('Created metadata.json file');
  }
}

/**
 * Read all metadata from file
 * @returns {Promise<Object>} Object containing all file metadata
 */
export async function getAllMetadata() {
  try {
    await initMetadataFile();
    const data = await fs.readFile(METADATA_FILE, 'utf-8');
    return JSON.parse(data);
  } catch (error) {
    console.error('Error reading metadata:', error);
    return {};
  }
}

/**
 * Get metadata for a specific file
 * @param {string} filename - The filename to lookup
 * @returns {Promise<Object|null>} Metadata object or null if not found
 */
export async function getMetadata(filename) {
  const allMetadata = await getAllMetadata();
  return allMetadata[filename] || null;
}

/**
 * Save or update metadata for a file
 * @param {string} filename - The filename (key)
 * @param {Object} metadata - Metadata object to save
 * @returns {Promise<void>}
 */
export async function saveMetadata(filename, metadata) {
  try {
    await initMetadataFile();
    const allMetadata = await getAllMetadata();

    // Add or update metadata for this file
    allMetadata[filename] = {
      ...metadata,
      lastModified: new Date().toISOString()
    };

    // Write atomically using temporary file
    const tempFile = `${METADATA_FILE}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(allMetadata, null, 2), 'utf-8');
    await fs.rename(tempFile, METADATA_FILE);

    console.log(`Metadata saved for: ${filename}`);
  } catch (error) {
    console.error('Error saving metadata:', error);
    throw error;
  }
}

/**
 * Delete metadata for a file
 * @param {string} filename - The filename to delete metadata for
 * @returns {Promise<boolean>} True if deleted, false if not found
 */
export async function deleteMetadata(filename) {
  try {
    await initMetadataFile();
    const allMetadata = await getAllMetadata();

    if (!allMetadata[filename]) {
      return false;
    }

    delete allMetadata[filename];

    // Write atomically using temporary file
    const tempFile = `${METADATA_FILE}.tmp`;
    await fs.writeFile(tempFile, JSON.stringify(allMetadata, null, 2), 'utf-8');
    await fs.rename(tempFile, METADATA_FILE);

    console.log(`Metadata deleted for: ${filename}`);
    return true;
  } catch (error) {
    console.error('Error deleting metadata:', error);
    throw error;
  }
}

/**
 * Check if a file exists in metadata
 * @param {string} filename - The filename to check
 * @returns {Promise<boolean>} True if exists, false otherwise
 */
export async function fileExists(filename) {
  const metadata = await getMetadata(filename);
  return metadata !== null;
}
