# Real-time Video Streaming Application

A production-ready real-time video streaming web application built with React, WebRTC, WebSockets, and ffmpeg.wasm. Enables one broadcaster to stream live video to multiple viewers with low latency.

## 🚀 Features

### Broadcaster Interface
- **Camera Access & Preview**: Real-time webcam preview with quality controls
- **Stream Management**: Start/stop streaming with visual feedback
- **Quality Settings**: Adjustable resolution (480p/720p/1080p), bitrate (500-5000 kbps), and frame rate (15-60 fps)
- **Connection Monitoring**: Real-time viewer count and connection quality indicators
- **Room Management**: Auto-generated room codes for stream access

### Viewer Interface
- **Live Video Player**: High-quality video playback with custom controls
- **Connection Quality**: Real-time quality monitoring and status indicators
- **Interactive Controls**: Mute/unmute audio, fullscreen mode
- **Multi-viewer Support**: Simultaneous viewing with live viewer count
- **Mobile Responsive**: Optimized for mobile and desktop viewing

### Technical Capabilities
- **Low Latency Streaming**: Target <3 seconds using WebRTC
- **Video Processing**: ffmpeg.wasm integration for encoding/transcoding
- **Concurrent Viewers**: Support for 10+ simultaneous viewers
- **Error Handling**: Comprehensive error handling for connection failures
- **Browser Compatibility**: Works in modern browsers supporting WebRTC

## 🏗️ Architecture

### Core Components
1. **WebRTC Peer Connections**: Direct browser-to-browser streaming
2. **WebSocket Signaling Server**: Connection coordination and room management
3. **ffmpeg.wasm Video Processor**: Client-side video encoding and optimization
4. **React Frontend**: Modern UI with responsive design
5. **Room-based Access**: Secure stream access with generated room codes

### Data Flow
```
Broadcaster → WebRTC → Signaling Server → WebRTC → Viewers
     ↓
ffmpeg.wasm (video processing)
     ↓
Optimized stream to multiple viewers
```

## 🛠️ Setup Instructions

### Prerequisites
- Node.js 18+ 
- Modern browser with WebRTC support
- Camera access permissions

### Installation

1. **Install Dependencies**
```bash
npm install
```

2. **Start Development Server**
```bash
npm run dev
```

This starts both the signaling server (port 3001) and the React client (port 5173).

3. **Access the Application**
- Open `http://localhost:5173` in your browser
- Choose "Start Broadcasting" to create a stream
- Use "Join Stream" with the room code to view streams

### Production Deployment

1. **Build the Client**
```bash
npm run build
```

2. **Deploy Signaling Server**
- The signaling server (`server/signaling-server.js`) needs to be deployed to a Node.js hosting service
- Update WebSocket connection URLs in the client components
- Ensure CORS is properly configured for your domain

## 📋 Browser Compatibility

### Minimum Requirements
- **Chrome**: 70+
- **Firefox**: 65+
- **Safari**: 14+
- **Edge**: 79+

### Required Features
- WebRTC APIs (RTCPeerConnection, getUserMedia)
- WebSocket support
- WebAssembly (for ffmpeg.wasm)
- Modern JavaScript (ES2020+)

### Mobile Support
- iOS Safari 14+
- Chrome Mobile 70+
- Firefox Mobile 65+

## 🔧 Configuration

### Stream Quality Settings
```javascript
// Default settings
{
  resolution: '720p',    // 480p, 720p, 1080p
  bitrate: 1000,        // 500-5000 kbps
  frameRate: 30         // 15, 24, 30, 60 fps
}
```

### WebRTC Configuration
```javascript
// ICE servers for NAT traversal
{
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
}
```

## 🚨 Known Limitations

1. **Network Requirements**: Requires stable internet connection for quality streaming
2. **Browser Permissions**: Camera access must be granted by users
3. **Firewall Traversal**: May require TURN servers for some network configurations
4. **Mobile Performance**: Video processing intensive on mobile devices
5. **Concurrent Limit**: Performance degrades beyond 15-20 concurrent viewers

## 🔍 Troubleshooting

### Common Issues

**Camera Access Denied**
- Ensure HTTPS connection (required for camera access)
- Check browser permissions for camera/microphone
- Verify no other applications are using the camera

**Connection Failed**
- Check firewall settings
- Ensure signaling server is running and accessible
- Try different ICE servers if behind restrictive firewall

**Poor Video Quality**
- Reduce bitrate and resolution settings
- Check network bandwidth and stability
- Close other bandwidth-intensive applications

**ffmpeg.wasm Loading Issues**
- Ensure stable internet connection for initial load
- Clear browser cache and reload
- Check browser console for specific error messages

## 📚 API Reference

### Signaling Server Events

**Broadcaster Events**
- `create-room`: Create a new streaming room
- `start-stream`: Notify viewers stream has started
- `stop-stream`: Notify viewers stream has stopped

**Viewer Events**
- `join-room`: Join an existing room
- `viewer-joined`: New viewer connected
- `viewer-left`: Viewer disconnected

**WebRTC Signaling**
- `offer`: WebRTC offer exchange
- `answer`: WebRTC answer exchange
- `ice-candidate`: ICE candidate exchange

This streaming application provides a solid foundation for real-time video communication and can be extended with additional features like chat, recording, or advanced video effects.