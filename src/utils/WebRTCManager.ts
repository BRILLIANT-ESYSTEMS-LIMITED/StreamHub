export interface WebRTCConfig {
  iceServers: RTCIceServer[];
  maxBitrate?: number;
  maxFramerate?: number;
}

export interface PeerConnectionInfo {
  id: string;
  connection: RTCPeerConnection;
  connectionState: RTCPeerConnectionState;
  iceConnectionState: RTCIceConnectionState;
}

class WebRTCManager {
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private localStream: MediaStream | null = null;
  private config: WebRTCConfig;
  
  // Event handlers
  public onTrackReceived?: (stream: MediaStream, peerId: string) => void;
  public onPeerDisconnected?: (peerId: string) => void;
  public onConnectionStateChange?: (peerId: string, state: RTCPeerConnectionState) => void;
  public onIceCandidate?: (candidate: RTCIceCandidate, peerId: string) => void;

  constructor(config?: Partial<WebRTCConfig>) {
    this.config = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ],
      maxBitrate: 2000,
      maxFramerate: 30,
      ...config
    };
  }

  async setLocalStream(stream: MediaStream): Promise<void> {
    this.localStream = stream;
    
    // Add stream to existing peer connections
    for (const [peerId, peerConnection] of this.peerConnections) {
      // Clear existing senders
      const senders = peerConnection.getSenders();
      for (const sender of senders) {
        peerConnection.removeTrack(sender);
      }
      
      // Add new stream tracks
      stream.getTracks().forEach(track => {
        peerConnection.addTrack(track, stream);
      });
    }
  }

  async createPeerConnection(peerId: string): Promise<RTCPeerConnection> {
    if (this.peerConnections.has(peerId)) {
      this.closePeerConnection(peerId);
    }

    const peerConnection = new RTCPeerConnection({
      iceServers: this.config.iceServers
    });

    // Add local stream if available
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        peerConnection.addTrack(track, this.localStream!);
      });
    }

    // Set up event handlers
    peerConnection.onicecandidate = (event) => {
      if (event.candidate && this.onIceCandidate) {
        this.onIceCandidate(event.candidate, peerId);
      }
    };

    peerConnection.ontrack = (event) => {
      if (event.streams[0] && this.onTrackReceived) {
        this.onTrackReceived(event.streams[0], peerId);
      }
    };

    peerConnection.onconnectionstatechange = () => {
      const state = peerConnection.connectionState;
      
      if (this.onConnectionStateChange) {
        this.onConnectionStateChange(peerId, state);
      }

      if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        this.handlePeerDisconnection(peerId);
      }
    };

    peerConnection.oniceconnectionstatechange = () => {
      const state = peerConnection.iceConnectionState;
      
      if (state === 'disconnected' || state === 'failed' || state === 'closed') {
        this.handlePeerDisconnection(peerId);
      }
    };

    this.peerConnections.set(peerId, peerConnection);
    return peerConnection;
  }

  async createOffer(peerId: string, options?: RTCOfferOptions): Promise<RTCSessionDescriptionInit> {
    const peerConnection = this.peerConnections.get(peerId);
    if (!peerConnection) {
      throw new Error(`No peer connection found for ${peerId}`);
    }

    const offer = await peerConnection.createOffer(options);
    await peerConnection.setLocalDescription(offer);
    
    // Apply bandwidth restrictions
    await this.applyBandwidthRestrictions(peerConnection);
    
    return offer;
  }

  async createAnswer(peerId: string, options?: RTCAnswerOptions): Promise<RTCSessionDescriptionInit> {
    const peerConnection = this.peerConnections.get(peerId);
    if (!peerConnection) {
      throw new Error(`No peer connection found for ${peerId}`);
    }

    const answer = await peerConnection.createAnswer(options);
    await peerConnection.setLocalDescription(answer);
    
    // Apply bandwidth restrictions
    await this.applyBandwidthRestrictions(peerConnection);
    
    return answer;
  }

  async setRemoteDescription(peerId: string, description: RTCSessionDescriptionInit): Promise<void> {
    const peerConnection = this.peerConnections.get(peerId);
    if (!peerConnection) {
      throw new Error(`No peer connection found for ${peerId}`);
    }

    await peerConnection.setRemoteDescription(description);
  }

  async addIceCandidate(peerId: string, candidate: RTCIceCandidateInit): Promise<void> {
    const peerConnection = this.peerConnections.get(peerId);
    if (!peerConnection) {
      console.warn(`No peer connection found for ${peerId}, candidate ignored`);
      return;
    }

    try {
      await peerConnection.addIceCandidate(candidate);
    } catch (error) {
      console.error('Error adding ICE candidate:', error);
    }
  }

  private async applyBandwidthRestrictions(peerConnection: RTCPeerConnection): Promise<void> {
    const senders = peerConnection.getSenders();
    
    for (const sender of senders) {
      if (sender.track?.kind === 'video') {
        const params = sender.getParameters();
        
        if (params.encodings && params.encodings.length > 0) {
          params.encodings[0].maxBitrate = this.config.maxBitrate! * 1000; // Convert to bps
          params.encodings[0].maxFramerate = this.config.maxFramerate;
          
          try {
            await sender.setParameters(params);
          } catch (error) {
            console.warn('Failed to set encoding parameters:', error);
          }
        }
      }
    }
  }

  private handlePeerDisconnection(peerId: string): void {
    this.closePeerConnection(peerId);
    
    if (this.onPeerDisconnected) {
      this.onPeerDisconnected(peerId);
    }
  }

  closePeerConnection(peerId: string): void {
    const peerConnection = this.peerConnections.get(peerId);
    if (peerConnection) {
      peerConnection.close();
      this.peerConnections.delete(peerId);
    }
  }

  getAllPeerConnections(): PeerConnectionInfo[] {
    const connections: PeerConnectionInfo[] = [];
    
    for (const [id, connection] of this.peerConnections) {
      connections.push({
        id,
        connection,
        connectionState: connection.connectionState,
        iceConnectionState: connection.iceConnectionState
      });
    }
    
    return connections;
  }

  getConnectionStats(peerId: string): Promise<RTCStatsReport> | null {
    const peerConnection = this.peerConnections.get(peerId);
    return peerConnection ? peerConnection.getStats() : null;
  }

  updateConfig(newConfig: Partial<WebRTCConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  cleanup(): void {
    // Close all peer connections
    for (const [peerId] of this.peerConnections) {
      this.closePeerConnection(peerId);
    }

    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Clear event handlers
    this.onTrackReceived = undefined;
    this.onPeerDisconnected = undefined;
    this.onConnectionStateChange = undefined;
    this.onIceCandidate = undefined;
  }
}

export default WebRTCManager;