import React, { useState, useRef, useEffect } from 'react';
import { 
  Video, 
  VideoOff, 
  Users, 
  Settings, 
  ArrowLeft, 
  Wifi, 
  WifiOff,
  Copy,
  Check
} from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import VideoProcessor from '../utils/VideoProcessor';

interface BroadcasterProps {
  onBack: () => void;
}

interface StreamSettings {
  resolution: string;
  bitrate: number;
  frameRate: number;
}

interface ConnectionInfo {
  status: 'disconnected' | 'connecting' | 'connected';
  quality: 'excellent' | 'good' | 'poor' | 'unknown';
  viewerCount: number;
}

const Broadcaster: React.FC<BroadcasterProps> = ({ onBack }) => {
  const [isStreaming, setIsStreaming] = useState(false);
  const [roomId, setRoomId] = useState('');
  const [connectionInfo, setConnectionInfo] = useState<ConnectionInfo>({
    status: 'disconnected',
    quality: 'unknown',
    viewerCount: 0
  });
  const [showSettings, setShowSettings] = useState(false);
  const [settings, setSettings] = useState<StreamSettings>({
    resolution: '720p',
    bitrate: 1000,
    frameRate: 30
  });
  const [copiedRoomId, setCopiedRoomId] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const socketRef = useRef<Socket | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const videoProcessorRef = useRef<VideoProcessor | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());

  useEffect(() => {
    // Initialize socket connection
    socketRef.current = io('http://localhost:3001');
    
    socketRef.current.on('room-created', ({ roomId }) => {
      setRoomId(roomId);
      setConnectionInfo(prev => ({ ...prev, status: 'connected' }));
    });

    socketRef.current.on('viewer-joined', ({ viewerId, viewerCount }) => {
      setConnectionInfo(prev => ({ ...prev, viewerCount }));
      createPeerConnection(viewerId);
    });

    socketRef.current.on('viewer-left', ({ viewerId, viewerCount }) => {
      setConnectionInfo(prev => ({ ...prev, viewerCount }));
      closePeerConnection(viewerId);
    });

    socketRef.current.on('answer', ({ answer, senderId }) => {
      handleAnswer(answer, senderId);
    });

    socketRef.current.on('ice-candidate', ({ candidate, senderId }) => {
      handleIceCandidate(candidate, senderId);
    });

    return () => {
      cleanup();
    };
  }, []);

  const createRoom = async () => {
    if (socketRef.current) {
      setConnectionInfo(prev => ({ ...prev, status: 'connecting' }));
      socketRef.current.emit('create-room');
    }
  };

  const startStream = async () => {
    try {
      const constraints = getMediaConstraints();
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      
      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }

      // Initialize video processor
      videoProcessorRef.current = new VideoProcessor();
      await videoProcessorRef.current.initialize();

      setIsStreaming(true);
      setConnectionInfo(prev => ({ ...prev, quality: 'excellent' }));

      if (socketRef.current) {
        socketRef.current.emit('start-stream');
      }

      // Create room if not already created
      if (!roomId) {
        createRoom();
      }
    } catch (error) {
      console.error('Error starting stream:', error);
      alert('Failed to access camera. Please check permissions.');
    }
  };

  const stopStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    // Close all peer connections
    peerConnectionsRef.current.forEach(pc => pc.close());
    peerConnectionsRef.current.clear();

    setIsStreaming(false);
    setConnectionInfo(prev => ({ 
      ...prev, 
      quality: 'unknown',
      viewerCount: 0
    }));

    if (socketRef.current) {
      socketRef.current.emit('stop-stream');
    }
  };

  const createPeerConnection = async (viewerId: string) => {
    if (!mediaStreamRef.current) return;

    const peerConnection = new RTCPeerConnection({
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    });

    // Add local stream to peer connection
    mediaStreamRef.current.getTracks().forEach(track => {
      peerConnection.addTrack(track, mediaStreamRef.current!);
    });

    // Handle ICE candidates
    peerConnection.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit('ice-candidate', {
          candidate: event.candidate,
          targetId: viewerId
        });
      }
    };

    peerConnectionsRef.current.set(viewerId, peerConnection);

    // Create and send offer
    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    if (socketRef.current) {
      socketRef.current.emit('offer', {
        offer,
        targetId: viewerId,
        roomId
      });
    }
  };

  const handleAnswer = async (answer: RTCSessionDescriptionInit, senderId: string) => {
    const peerConnection = peerConnectionsRef.current.get(senderId);
    if (peerConnection) {
      await peerConnection.setRemoteDescription(answer);
    }
  };

  const handleIceCandidate = async (candidate: RTCIceCandidateInit, senderId: string) => {
    const peerConnection = peerConnectionsRef.current.get(senderId);
    if (peerConnection) {
      await peerConnection.addIceCandidate(candidate);
    }
  };

  const closePeerConnection = (viewerId: string) => {
    const peerConnection = peerConnectionsRef.current.get(viewerId);
    if (peerConnection) {
      peerConnection.close();
      peerConnectionsRef.current.delete(viewerId);
    }
  };

  const getMediaConstraints = (): MediaStreamConstraints => {
    const videoConstraints: MediaTrackConstraints = {
      frameRate: settings.frameRate
    };

    switch (settings.resolution) {
      case '480p':
        videoConstraints.width = 640;
        videoConstraints.height = 480;
        break;
      case '720p':
        videoConstraints.width = 1280;
        videoConstraints.height = 720;
        break;
      case '1080p':
        videoConstraints.width = 1920;
        videoConstraints.height = 1080;
        break;
    }

    return {
      video: videoConstraints,
      audio: true
    };
  };

  const copyRoomId = async () => {
    if (roomId) {
      await navigator.clipboard.writeText(roomId);
      setCopiedRoomId(true);
      setTimeout(() => setCopiedRoomId(false), 2000);
    }
  };

  const cleanup = () => {
    if (isStreaming) {
      stopStream();
    }
    if (socketRef.current) {
      socketRef.current.disconnect();
    }
  };

  const getStatusColor = () => {
    switch (connectionInfo.status) {
      case 'connected': return 'text-green-400';
      case 'connecting': return 'text-yellow-400';
      default: return 'text-red-400';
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
          
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setShowSettings(!showSettings)}
              className="p-2 bg-white/10 hover:bg-white/20 rounded-lg transition-colors"
            >
              <Settings className="h-5 w-5 text-white" />
            </button>
          </div>
        </div>

        <div className="grid lg:grid-cols-4 gap-6">
          {/* Main Video Area */}
          <div className="lg:col-span-3">
            <div className="bg-black rounded-2xl overflow-hidden relative aspect-video">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              
              {!isStreaming && (
                <div className="absolute inset-0 flex items-center justify-center bg-gray-800/50">
                  <div className="text-center">
                    <VideoOff className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-300 text-lg">Camera not active</p>
                  </div>
                </div>
              )}

              {/* Stream Controls Overlay */}
              <div className="absolute bottom-4 left-4 right-4">
                <div className="bg-black/70 backdrop-blur-sm rounded-lg p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                      <button
                        onClick={isStreaming ? stopStream : startStream}
                        className={`flex items-center px-6 py-2 rounded-lg font-semibold transition-all ${
                          isStreaming 
                            ? 'bg-red-600 hover:bg-red-700 text-white' 
                            : 'bg-blue-600 hover:bg-blue-700 text-white'
                        }`}
                      >
                        {isStreaming ? (
                          <>
                            <VideoOff className="h-5 w-5 mr-2" />
                            Stop Stream
                          </>
                        ) : (
                          <>
                            <Video className="h-5 w-5 mr-2" />
                            Start Stream
                          </>
                        )}
                      </button>

                      {roomId && (
                        <div className="flex items-center space-x-2">
                          <span className="text-white font-mono text-lg">{roomId}</span>
                          <button
                            onClick={copyRoomId}
                            className="p-2 bg-white/20 hover:bg-white/30 rounded transition-colors"
                          >
                            {copiedRoomId ? (
                              <Check className="h-4 w-4 text-green-400" />
                            ) : (
                              <Copy className="h-4 w-4 text-white" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center space-x-4 text-white">
                      <div className="flex items-center">
                        <Users className="h-5 w-5 mr-1" />
                        <span>{connectionInfo.viewerCount}</span>
                      </div>
                      
                      <div className={`flex items-center ${getQualityColor()}`}>
                        {connectionInfo.status === 'connected' ? (
                          <Wifi className="h-5 w-5" />
                        ) : (
                          <WifiOff className="h-5 w-5" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Connection Status */}
            <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
              <h3 className="text-white font-semibold mb-4">Stream Status</h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-gray-300">Connection:</span>
                  <span className={`font-semibold ${getStatusColor()}`}>
                    {connectionInfo.status}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-300">Quality:</span>
                  <span className={`font-semibold ${getQualityColor()}`}>
                    {connectionInfo.quality}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-gray-300">Viewers:</span>
                  <span className="text-white font-semibold">
                    {connectionInfo.viewerCount}
                  </span>
                </div>
              </div>
            </div>

            {/* Stream Settings */}
            {showSettings && (
              <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
                <h3 className="text-white font-semibold mb-4">Stream Settings</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-gray-300 text-sm mb-2">Resolution</label>
                    <select
                      value={settings.resolution}
                      onChange={(e) => setSettings(prev => ({ ...prev, resolution: e.target.value }))}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                      disabled={isStreaming}
                    >
                      <option value="480p">480p</option>
                      <option value="720p">720p</option>
                      <option value="1080p">1080p</option>
                    </select>
                  </div>
                  
                  <div>
                    <label className="block text-gray-300 text-sm mb-2">
                      Bitrate ({settings.bitrate} kbps)
                    </label>
                    <input
                      type="range"
                      min="500"
                      max="5000"
                      step="100"
                      value={settings.bitrate}
                      onChange={(e) => setSettings(prev => ({ ...prev, bitrate: parseInt(e.target.value) }))}
                      className="w-full"
                      disabled={isStreaming}
                    />
                  </div>

                  <div>
                    <label className="block text-gray-300 text-sm mb-2">
                      Frame Rate ({settings.frameRate} fps)
                    </label>
                    <select
                      value={settings.frameRate}
                      onChange={(e) => setSettings(prev => ({ ...prev, frameRate: parseInt(e.target.value) }))}
                      className="w-full bg-white/10 border border-white/20 rounded-lg px-3 py-2 text-white"
                      disabled={isStreaming}
                    >
                      <option value={15}>15 fps</option>
                      <option value={24}>24 fps</option>
                      <option value={30}>30 fps</option>
                      <option value={60}>60 fps</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* Room Info */}
            {roomId && (
              <div className="bg-white/10 backdrop-blur-lg rounded-xl p-6 border border-white/20">
                <h3 className="text-white font-semibold mb-4">Room Information</h3>
                <div className="space-y-3 text-sm">
                  <p className="text-gray-300">
                    Share this room code with viewers:
                  </p>
                  <div className="bg-black/30 rounded-lg p-3 font-mono text-center">
                    <span className="text-white text-xl font-bold">{roomId}</span>
                  </div>
                  <p className="text-gray-400 text-xs">
                    Viewers can join by entering this code on the home screen
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Broadcaster;