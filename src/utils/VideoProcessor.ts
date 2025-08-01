import { FFmpeg } from '@ffmpeg/ffmpeg';
import { fetchFile, toBlobURL } from '@ffmpeg/util';

export interface ProcessingOptions {
  resolution?: string;
  bitrate?: number;
  frameRate?: number;
  format?: string;
}

class VideoProcessor {
  private ffmpeg: FFmpeg;
  private initialized: boolean = false;

  constructor() {
    this.ffmpeg = new FFmpeg();
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;

    try {
      const baseURL = 'https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd';
      
      this.ffmpeg.on('log', ({ message }) => {
        console.log('[FFmpeg]', message);
      });

      await this.ffmpeg.load({
        coreURL: await toBlobURL(`${baseURL}/ffmpeg-core.js`, 'text/javascript'),
        wasmURL: await toBlobURL(`${baseURL}/ffmpeg-core.wasm`, 'application/wasm'),
      });

      this.initialized = true;
      console.log('FFmpeg initialized successfully');
    } catch (error) {
      console.error('Failed to initialize FFmpeg:', error);
      throw new Error('Video processor initialization failed');
    }
  }

  async processVideoStream(
    inputBlob: Blob,
    options: ProcessingOptions = {}
  ): Promise<Blob> {
    if (!this.initialized) {
      throw new Error('Video processor not initialized');
    }

    const {
      resolution = '720p',
      bitrate = 1000,
      frameRate = 30,
      format = 'webm'
    } = options;

    try {
      // Write input file
      const inputName = 'input.webm';
      const outputName = `output.${format}`;
      
      await this.ffmpeg.writeFile(inputName, await fetchFile(inputBlob));

      // Build FFmpeg command
      const args = ['-i', inputName];

      // Video encoding settings
      args.push('-c:v', 'libvpx-vp9');
      args.push('-b:v', `${bitrate}k`);
      args.push('-r', frameRate.toString());

      // Resolution settings
      if (resolution) {
        const resolutionMap: { [key: string]: string } = {
          '480p': '640x480',
          '720p': '1280x720',
          '1080p': '1920x1080'
        };
        
        if (resolutionMap[resolution]) {
          args.push('-s', resolutionMap[resolution]);
        }
      }

      // Audio encoding
      args.push('-c:a', 'libopus');
      args.push('-b:a', '128k');

      // Output settings
      args.push('-f', format);
      args.push('-preset', 'ultrafast');
      args.push('-tune', 'zerolatency');
      args.push(outputName);

      // Execute FFmpeg command
      await this.ffmpeg.exec(args);

      // Read output file
      const outputData = await this.ffmpeg.readFile(outputName);
      const outputBlob = new Blob([outputData], { 
        type: `video/${format}` 
      });

      // Cleanup
      await this.ffmpeg.deleteFile(inputName);
      await this.ffmpeg.deleteFile(outputName);

      return outputBlob;
    } catch (error) {
      console.error('Video processing error:', error);
      throw new Error('Video processing failed');
    }
  }

  async transcodeForWebRTC(
    inputBlob: Blob,
    targetBitrate: number = 1000
  ): Promise<Blob> {
    return this.processVideoStream(inputBlob, {
      bitrate: targetBitrate,
      format: 'webm',
      resolution: '720p',
      frameRate: 30
    });
  }

  async optimizeForMobile(inputBlob: Blob): Promise<Blob> {
    return this.processVideoStream(inputBlob, {
      bitrate: 500,
      format: 'webm',
      resolution: '480p',
      frameRate: 24
    });
  }

  async createThumbnail(
    inputBlob: Blob,
    timeOffset: number = 1
  ): Promise<Blob> {
    if (!this.initialized) {
      throw new Error('Video processor not initialized');
    }

    try {
      const inputName = 'input.webm';
      const outputName = 'thumbnail.jpg';
      
      await this.ffmpeg.writeFile(inputName, await fetchFile(inputBlob));

      await this.ffmpeg.exec([
        '-i', inputName,
        '-ss', timeOffset.toString(),
        '-vframes', '1',
        '-q:v', '2',
        '-s', '320x180',
        outputName
      ]);

      const outputData = await this.ffmpeg.readFile(outputName);
      const thumbnailBlob = new Blob([outputData], { type: 'image/jpeg' });

      // Cleanup
      await this.ffmpeg.deleteFile(inputName);
      await this.ffmpeg.deleteFile(outputName);

      return thumbnailBlob;
    } catch (error) {
      console.error('Thumbnail generation error:', error);
      throw new Error('Thumbnail generation failed');
    }
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  async terminate(): Promise<void> {
    if (this.initialized) {
      await this.ffmpeg.terminate();
      this.initialized = false;
    }
  }
}

export default VideoProcessor;