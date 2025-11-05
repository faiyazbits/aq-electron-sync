import React, { useState } from 'react';
import { Upload, Button, Progress, Alert, message, Card, Typography } from 'antd';
import { InboxOutlined, UploadOutlined } from '@ant-design/icons';
import { uploadFile } from '../api/fileApi';
import FileList from './FileList';
import './FileUpload.css';

const { Dragger } = Upload;
const { Title, Text } = Typography;

// Maximum file size (50MB to match backend limit)
const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50MB in bytes

const FileUpload = () => {
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [error, setError] = useState(null);
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  /**
   * Validate file before upload
   */
  const beforeUpload = (file) => {
    // Check file size
    if (file.size > MAX_FILE_SIZE) {
      message.error(`File size must be less than 50MB`);
      return Upload.LIST_IGNORE; // Prevent upload
    }
    return true; // Allow customRequest to be called
  };

  /**
   * Handle file upload
   */
  const handleUpload = async (file) => {
    setUploading(true);
    setUploadProgress(0);
    setError(null);
    setUploadedFile(null);

    try {
      // Upload file with progress tracking
      const response = await uploadFile(file, (progress) => {
        setUploadProgress(progress);
      });

      // Success
      message.success('File uploaded successfully!');
      setUploadedFile(response.file);
      setUploadProgress(100);

      // Trigger file list refresh
      setRefreshTrigger(prev => prev + 1);
    } catch (err) {
      // Error
      const errorMessage = err.message || 'Failed to upload file';
      setError(errorMessage);
      message.error(errorMessage);
      setUploadProgress(0);
    } finally {
      setUploading(false);
    }
  };

  /**
   * Format file size for display
   */
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  /**
   * Format date for display
   */
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  return (
    <div className="file-upload-container">
      <Card className="upload-card">
        <Title level={2}>File Upload</Title>
        <Text type="secondary">Upload files to the server (Max size: 50MB)</Text>

        <div className="upload-section">
          <Dragger
            name="file"
            multiple={false}
            beforeUpload={beforeUpload}
            customRequest={({ file }) => handleUpload(file)}
            disabled={uploading}
            showUploadList={false}
            accept="*/*"
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined />
            </p>
            <p className="ant-upload-text">
              Click or drag file to this area to upload
            </p>
            <p className="ant-upload-hint">
              Support for a single file upload. Maximum file size is 50MB.
            </p>
          </Dragger>
        </div>

        {/* Upload Progress */}
        {uploading && (
          <div className="progress-section">
            <Progress
              percent={uploadProgress}
              status="active"
              strokeColor={{
                '0%': '#108ee9',
                '100%': '#87d068',
              }}
            />
            <Text type="secondary">Uploading... {uploadProgress}%</Text>
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="error-section">
            <Alert
              message="Upload Failed"
              description={error}
              type="error"
              showIcon
              closable
              onClose={() => setError(null)}
            />
          </div>
        )}

        {/* Success Message with File Details */}
        {uploadedFile && (
          <div className="success-section">
            <Alert
              message="Upload Successful"
              description="Your file has been uploaded successfully!"
              type="success"
              showIcon
            />
            <Card className="file-details-card" size="small">
              <Title level={4}>File Details</Title>
              <div className="file-info">
                <div className="info-row">
                  <Text strong>Filename:</Text>
                  <Text>{uploadedFile.filename}</Text>
                </div>
                <div className="info-row">
                  <Text strong>Original Name:</Text>
                  <Text>{uploadedFile.originalName}</Text>
                </div>
                <div className="info-row">
                  <Text strong>Size:</Text>
                  <Text>{formatFileSize(uploadedFile.size)}</Text>
                </div>
                <div className="info-row">
                  <Text strong>Type:</Text>
                  <Text>{uploadedFile.mimetype}</Text>
                </div>
                <div className="info-row">
                  <Text strong>Upload Date:</Text>
                  <Text>{formatDate(uploadedFile.uploadDate)}</Text>
                </div>
              </div>
            </Card>
          </div>
        )}
      </Card>

      {/* File List Section */}
      <FileList refreshTrigger={refreshTrigger} />
    </div>
  );
};

export default FileUpload;
