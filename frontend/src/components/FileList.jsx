import React, { useState, useEffect } from 'react';
import {
  Table,
  Button,
  message,
  Popconfirm,
  Tag,
  Space,
  Card,
  Typography,
  Tooltip,
  Badge
} from 'antd';
import {
  DownloadOutlined,
  SyncOutlined,
  DeleteOutlined,
  FolderOpenOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  ExclamationCircleOutlined
} from '@ant-design/icons';
import { getFileList, deleteFile } from '../api/fileApi';
import './FileList.css';

const { Title, Text } = Typography;

const FileList = ({ refreshTrigger }) => {
  const [files, setFiles] = useState([]);
  const [localFiles, setLocalFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [downloadingFiles, setDownloadingFiles] = useState(new Set());
  const [syncingFiles, setSyncingFiles] = useState(new Set());

  /**
   * Format file size for display
   */
  const formatFileSize = (bytes) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
  };

  /**
   * Format date for display
   */
  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  /**
   * Load files from backend
   */
  const loadFiles = async () => {
    setLoading(true);
    try {
      const fileData = await getFileList();
      setFiles(fileData);

      // Load local files if electron API is available
      if (window.electron && window.electron.getLocalFiles) {
        const localFileData = await window.electron.getLocalFiles();
        setLocalFiles(localFileData.map(f => f.filename));
      }
    } catch (error) {
      message.error(`Failed to load files: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  /**
   * Handle file download
   */
  const handleDownload = async (filename) => {
    if (!window.electron || !window.electron.downloadFile) {
      message.error('Download functionality is only available in Electron app');
      return;
    }

    setDownloadingFiles(prev => new Set(prev).add(filename));
    try {
      const result = await window.electron.downloadFile(filename);
      message.success(`Downloaded ${filename} to aq_files folder`);

      // Update local files list
      setLocalFiles(prev => [...prev, filename]);
    } catch (error) {
      message.error(`Download failed: ${error.message}`);
    } finally {
      setDownloadingFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(filename);
        return newSet;
      });
    }
  };

  /**
   * Handle file sync
   */
  const handleSync = async (filename) => {
    if (!window.electron || !window.electron.syncFile) {
      message.error('Sync functionality is only available in Electron app');
      return;
    }

    setSyncingFiles(prev => new Set(prev).add(filename));
    try {
      await window.electron.syncFile(filename);
      message.success(`Synced ${filename} successfully`);
      await loadFiles(); // Refresh file list
    } catch (error) {
      message.error(`Sync failed: ${error.message}`);
    } finally {
      setSyncingFiles(prev => {
        const newSet = new Set(prev);
        newSet.delete(filename);
        return newSet;
      });
    }
  };

  /**
   * Handle file deletion
   */
  const handleDelete = async (filename) => {
    try {
      await deleteFile(filename);
      message.success(`Deleted ${filename} successfully`);
      await loadFiles(); // Refresh file list

      // Remove from local files list
      setLocalFiles(prev => prev.filter(f => f !== filename));
    } catch (error) {
      message.error(`Delete failed: ${error.message}`);
    }
  };

  /**
   * Open aq_files folder
   */
  const handleOpenFolder = async () => {
    if (!window.electron || !window.electron.openFileLocation) {
      message.error('This feature is only available in Electron app');
      return;
    }

    try {
      await window.electron.openFileLocation();
    } catch (error) {
      message.error(`Failed to open folder: ${error.message}`);
    }
  };

  /**
   * Check if file is downloaded locally
   */
  const isDownloaded = (filename) => {
    return localFiles.includes(filename);
  };

  // Load files on mount and when refreshTrigger changes
  useEffect(() => {
    loadFiles();
  }, [refreshTrigger]);

  // Setup event listeners for file changes and sync events
  useEffect(() => {
    if (!window.electron) return;

    let cleanupFileChanged, cleanupFileSynced, cleanupFileSyncError;

    // Listen for file changes
    if (window.electron.onFileChanged) {
      cleanupFileChanged = window.electron.onFileChanged((data) => {
        message.info(
          `File changed: ${data.filename}. Auto-sync will happen in 2 seconds...`,
          3
        );
      });
    }

    // Listen for successful syncs
    if (window.electron.onFileSynced) {
      cleanupFileSynced = window.electron.onFileSynced((data) => {
        message.success(`File synced: ${data.filename}`, 2);
        loadFiles(); // Refresh file list
      });
    }

    // Listen for sync errors
    if (window.electron.onFileSyncError) {
      cleanupFileSyncError = window.electron.onFileSyncError((data) => {
        message.error(`Sync error for ${data.filename}: ${data.error}`);
      });
    }

    // Cleanup on unmount
    return () => {
      if (cleanupFileChanged) cleanupFileChanged();
      if (cleanupFileSynced) cleanupFileSynced();
      if (cleanupFileSyncError) cleanupFileSyncError();
    };
  }, []);

  // Table columns
  const columns = [
    {
      title: 'Filename',
      dataIndex: 'filename',
      key: 'filename',
      sorter: (a, b) => a.filename.localeCompare(b.filename),
      render: (text, record) => (
        <Space>
          <Text strong>{text}</Text>
          {isDownloaded(text) && (
            <Tooltip title="Downloaded to aq_files folder">
              <Tag color="success" icon={<CheckCircleOutlined />}>
                Local
              </Tag>
            </Tooltip>
          )}
        </Space>
      ),
    },
    {
      title: 'Size',
      dataIndex: 'size',
      key: 'size',
      sorter: (a, b) => a.size - b.size,
      render: (size) => formatFileSize(size),
      width: 120,
    },
    {
      title: 'Type',
      dataIndex: 'mimetype',
      key: 'mimetype',
      ellipsis: true,
      width: 180,
    },
    {
      title: 'Upload Date',
      dataIndex: 'uploadDate',
      key: 'uploadDate',
      sorter: (a, b) => new Date(a.uploadDate) - new Date(b.uploadDate),
      render: (date) => formatDate(date),
      width: 200,
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 250,
      render: (_, record) => {
        const downloaded = isDownloaded(record.filename);
        const downloading = downloadingFiles.has(record.filename);
        const syncing = syncingFiles.has(record.filename);

        return (
          <Space size="small">
            {!downloaded ? (
              <Tooltip title="Download to aq_files folder">
                <Button
                  type="primary"
                  size="small"
                  icon={<DownloadOutlined />}
                  onClick={() => handleDownload(record.filename)}
                  loading={downloading}
                  disabled={downloading}
                >
                  Download
                </Button>
              </Tooltip>
            ) : (
              <Tooltip title="Sync changes to server">
                <Button
                  type="default"
                  size="small"
                  icon={<SyncOutlined />}
                  onClick={() => handleSync(record.filename)}
                  loading={syncing}
                  disabled={syncing}
                >
                  Sync
                </Button>
              </Tooltip>
            )}

            <Popconfirm
              title="Delete this file?"
              description="This will permanently delete the file from the server."
              onConfirm={() => handleDelete(record.filename)}
              okText="Yes"
              cancelText="No"
              okButtonProps={{ danger: true }}
            >
              <Tooltip title="Delete from server">
                <Button
                  danger
                  size="small"
                  icon={<DeleteOutlined />}
                />
              </Tooltip>
            </Popconfirm>
          </Space>
        );
      },
    },
  ];

  return (
    <div className="file-list-container">
      <Card className="file-list-card">
        <div className="file-list-header">
          <div>
            <Title level={2}>Uploaded Files</Title>
            <Text type="secondary">
              Manage your uploaded files - download, sync, or delete
            </Text>
          </div>
          <Space>
            {window.electron && window.electron.openFileLocation && (
              <Button
                icon={<FolderOpenOutlined />}
                onClick={handleOpenFolder}
              >
                Open Local Folder
              </Button>
            )}
            <Button
              type="primary"
              icon={<SyncOutlined />}
              onClick={loadFiles}
              loading={loading}
            >
              Refresh
            </Button>
          </Space>
        </div>

        <Table
          columns={columns}
          dataSource={files}
          rowKey="filename"
          loading={loading}
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showTotal: (total) => `Total ${total} files`,
          }}
          locale={{
            emptyText: 'No files uploaded yet',
          }}
        />

        {window.electron && (
          <div className="file-sync-info">
            <Space>
              <ExclamationCircleOutlined style={{ color: '#1890ff' }} />
              <Text type="secondary">
                Files downloaded to aq_files folder will be automatically synced
                when you edit them with external tools (2 second delay after last change)
              </Text>
            </Space>
          </div>
        )}
      </Card>
    </div>
  );
};

export default FileList;
