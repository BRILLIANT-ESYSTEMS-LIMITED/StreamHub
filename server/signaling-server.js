import { Server } from 'socket.io';
import { createServer } from 'http';

const httpServer = createServer();
const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Store active rooms and their participants
const rooms = new Map();
const broadcasters = new Map();

class Room {
  constructor(id, broadcaster) {
    this.id = id;
    this.broadcaster = broadcaster;
    this.viewers = new Set();
    this.createdAt = new Date();
  }

  addViewer(viewerId) {
    this.viewers.add(viewerId);
  }

  removeViewer(viewerId) {
    this.viewers.delete(viewerId);
  }

  getViewerCount() {
    return this.viewers.size;
  }
}

io.on('connection', (socket) => {
  console.log(`Client connected: ${socket.id}`);

  // Broadcaster wants to create a room
  socket.on('create-room', (data) => {
    const roomId = generateRoomId();
    const room = new Room(roomId, socket.id);
    
    rooms.set(roomId, room);
    broadcasters.set(socket.id, roomId);
    
    socket.join(roomId);
    socket.emit('room-created', { roomId });
    
    console.log(`Room created: ${roomId} by ${socket.id}`);
  });

  // Viewer wants to join a room
  socket.on('join-room', (data) => {
    const { roomId } = data;
    const room = rooms.get(roomId);
    
    if (!room) {
      socket.emit('error', { message: 'Room not found' });
      return;
    }

    room.addViewer(socket.id);
    socket.join(roomId);
    
    // Notify the broadcaster about new viewer
    socket.to(room.broadcaster).emit('viewer-joined', { 
      viewerId: socket.id,
      viewerCount: room.getViewerCount()
    });
    
    // Notify all viewers about viewer count update
    socket.to(roomId).emit('viewer-count-updated', { 
      viewerCount: room.getViewerCount() 
    });
    
    socket.emit('room-joined', { 
      roomId,
      viewerCount: room.getViewerCount()
    });
    
    console.log(`Viewer ${socket.id} joined room ${roomId}`);
  });

  // WebRTC signaling
  socket.on('offer', (data) => {
    const { roomId, offer, targetId } = data;
    socket.to(targetId).emit('offer', { 
      offer, 
      senderId: socket.id 
    });
  });

  socket.on('answer', (data) => {
    const { answer, targetId } = data;
    socket.to(targetId).emit('answer', { 
      answer, 
      senderId: socket.id 
    });
  });

  socket.on('ice-candidate', (data) => {
    const { candidate, targetId } = data;
    socket.to(targetId).emit('ice-candidate', { 
      candidate, 
      senderId: socket.id 
    });
  });

  // Broadcaster starts streaming
  socket.on('start-stream', (data) => {
    const roomId = broadcasters.get(socket.id);
    if (roomId) {
      socket.to(roomId).emit('stream-started');
      console.log(`Stream started in room ${roomId}`);
    }
  });

  // Broadcaster stops streaming
  socket.on('stop-stream', (data) => {
    const roomId = broadcasters.get(socket.id);
    if (roomId) {
      socket.to(roomId).emit('stream-stopped');
      console.log(`Stream stopped in room ${roomId}`);
    }
  });

  // Handle disconnection
  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
    
    // If broadcaster disconnects, notify viewers and cleanup room
    const roomId = broadcasters.get(socket.id);
    if (roomId) {
      const room = rooms.get(roomId);
      if (room) {
        socket.to(roomId).emit('broadcaster-disconnected');
        rooms.delete(roomId);
      }
      broadcasters.delete(socket.id);
    }
    
    // If viewer disconnects, update viewer count
    for (const [id, room] of rooms.entries()) {
      if (room.viewers.has(socket.id)) {
        room.removeViewer(socket.id);
        
        // Notify broadcaster and other viewers
        socket.to(room.broadcaster).emit('viewer-left', { 
          viewerId: socket.id,
          viewerCount: room.getViewerCount()
        });
        
        socket.to(id).emit('viewer-count-updated', { 
          viewerCount: room.getViewerCount() 
        });
        break;
      }
    }
  });
});

function generateRoomId() {
  return Math.random().toString(36).substring(2, 8).toUpperCase();
}

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
  console.log(`Signaling server running on port ${PORT}`);
});