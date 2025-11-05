import axios from 'axios';

// Base URL for the backend API
const API_BASE_URL = 'http://localhost:3001';

// Create axios instance
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 300000, // 5 minutes timeout for large file uploads
});

/**
 * Upload a file to the backend
 * @param {File} file - The file to upload
 * @param {Function} onProgress - Callback function to track upload progress (receives percentage)
 * @returns {Promise} - Response data from the server
 */
export const uploadFile = async (file, onProgress) => {
  try {
    // Create FormData and append the file with field name 'file' (required by backend)
    const formData = new FormData();
    formData.append('file', file);

    // Make POST request with progress tracking
    const response = await apiClient.post('/api/upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (progressEvent.total) {
          const percentCompleted = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          if (onProgress) {
            onProgress(percentCompleted);
          }
        }
      },
    });

    return response.data;
  } catch (error) {
    // Handle different error scenarios
    if (error.response) {
      // Server responded with an error status
      const { status, data } = error.response;

      if (status === 400) {
        throw new Error(data.message || 'No file provided');
      } else if (status === 413) {
        throw new Error(data.message || 'File size exceeds the maximum allowed limit');
      } else {
        throw new Error(data.message || 'Upload failed');
      }
    } else if (error.request) {
      // Request was made but no response received
      throw new Error('No response from server. Please check if the backend is running.');
    } else {
      // Error setting up the request
      throw new Error(error.message || 'Failed to upload file');
    }
  }
};

/**
 * Get list of all uploaded files from backend
 * @returns {Promise} - Array of file metadata
 */
export const getFileList = async () => {
  try {
    const response = await apiClient.get('/api/files');
    return response.data.files;
  } catch (error) {
    if (error.response) {
      throw new Error(error.response.data.message || 'Failed to get file list');
    } else if (error.request) {
      throw new Error('No response from server. Please check if the backend is running.');
    } else {
      throw new Error(error.message || 'Failed to get file list');
    }
  }
};

/**
 * Get metadata for a specific file
 * @param {string} filename - The filename to get metadata for
 * @returns {Promise} - File metadata
 */
export const getFileMetadata = async (filename) => {
  try {
    const response = await apiClient.get(`/api/files/${encodeURIComponent(filename)}`);
    return response.data;
  } catch (error) {
    if (error.response) {
      const { status, data } = error.response;
      if (status === 404) {
        throw new Error('File not found');
      }
      throw new Error(data.message || 'Failed to get file metadata');
    } else if (error.request) {
      throw new Error('No response from server. Please check if the backend is running.');
    } else {
      throw new Error(error.message || 'Failed to get file metadata');
    }
  }
};

/**
 * Delete a file from backend
 * @param {string} filename - The filename to delete
 * @returns {Promise} - Response data from the server
 */
export const deleteFile = async (filename) => {
  try {
    const response = await apiClient.delete(`/api/files/${encodeURIComponent(filename)}`);
    return response.data;
  } catch (error) {
    if (error.response) {
      const { status, data } = error.response;
      if (status === 404) {
        throw new Error('File not found');
      }
      throw new Error(data.message || 'Failed to delete file');
    } else if (error.request) {
      throw new Error('No response from server. Please check if the backend is running.');
    } else {
      throw new Error(error.message || 'Failed to delete file');
    }
  }
};
