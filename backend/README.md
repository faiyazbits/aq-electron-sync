# AQ Electron Backend

Backend server for the AQ Electron application. Handles file uploads, storage, and metadata management.

## Features

- File upload with automatic overwrite support
- Metadata storage in JSON file
- RESTful API endpoints
- CORS support for Electron app
- Configurable file size limits
- Error handling and validation
- File download support

## Tech Stack

- Node.js with ES6 modules
- Express.js
- Multer (file uploads)
- CORS
- dotenv (environment variables)

## Prerequisites

- Node.js (v14 or higher)
- pnpm package manager

## Installation

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
pnpm install
```

3. Create `.env` file from example:
```bash
cp .env.example .env
```

4. Configure environment variables in `.env` as needed.

## Configuration

Create a `.env` file in the backend directory with the following variables:

```env
# Server Configuration
PORT=3001

# File Upload Configuration
MAX_FILE_SIZE=52428800    # 50MB in bytes
UPLOAD_DIR=uploads

# CORS Configuration
CORS_ORIGIN=http://localhost:3000
```

### Environment Variables

- `PORT`: Server port (default: 3001)
- `MAX_FILE_SIZE`: Maximum file size in bytes (default: 52428800 = 50MB)
- `UPLOAD_DIR`: Directory to store uploaded files (default: uploads)
- `CORS_ORIGIN`: Allowed CORS origin (default: *)

## Running the Server

### Development mode (with auto-restart):
```bash
pnpm run dev
```

### Production mode:
```bash
pnpm start
```

The server will start on `http://localhost:3001` (or the port specified in .env).

## API Endpoints

### Health Check
```
GET /health
```
Returns server status and uptime.

**Response:**
```json
{
  "success": true,
  "message": "Server is running",
  "timestamp": "2025-11-04T12:00:00.000Z",
  "uptime": 123.45
}
```

### Upload File
```
POST /api/upload
```
Upload a file. If a file with the same name exists, it will be overwritten.

**Request:**
- Method: POST
- Content-Type: multipart/form-data
- Body: Form data with 'file' field

**Example using curl:**
```bash
curl -X POST http://localhost:3001/api/upload \
  -F "file=@/path/to/your/file.pdf"
```

**Response:**
```json
{
  "success": true,
  "message": "File uploaded successfully",
  "file": {
    "filename": "file.pdf",
    "originalName": "file.pdf",
    "size": 12345,
    "mimetype": "application/pdf",
    "uploadDate": "2025-11-04T12:00:00.000Z",
    "path": "/absolute/path/to/uploads/file.pdf",
    "lastModified": "2025-11-04T12:00:00.000Z"
  }
}
```

### List All Files
```
GET /api/files
```
Get list of all uploaded files with metadata.

**Response:**
```json
{
  "success": true,
  "count": 2,
  "files": [
    {
      "filename": "file1.pdf",
      "originalName": "file1.pdf",
      "size": 12345,
      "mimetype": "application/pdf",
      "uploadDate": "2025-11-04T12:00:00.000Z",
      "path": "/absolute/path/to/uploads/file1.pdf",
      "lastModified": "2025-11-04T12:00:00.000Z"
    },
    {
      "filename": "file2.jpg",
      "originalName": "file2.jpg",
      "size": 54321,
      "mimetype": "image/jpeg",
      "uploadDate": "2025-11-04T12:05:00.000Z",
      "path": "/absolute/path/to/uploads/file2.jpg",
      "lastModified": "2025-11-04T12:05:00.000Z"
    }
  ]
}
```

### Get File Metadata
```
GET /api/files/:filename
```
Get metadata for a specific file.

**Example:**
```bash
curl http://localhost:3001/api/files/file.pdf
```

**Response:**
```json
{
  "success": true,
  "file": {
    "filename": "file.pdf",
    "originalName": "file.pdf",
    "size": 12345,
    "mimetype": "application/pdf",
    "uploadDate": "2025-11-04T12:00:00.000Z",
    "path": "/absolute/path/to/uploads/file.pdf",
    "lastModified": "2025-11-04T12:00:00.000Z"
  }
}
```

### Download File
```
GET /api/download/:filename
```
Download a specific file.

**Example:**
```bash
curl -O http://localhost:3001/api/download/file.pdf
```

**Response:**
- Returns the file with appropriate headers
- Content-Disposition: attachment; filename="original-filename.pdf"
- Content-Type: file's mimetype

### Delete File
```
DELETE /api/files/:filename
```
Delete a file and its metadata.

**Example:**
```bash
curl -X DELETE http://localhost:3001/api/files/file.pdf
```

**Response:**
```json
{
  "success": true,
  "message": "File deleted successfully",
  "filename": "file.pdf"
}
```

## Error Responses

All error responses follow this format:

```json
{
  "success": false,
  "error": "Error Type",
  "message": "Detailed error message"
}
```

### Common HTTP Status Codes

- `200 OK`: Request successful
- `201 Created`: File uploaded successfully
- `400 Bad Request`: Invalid request (missing file, validation error)
- `404 Not Found`: File or route not found
- `413 Payload Too Large`: File size exceeds limit
- `500 Internal Server Error`: Server error

## Project Structure

```
backend/
├── routes/
│   └── fileRoutes.js          # API route handlers
├── middleware/
│   └── errorHandler.js        # Error handling middleware
├── utils/
│   └── metadata.js            # Metadata management functions
├── uploads/                   # Uploaded files storage
│   └── .gitkeep              # Keep directory in git
├── server.js                  # Main server file
├── metadata.json             # File metadata (auto-created)
├── .env                      # Environment variables (not in git)
├── .env.example              # Example environment variables
├── .gitignore               # Git ignore rules
├── package.json             # Project dependencies
└── README.md                # This file
```

## File Storage

- **Uploaded Files**: Stored in `uploads/` directory (configurable via UPLOAD_DIR)
- **Metadata**: Stored in `metadata.json` at the root of backend directory
- **File Overwrites**: When uploading a file with the same name, both the file and metadata are updated

## Metadata Structure

Metadata is stored as a JSON object with filenames as keys:

```json
{
  "file1.pdf": {
    "filename": "file1.pdf",
    "originalName": "file1.pdf",
    "size": 12345,
    "mimetype": "application/pdf",
    "uploadDate": "2025-11-04T12:00:00.000Z",
    "path": "/absolute/path/to/uploads/file1.pdf",
    "lastModified": "2025-11-04T12:00:00.000Z"
  },
  "file2.jpg": {
    "filename": "file2.jpg",
    "originalName": "file2.jpg",
    "size": 54321,
    "mimetype": "image/jpeg",
    "uploadDate": "2025-11-04T12:05:00.000Z",
    "path": "/absolute/path/to/uploads/file2.jpg",
    "lastModified": "2025-11-04T12:05:00.000Z"
  }
}
```

## Testing with curl

### Upload a file:
```bash
curl -X POST http://localhost:3001/api/upload \
  -F "file=@/path/to/your/file.pdf"
```

### List all files:
```bash
curl http://localhost:3001/api/files
```

### Get file metadata:
```bash
curl http://localhost:3001/api/files/filename.pdf
```

### Download a file:
```bash
curl -O http://localhost:3001/api/download/filename.pdf
```

### Delete a file:
```bash
curl -X DELETE http://localhost:3001/api/files/filename.pdf
```

## Testing with Postman

1. **Upload File:**
   - Method: POST
   - URL: `http://localhost:3001/api/upload`
   - Body: form-data
   - Key: `file` (type: File)
   - Value: Select file to upload

2. **List Files:**
   - Method: GET
   - URL: `http://localhost:3001/api/files`

3. **Get File Metadata:**
   - Method: GET
   - URL: `http://localhost:3001/api/files/yourfile.pdf`

4. **Download File:**
   - Method: GET
   - URL: `http://localhost:3001/api/download/yourfile.pdf`

5. **Delete File:**
   - Method: DELETE
   - URL: `http://localhost:3001/api/files/yourfile.pdf`

## Logging

The server logs:
- All incoming requests with timestamp
- File upload events
- Metadata operations
- Errors and warnings

Logs are written to console (stdout/stderr).

## Security Considerations

1. **File Size Limits**: Configured via MAX_FILE_SIZE to prevent DoS attacks
2. **CORS**: Configure CORS_ORIGIN to restrict access to trusted origins
3. **File Validation**: Consider adding file type validation in production
4. **Path Traversal**: Filenames are not sanitized - consider adding sanitization for production
5. **Authentication**: No authentication implemented - add as needed for production

## Troubleshooting

### Port already in use
If you see "EADDRINUSE" error, change the PORT in .env file or stop the process using that port.

### File upload fails
- Check MAX_FILE_SIZE limit
- Verify uploads directory exists and has write permissions
- Check available disk space

### Metadata file corruption
Delete `metadata.json` and restart the server. It will be recreated automatically.

## Development

### Adding new endpoints
1. Add route handler in `routes/fileRoutes.js`
2. Update this README with new endpoint documentation

### Modifying metadata structure
Update the metadata object in `routes/fileRoutes.js` and `utils/metadata.js`

## License

ISC
