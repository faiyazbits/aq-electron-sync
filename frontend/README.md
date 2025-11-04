# AverQ Electron Frontend

This is the frontend application for AverQ, built with React and Electron. It provides a desktop application interface that connects to a separately running Express backend.

## Architecture

This application follows a **SEPARATE architecture**:
- **Frontend (Electron + React)**: Runs as a desktop application (this folder)
- **Backend (Express)**: Runs independently on a separate port (e.g., http://localhost:3001)

The Electron app communicates with the backend via HTTP requests.

## Technology Stack

- **React 19**: UI framework
- **Electron 39**: Desktop application framework
- **JavaScript**: Programming language (no TypeScript)
- **pnpm**: Package manager
- **electron-builder**: Application packaging and distribution

## Prerequisites

Before you begin, ensure you have installed:
- Node.js (v18 or higher recommended)
- pnpm (v8 or higher)

Install pnpm globally if you haven't:
```bash
npm install -g pnpm
```

## Installation

1. Install dependencies:
```bash
pnpm install
```

## Development

### Running in Development Mode

To run the application in development mode:

```bash
pnpm electron:dev
```

This command will:
1. Start the React development server on http://localhost:3000
2. Wait for the dev server to be ready
3. Launch the Electron application

**Note**: Make sure your backend server is running separately on the configured port (default: http://localhost:3001) before starting the frontend.

### Running Only React Dev Server

If you just want to run the React app in a browser:

```bash
pnpm start
```

## Building

### Build for Production

To build the application for your current platform:

```bash
pnpm electron:build
```

### Platform-Specific Builds

Build for specific platforms:

```bash
# Windows
pnpm electron:build:win

# macOS
pnpm electron:build:mac

# Linux
pnpm electron:build:linux
```

Built applications will be in the `dist/` folder.

## Project Structure

```
frontend/
├── public/           # Static files
├── src/             # React source code
├── main.js          # Electron main process
├── preload.js       # Electron preload script (secure IPC bridge)
├── package.json     # Dependencies and scripts
└── README.md        # This file
```

## Security Features

This application implements Electron security best practices:

- **Context Isolation**: Enabled to protect against prototype pollution
- **Node Integration**: Disabled in renderer process
- **Sandbox**: Enabled for additional security
- **Preload Script**: Secure bridge for IPC communication
- **Navigation Protection**: Blocks unauthorized navigation
- **Window Protection**: Prevents opening new windows

## Environment Variables

You can create a `.env` file in the frontend directory for environment-specific configuration:

```
REACT_APP_BACKEND_URL=http://localhost:3001
```

Access in React code:
```javascript
const backendUrl = process.env.REACT_APP_BACKEND_URL;
```

## Backend Communication

The frontend is configured to communicate with a backend running on a separate port.

### Example API Call from React

```javascript
async function fetchData() {
  const response = await fetch('http://localhost:3001/api/endpoint');
  const data = await response.json();
  return data;
}
```

### Example Using Electron IPC (Optional)

For enhanced security, you can route backend calls through the Electron main process:

1. Update `main.js` to add IPC handlers
2. Update `preload.js` to expose APIs
3. Use the exposed APIs in your React components

## Scripts Reference

- `pnpm start` - Run React dev server only
- `pnpm build` - Build React app for production
- `pnpm test` - Run tests
- `pnpm electron` - Run Electron (requires pre-built React app)
- `pnpm electron:dev` - Run in development mode (recommended)
- `pnpm electron:build` - Build for current platform
- `pnpm electron:build:win` - Build for Windows
- `pnpm electron:build:mac` - Build for macOS
- `pnpm electron:build:linux` - Build for Linux

## Troubleshooting

### Port Already in Use

If you get a port conflict error, ensure no other process is using port 3000:

```bash
# macOS/Linux
lsof -ti:3000 | xargs kill -9

# Windows
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### Electron Won't Start

1. Make sure the React dev server is running first
2. Check that wait-on successfully connects to http://localhost:3000
3. Look for errors in the terminal

### Backend Connection Issues

1. Verify the backend server is running
2. Check the backend URL/port configuration
3. Look for CORS issues in the browser console

## Additional Resources

- [React Documentation](https://react.dev)
- [Electron Documentation](https://www.electronjs.org/docs)
- [electron-builder Documentation](https://www.electron.build)
- [Create React App Documentation](https://create-react-app.dev)

## License

[Your License Here]
