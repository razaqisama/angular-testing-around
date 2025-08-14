import { Injectable } from '@angular/core';
import { WavPackerService } from './wav-packer.service';
import { AudioProcessorSrc } from './worklets/audio-processor';

/**
 * Represents the decoded audio type
 */
export interface DecodedAudioType {
  blob: Blob;
  url: string;
  values: Float32Array;
  audioBuffer: AudioBuffer;
}

/**
 * Service for recording live audio as PCM16 "audio/wav" data
 */
@Injectable({
  providedIn: 'root',
})
export class WavRecorderService {
  // Script source
  private scriptSrc = AudioProcessorSrc;

  // Config
  public sampleRate = 24000;
  public outputToSpeakers = false;
  public debug = false;
  private deviceChangeCallback!: (() => Promise<void>) | null;
  private devices: any[] = [];

  // State variables
  public stream!: MediaStream;
  public processor!: AudioWorkletNode;
  public source!: MediaStreamAudioSourceNode;
  public node!: AudioNode;
  public recording = false;

  // Event handling with AudioWorklet
  private lastEventId = 0;
  public eventReceipts: Record<number, any> = {};
  public eventTimeout = 5000;

  // Process chunks of audio
  private chunkProcessor: (data: {
    mono: Int16Array | ArrayBuffer;
    raw: Int16Array | ArrayBuffer;
  }) => any = () => {};

  private chunkProcessorSize: number | undefined = void 0;
  private chunkProcessorBuffer = {
    raw: new ArrayBuffer(0),
    mono: new ArrayBuffer(0),
  };

  public async decode(
    audioData: Int16Array | ArrayBuffer | number[] | Float32Array | Blob, 
    sampleRate = 44100, 
    fromSampleRate = -1
  ) {
    const context = new AudioContext({ sampleRate });
    let arrayBuffer;
    let blob;
    if (audioData instanceof Blob) {
      if (fromSampleRate !== -1) {
        throw new Error(
          `Can not specify "fromSampleRate" when reading from Blob`,
        );
      }
      blob = audioData;
      arrayBuffer = await blob.arrayBuffer();
    } else if (audioData instanceof ArrayBuffer) {
      if (fromSampleRate !== -1) {
        throw new Error(
          `Can not specify "fromSampleRate" when reading from ArrayBuffer`,
        );
      }
      arrayBuffer = audioData;
      blob = new Blob([arrayBuffer], { type: 'audio/wav' });
    } else {
      let float32Array;
      let data;
      if (audioData instanceof Int16Array) {
        data = audioData;
        float32Array = new Float32Array(audioData.length);
        for (let i = 0; i < audioData.length; i++) {
          float32Array[i] = audioData[i] / 0x8000;
        }
      } else if (audioData instanceof Float32Array) {
        float32Array = audioData;
      } else if (audioData instanceof Array) {
        float32Array = new Float32Array(audioData);
      } else {
        throw new Error(
          `"audioData" must be one of: Blob, Float32Arrray, Int16Array, ArrayBuffer, Array<number>`,
        );
      }
      if (fromSampleRate === -1) {
        throw new Error(
          `Must specify "fromSampleRate" when reading from Float32Array, In16Array or Array`,
        );
      } else if (fromSampleRate < 3000) {
        throw new Error(`Minimum "fromSampleRate" is 3000 (3kHz)`);
      }
      if (!data) {
        data = WavPackerService.floatTo16BitPCM(float32Array);
      }
      const audio = {
        bitsPerSample: 16,
        channels: [float32Array],
        data,
      };
      const packer = new WavPackerService();
      const result = packer.pack(fromSampleRate, audio);
      blob = result.blob;
      arrayBuffer = await blob.arrayBuffer();
    }

    const audioBuffer = await context.decodeAudioData(arrayBuffer);
    const values = audioBuffer.getChannelData(0);
    const url = URL.createObjectURL(blob);
    return {
      blob,
      url,
      values,
      audioBuffer,
    };
  }

  private log(...args: any[]): void {
    if (this.debug) {
      console.log(...args);
    }
  }

  getSampleRate(): number {
    return this.sampleRate;
  }

  getStatus(): 'ended' | 'paused' | 'recording' {
    if (!this.processor) {
      return 'ended';
    } else if (!this.recording) {
      return 'paused';
    } else {
      return 'recording';
    }
  }

  private async event(name: string, data?: {[key: string]: any}, _processor?: AudioWorkletNode) {
    _processor = _processor || this.processor;
    if (!_processor) {
      throw new Error('Can not send events without recording first');
    }

    const message = {
      event: name,
      id: this.lastEventId++,
      data,
    };

    _processor.port.postMessage(message);

    const t0 = new Date().valueOf();
    while (!this.eventReceipts[message.id]) {
      if (new Date().valueOf() - t0 > this.eventTimeout) {
        throw new Error(`Timeout waiting for "${name}" event`);
      }
      await new Promise((res) => setTimeout(() => res(true), 1));
    }
    const payload = this.eventReceipts[message.id];
    delete this.eventReceipts[message.id];
    return payload;
  }

  public async requestPermission(): Promise<boolean> {
    const permissionStatus = await navigator.permissions.query({
      name: 'microphone' as PermissionName,
    });

    if (permissionStatus.state === 'denied') {
      alert('You must grant microphone access to use this feature.');
    } else if (permissionStatus.state === 'prompt') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((track) => track.stop());
      } catch (error) {
        alert('You must grant microphone access to use this feature.');
      }
    }

    return true;
  }

  public async listDevices() {
    if (
      !navigator.mediaDevices ||
      !('enumerateDevices' in navigator.mediaDevices)
    ) {
      throw new Error('Could not request user devices');
    }
    await this.requestPermission();
    const devices = await navigator.mediaDevices.enumerateDevices();
    const audioDevices = devices.filter(
      (device) => device.kind === 'audioinput',
    );
    const defaultDeviceIndex = audioDevices.findIndex(
      (device) => device.deviceId === 'default',
    );
    const deviceList = [];
    if (defaultDeviceIndex !== -1) {
      let defaultDevice = audioDevices.splice(defaultDeviceIndex, 1)[0];
      let existingIndex = audioDevices.findIndex(
        (device) => device.groupId === defaultDevice.groupId,
      );
      if (existingIndex !== -1) {
        defaultDevice = audioDevices.splice(existingIndex, 1)[0];
      }
      // defaultDevice.default = true;
      deviceList.push(defaultDevice);
    }
    return deviceList.concat(audioDevices);
  }

  public listenForDeviceChange(callback: any) {
    if (callback === null && this.deviceChangeCallback) {
      navigator.mediaDevices.removeEventListener(
        'devicechange',
        this.deviceChangeCallback,
      );
      this.deviceChangeCallback = null;
    } else if (callback !== null) {
      // Basically a debounce; we only want this called once when devices change
      // And we only want the most recent callback() to be executed
      // if a few are operating at the same time
      let lastId = 0;
      let lastDevices: any = [];
      const serializeDevices = (devices: any) =>
        devices
          .map((d: any) => d.deviceId)
          .sort()
          .join(',');
      const cb = async () => {
        let id = ++lastId;
        const devices = await this.listDevices();
        if (id === lastId) {
          if (serializeDevices(lastDevices) !== serializeDevices(devices)) {
            lastDevices = devices;
            callback(devices.slice());
          }
        }
      };
      navigator.mediaDevices.addEventListener('devicechange', cb);
      cb();
      this.deviceChangeCallback = cb;
    }
    return true;
  }

  public async begin(deviceId?: string) {
    if (this.processor) {
      throw new Error(
        `Already connected: please call .end() to start a new session`,
      );
    }

    if (
      !navigator.mediaDevices ||
      !('getUserMedia' in navigator.mediaDevices)
    ) {
      throw new Error('Could not request user media');
    }
    try {
      const config: { 
        audio: boolean | { deviceId: { exact: string }
      }} = { audio: true };
      
      if (deviceId) {
        config.audio = { deviceId: { exact: deviceId } };
      }
      this.stream = await navigator.mediaDevices.getUserMedia(config);
    } catch (err) {
      throw new Error('Could not start media stream');
    }

    const context = new AudioContext({ sampleRate: this.sampleRate });
    const source = context.createMediaStreamSource(this.stream);
    // Load and execute the module script.
    try {
      await context.audioWorklet.addModule(this.scriptSrc);
    } catch (e) {
      console.error(e);
      throw new Error(`Could not add audioWorklet module: ${this.scriptSrc}`);
    }
    const processor = new AudioWorkletNode(context, 'audio_processor');
    processor.port.onmessage = (e) => {
      const { event, id, data } = e.data;
      if (event === 'receipt') {
        this.eventReceipts[id] = data;
      } else if (event === 'chunk') {
        if (this.chunkProcessorSize) {
          const buffer = this.chunkProcessorBuffer;
          this.chunkProcessorBuffer = {
            raw: WavPackerService.mergeBuffers(buffer.raw, data.raw),
            mono: WavPackerService.mergeBuffers(buffer.mono, data.mono),
          };
          if (
            this.chunkProcessorBuffer.mono.byteLength >=
            this.chunkProcessorSize
          ) {
            this.chunkProcessor(this.chunkProcessorBuffer);
            this.chunkProcessorBuffer = {
              raw: new ArrayBuffer(0),
              mono: new ArrayBuffer(0),
            };
          }
        } else {
          this.chunkProcessor(data);
        }
      }
    };

    const node = source.connect(processor);
    // const analyser = context.createAnalyser();
    // analyser.fftSize = 8192;
    // analyser.smoothingTimeConstant = 0.1;
    // node.connect(analyser);
    if (this.outputToSpeakers) {
      // eslint-disable-next-line no-console
      console.warn(
        'Warning: Output to speakers may affect sound quality,\n' +
          'especially due to system audio feedback preventative measures.\n' +
          'use only for debugging',
      );
      // analyser.connect(context.destination);
    }

    this.source = source;
    this.node = node;
    // this.analyser = analyser;
    this.processor = processor;
    return true;
  }

  // public getFrequencies(
  //   analysisType = 'frequency',
  //   minDecibels = -100,
  //   maxDecibels = -30,
  // ) {
  //   if (!this.processor) {
  //     throw new Error('Session ended: please call .begin() first');
  //   }
  //   return AudioAnalysis.getFrequencies(
  //     this.analyser,
  //     this.sampleRate,
  //     null,
  //     analysisType,
  //     minDecibels,
  //     maxDecibels,
  //   );
  // }

  public async pause() {
    if (!this.processor) {
      throw new Error('Session ended: please call .begin() first');
    } else if (!this.recording) {
      throw new Error('Already paused: please call .record() first');
    }
    if (this.chunkProcessorBuffer.raw.byteLength) {
      this.chunkProcessor(this.chunkProcessorBuffer);
    }
    this.log('Pausing ...');
    await this.event('stop');
    this.recording = false;
    return true;
  }

  public async record(chunkProcessor: typeof this.chunkProcessor, chunkSize = 8192) {
    if (!this.processor) {
      throw new Error('Session ended: please call .begin() first');
    } else if (this.recording) {
      throw new Error('Already recording: please call .pause() first');
    } else if (typeof chunkProcessor !== 'function') {
      throw new Error(`chunkProcessor must be a function`);
    }
    this.chunkProcessor = chunkProcessor;
    this.chunkProcessorSize = chunkSize;
    this.chunkProcessorBuffer = {
      raw: new ArrayBuffer(0),
      mono: new ArrayBuffer(0),
    };
    this.log('Recording ...');
    await this.event('start');
    this.recording = true;
    return true;
  }

  async clear() {
    if (!this.processor) {
      throw new Error('Session ended: please call .begin() first');
    }
    await this.event('clear');
    return true;
  }

  async read() {
    if (!this.processor) {
      throw new Error('Session ended: please call .begin() first');
    }
    this.log('Reading ...');
    const result = await this.event('read');
    return result;
  }

  async save(force = false) {
    if (!this.processor) {
      throw new Error('Session ended: please call .begin() first');
    }
    if (!force && this.recording) {
      throw new Error(
        'Currently recording: please call .pause() first, or call .save(true) to force',
      );
    }
    this.log('Exporting ...');
    const exportData = await this.event('export');
    const packer = new WavPackerService();
    const result = packer.pack(this.sampleRate, exportData.audio);
    return result;
  }

  async end() {
    if (!this.processor) {
      throw new Error('Session ended: please call .begin() first');
    }

    const _processor = this.processor;

    this.log('Stopping ...');
    await this.event('stop');
    this.recording = false;
    const tracks = this.stream.getTracks();
    tracks.forEach((track) => track.stop());

    this.log('Exporting ...');
    const exportData = await this.event('export', {}, _processor);

    this.processor.disconnect();
    this.source.disconnect();
    this.node.disconnect();
    // this.stream = null;
    // this.processor = null;
    // this.source = null;
    // this.node = null;

    const packer = new WavPackerService();
    const result = packer.pack(this.sampleRate, exportData.audio);
    return result;
  }

  async quit() {
    this.listenForDeviceChange(null);
    if (this.processor) {
      await this.end();
    }
    return true;
  }
}