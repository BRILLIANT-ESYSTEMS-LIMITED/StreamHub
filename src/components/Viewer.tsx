import React, { useState, useRef, useEffect } from 'react';
import { 
  Users, 
  ArrowLeft, 
  Wifi, 
  WifiOff, 
  Volume2, 
  VolumeX,
  Maximize,
  AlertCircle
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';

interface ViewerProps {
  roomId: string;
  onBack: () => void;
}

interface ConnectionInfo {
  status: 'disconnected' | 'connecting' | 'connected' | 'error';
  quality: 'excellent' | 'good' | 'poor' | 'unknown';
  viewerCount: number;
}

const Viewer: React.FC<ViewerProps> = ({ roomId, onBack }) => {
  const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo>({
    status: 'disconnected',
    quality: 'unknown',
    viewerCount: 0
  });
  const [isStreamActive, setIsStreamActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);

  useEffect(() => {
    initializeConnection();
    return () => cleanup();
  }, [roomId]);

  const initializeConnection = async () => {
    try {
      setConnectionInfo(prev => ({ ...prev, status: 'connecting' }));
      setError(null);

      // Initialize socket connection
      socketRef.current = io('http://localhost:3001');
      
      socketRef.current.on('room-joined', ({ viewerCount }) => {
        setConnectionInfo(prev => ({ 
          ...prev, 
          status: 'connected',
          viewerCount 
        }));
        setupPeerConnection();
      });

      socketRef.current.on('viewer-count-updated', ({ viewerCount }) => {
        setConnectionInfo(prev => ({ ...prev, viewerCount }));
      });

      socketRef.current.on('stream-started', () => {
        setIsStreamActive(true);
      });

      socketRef.current.on('stream-stopped', () => {
        setIsStreamActive(false);
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
      });

      socketRef.current.on('broadcaster-disconnected', () => {
        setError('Broadcaster has disconnected');
        setIsStreamActive(false);
        setConnectionInfo(prev => ({ 
          ...prev, 
          status: 'error',
          viewerCount: 0 
        }));
      });

      socketRef.current.on('offer', ({ offer, senderId }) => {
        handleOffer(offer, senderId);
      });

      socketRef.current.on('ice-candidate', ({ candidate, senderId }) => {
        handleIceCandidate(candidate);
      });

      socketRef.current.on('error', ({ message }) => {
        setError(message);
        setConnectionInfo(prev => ({ ...prev, status: 'error' }));
      });

      // Join the room
      socketRef.current.emit('join-room', { roomId });

    } catch (error) {
      console.error('Connection error:', error);
      setError('Failed to connect to the stream');
      setConnectionInfo(prev => ({ ...prev, status: 'error' }));
    }
  };

  const setupPeerConnection = () => {
    peerConnectionRef.current = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    // Handle incoming stream
    peerConnectionRef.current.ontrack = (event) => {
      if (videoRef.current && event.streams[0]) {
        videoRef.current.srcObject = event.streams[0];
        setIsStreamActive(true);
        setConnectionInfo(prev => ({ ...prev, quality: 'excellent' }));
      }
    };

    // Handle ICE candidates
    peerConnectionRef.current.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('ice-candidate', {
          candidate: event.candidate,
          targetId: 'broadcaster' // Will be updated by server
        });
      }
    };

    // Monitor connection state
    peerConnectionRef.current.onconnectionstatechange = () => {
      const state = peerConnectionRef.current?.connectionState;
      console.log('Peer connection state:', state);
      
      if (state === 'connected') {
        setConnectionInfo(prev => ({ ...prev, quality: 'excellent' }));
      } else if (state === 'disconnected' || state === 'failed') {
        setConnectionInfo(prev => ({ ...prev, quality: 'poor' }));
      }
    };
  };

  const handleOffer = async (offer: RTCSessionDescriptionInit, senderId: string) => {
    if (!peerConnectionRef.current) return;

    try {
      await peerConnectionRef.current.setRemoteDescription(offer);
      const answer = await peerConnectionRef.current.createAnswer();
      await peerConnectionRef.current.setLocalDescription(answer);

      if (socketRef.current) {
        socketRef.current.emit('answer', {
          answer,
          targetId: senderId
        });
      }
    } catch (error) {
      console.error('Error handling offer:', error);
    }
  };

  const handleIceCandidate = async (candidate: RTCIceCandidateInit) => {
    if (peerConnectionRef.current) {
      try {
        await peerConnectionRef.current.addIceCandidate(candidate);
      } catch (error) {
        console.error('Error adding ICE candidate:', error);
      }
    }
  };

  const toggleMute = () => {
    if (videoRef.current) {
      videoRef.current.muted = !isMuted;
      setIsMuted(!isMuted);
    }
  };

  const toggleFullscreen = () => {
    if (!isFullscreen && containerRef.current) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else if (isFullscreen) {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const cleanup = () => {
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
  };

  const getStatusColor = () => {
    switch (connectionInfo.status) {
      case 'connected': return 'text-green-400';
      case 'connecting': return 'text-yellow-400';
      case 'error': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  const getQualityColor = () => {
    switch (connectionInfo.quality) {
      case 'excellent': return 'text-green-400';
      case 'good': return 'text-yellow-400';
      case 'poor': return 'text-red-400';
      default: return 'text-gray-400';
    }
  };

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900 flex items-center justify-center">
        <div className="text-center">
          <AlertCircle className="h-16 w-16 text-red-400 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-white mb-4">Connection Error</h2>
          <p className="text-gray-300 mb-6">{error}</p>
          <button
            onClick={onBack}
            className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg font-semibold transition-colors"
          >
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900">
      <div className="container mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="flex items-center text-gray-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back to Home
          </button>
          
          <div className="flex items-center space-x-6 text-white">
            <div className="flex items-center">
              <Users className="h-5 w-5 mr-2" />
              <span>{connectionInfo.viewerCount} viewers</span>
            </div>
            
            <div className={`flex items-center ${getStatusColor()}`}>
              {connectionInfo.status === 'connected' ? (
                <Wifi className="h-5 w-5 mr-2" />
              ) : (
                <WifiOff className="h-5 w-5 mr-2" />
              )}
              <span className="capitalize">{connectionInfo.status}</span>
            </div>
          </div>
        </div>

        {/* Main Video Area */}
        <div 
          ref={containerRef}
          className="bg-black rounded-2xl overflow-hidden relative aspect-video max-w-6xl mx-auto"
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            className="w-full h-full object-cover"
            muted={isMuted}
          />
          
          {!isStreamActive && (
            <div className="absolute inset-0 flex items-center justify-center bg-gray-800/50">
              <div className="text-center">
                {connectionInfo.status === 'connecting' ? (
                  <>
                    <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-400 border-t-transparent mx-auto mb-4"></div>
                    <p className="text-gray-300 text-lg">Connecting to stream...</p>
                    <p className="text-gray-400 text-sm mt-2">Room: {roomId}</p>
                  </>
                ) : (
                  <>
                    <WifiOff className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-300 text-lg">Waiting for stream...</p>
                    <p className="text-gray-400 text-sm mt-2">Room: {roomId}</p>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Video Controls Overlay */}
          {isStreamActive && (
            <div className="absolute bottom-4 left-4 right-4">
              <div className="bg-black/70 backdrop-blur-sm rounded-lg p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <span className="text-white font-semibold">Room: {roomId}</span>
                    <div className={`flex items-center text-sm ${getQualityColor()}`}>
                      <div className="w-2 h-2 rounded-full bg-current mr-2"></div>
                      Quality: {connectionInfo.quality}
                    </div>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      onClick={toggleMute}
                      className="p-2 bg-white/20 hover:bg-white/30 rounded transition-colors"
                    >
                      {isMuted ? (
                        <VolumeX className="h-5 w-5 text-white" />
                      ) : (
                        <Volume2 className="h-5 w-5 text-white" />
                      )}
                    </button>

                    <button
                      onClick={toggleFullscreen}
                      className="p-2 bg-white/20 hover:bg-white/30 rounded transition-colors"
                    >
                      <Maximize className="h-5 w-5 text-white" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Stream Info */}
        <div className="max-w-6xl mx-auto mt-6">
          <div className="grid md:grid-cols-3 gap-4">
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20">
              <div className="flex items-center justify-between">
                <span className="text-gray-300">Connection Status</span>
                <span className={`font-semibold ${getStatusColor()}`}>
                  {connectionInfo.status}
                </span>
              </div>
            </div>
            
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20">
              <div className="flex items-center justify-between">
                <span className="text-gray-300">Stream Quality</span>
                <span className={`font-semibold ${getQualityColor()}`}>
                  {connectionInfo.quality}
                </span>
              </div>
            </div>
            
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-4 border border-white/20">
              <div className="flex items-center justify-between">
                <span className="text-gray-300">Total Viewers</span>
                <span className="text-white font-semibold">
                  {connectionInfo.viewerCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Viewer;