import React, { useState } from 'react';
import { Video, Users, Wifi, Settings } from 'lucide-react';
import Broadcaster from './components/Broadcaster';
import Viewer from './components/Viewer';

type AppMode = 'home' | 'broadcast' | 'view';

function App() {
  const [mode, setMode] = useState<AppMode>('home');
  const [roomId, setRoomId] = useState('');

  const handleJoinRoom = () => {
    if (roomId.trim()) {
      setMode('view');
    }
  };

  if (mode === 'broadcast') {
    return <Broadcaster onBack={() => setMode('home')} />;
  }

  if (mode === 'view') {
    return <Viewer roomId={roomId.toUpperCase()} onBack={() => setMode('home')} />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-900 via-blue-900 to-purple-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center mb-4">
            <Video className="h-12 w-12 text-blue-400 mr-3" />
            <h1 className="text-4xl font-bold text-white">StreamHub</h1>
          </div>
          <p className="text-gray-300 text-lg max-w-2xl mx-auto">
            Real-time video streaming platform powered by WebRTC and ffmpeg.wasm
          </p>
        </div>

        {/* Main Cards */}
        <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-8">
          {/* Broadcaster Card */}
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 hover:border-blue-400/50 transition-all duration-300 hover:transform hover:scale-105">
            <div className="text-center">
              <div className="w-16 h-16 bg-blue-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Video className="h-8 w-8 text-blue-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">Start Broadcasting</h2>
              <p className="text-gray-300 mb-6">
                Stream live video from your camera to multiple viewers in real-time
              </p>
              
              <div className="space-y-3 mb-6 text-sm text-gray-400">
                <div className="flex items-center justify-center">
                  <Wifi className="h-4 w-4 mr-2" />
                  WebRTC Real-time Streaming
                </div>
                <div className="flex items-center justify-center">
                  <Settings className="h-4 w-4 mr-2" />
                  Quality Controls & Processing
                </div>
                <div className="flex items-center justify-center">
                  <Users className="h-4 w-4 mr-2" />
                  Support 10+ Concurrent Viewers
                </div>
              </div>

              <button
                onClick={() => setMode('broadcast')}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 flex items-center justify-center"
              >
                <Video className="h-5 w-5 mr-2" />
                Start Streaming
              </button>
            </div>
          </div>

          {/* Viewer Card */}
          <div className="bg-white/10 backdrop-blur-lg rounded-2xl p-8 border border-white/20 hover:border-purple-400/50 transition-all duration-300 hover:transform hover:scale-105">
            <div className="text-center">
              <div className="w-16 h-16 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-purple-400" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-3">Join Stream</h2>
              <p className="text-gray-300 mb-6">
                Enter a room code to watch live streams from broadcasters
              </p>

              <div className="space-y-4">
                <input
                  type="text"
                  placeholder="Enter room code (e.g., ABC123)"
                  value={roomId}
                  onChange={(e) => setRoomId(e.target.value.toUpperCase())}
                  className="w-full bg-white/10 border border-white/20 rounded-lg px-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-purple-400 focus:ring-2 focus:ring-purple-400/20"
                  maxLength={6}
                />
                
                <button
                  onClick={handleJoinRoom}
                  disabled={!roomId.trim()}
                  className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-semibold py-3 px-6 rounded-lg transition-colors duration-200 flex items-center justify-center"
                >
                  <Users className="h-5 w-5 mr-2" />
                  Join Stream
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Features Section */}
        <div className="max-w-6xl mx-auto mt-16">
          <h3 className="text-2xl font-bold text-white text-center mb-8">Key Features</h3>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10">
              <Wifi className="h-8 w-8 text-blue-400 mb-3" />
              <h4 className="text-lg font-semibold text-white mb-2">Low Latency</h4>
              <p className="text-gray-400 text-sm">
                WebRTC technology ensures minimal delay (&lt;3 seconds) for real-time interaction
              </p>
            </div>
            <div className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10">
              <Settings className="h-8 w-8 text-green-400 mb-3" />
              <h4 className="text-lg font-semibold text-white mb-2">Video Processing</h4>
              <p className="text-gray-400 text-sm">
                ffmpeg.wasm integration for advanced video encoding and quality control
              </p>
            </div>
            <div className="bg-white/5 backdrop-blur-sm rounded-xl p-6 border border-white/10">
              <Users className="h-8 w-8 text-purple-400 mb-3" />
              <h4 className="text-lg font-semibold text-white mb-2">Multi-Viewer</h4>
              <p className="text-gray-400 text-sm">
                Support for multiple concurrent viewers with real-time viewer count
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;