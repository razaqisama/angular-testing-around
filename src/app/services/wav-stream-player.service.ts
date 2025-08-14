import { Injectable } from '@angular/core';
import { StreamProcessorSrc } from './worklets/stream-processor';

/**
 * Plays audio streams received in raw PCM16 chunks from the browser
 */
@Injectable({
  providedIn: 'root',
})
export class WavStreamPlayerService {
  // Script source
  private scriptSrc = StreamProcessorSrc;

  public sampleRate = 24000;
  public context!: AudioContext;
  public stream!: AudioWorkletNode | null;
  private trackSampleOffsets: Record<string, any> = {};
  private interruptedTrackIds: Record<string, boolean> = {};

  public async connect() {
    this.context = new AudioContext({ sampleRate: this.sampleRate });
    if (this.context.state === 'suspended') {
      await this.context.resume();
    }
    try {
      await this.context.audioWorklet.addModule(this.scriptSrc);
    } catch (e) {
      console.error(e);
      throw new Error(`Could not add audioWorklet module: ${this.scriptSrc}`);
    }
    // const analyser = this.context.createAnalyser();
    // analyser.fftSize = 8192;
    // analyser.smoothingTimeConstant = 0.1;
    // this.analyser = analyser;
    return true;
  }

  private start() {
    const streamNode = new AudioWorkletNode(this.context, 'stream_processor');
    streamNode.connect(this.context.destination);
    streamNode.port.onmessage = (e) => {
      const { event } = e.data;
      if (event === 'stop') {
        streamNode.disconnect();
        this.stream = null;
      } else if (event === 'offset') {
        const { requestId, trackId, offset } = e.data;
        const currentTime = offset / this.sampleRate;
        this.trackSampleOffsets[requestId] = { trackId, offset, currentTime };
      }
    };
    // this.analyser.disconnect();
    // streamNode.connect(this.analyser);
    this.stream = streamNode;
    return true;
  }

  public add16BitPCM(arrayBuffer: ArrayBuffer | Int16Array, trackId = 'default') {
    if (typeof trackId !== 'string') {
      throw new Error(`trackId must be a string`);
    } else if (this.interruptedTrackIds[trackId]) {
      return;
    }
    if (!this.stream) {
      this.start();
    }
    let buffer;
    if (arrayBuffer instanceof Int16Array) {
      buffer = arrayBuffer;
    } else if (arrayBuffer instanceof ArrayBuffer) {
      buffer = new Int16Array(arrayBuffer);
    } else {
      throw new Error(`argument must be Int16Array or ArrayBuffer`);
    }

    if (this.stream) {
      this.stream.port.postMessage({ event: 'write', buffer, trackId });
      return buffer;
    }

    return;
  }

  async getTrackSampleOffset(interrupt = false) {
    if (!this.stream) {
      return null;
    }
    const requestId = crypto.randomUUID();
    this.stream.port.postMessage({
      event: interrupt ? 'interrupt' : 'offset',
      requestId,
    });
    let trackSampleOffset;
    while (!trackSampleOffset) {
      trackSampleOffset = this.trackSampleOffsets[requestId];
      await new Promise((r) => setTimeout(() => r(null), 1));
    }
    const { trackId } = trackSampleOffset;
    if (interrupt && trackId) {
      this.interruptedTrackIds[trackId] = true;
    }
    return trackSampleOffset;
  }

  async interrupt() {
    return this.getTrackSampleOffset(true);
  }
}