/**
 * Raw wav audio file contents
 */
export interface WavPackerAudioType {
  blob: Blob;
  url: string;
  channelCount: number;
  sampleRate: number;
  duration: number;
}

export class WavPackerService {
  /**
   * Converts Float32Array of amplitude data to ArrayBuffer in Int16Array format
   * @param float32Array Float32Array
   * @returns ArrayBuffer
   */
  static floatTo16BitPCM(float32Array: Float32Array): ArrayBuffer {
    const buffer = new ArrayBuffer(float32Array.length * 2);
    const view = new DataView(buffer);
    let offset = 0;
    for (let i = 0; i < float32Array.length; i++, offset += 2) {
      let s = Math.max(-1, Math.min(1, float32Array[i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }
    return buffer;
  }

  /**
   * Concatenates two ArrayBuffers
   * @param leftBuffer ArrayBuffer
   * @param rightBuffer ArrayBuffer
   * @returns ArrayBuffer
   */
  static mergeBuffers(leftBuffer: ArrayBuffer, rightBuffer: ArrayBuffer): ArrayBuffer {
    const tmpArray = new Uint8Array(leftBuffer.byteLength + rightBuffer.byteLength);
    tmpArray.set(new Uint8Array(leftBuffer), 0);
    tmpArray.set(new Uint8Array(rightBuffer), leftBuffer.byteLength);
    return tmpArray.buffer;
  }

  /**
   * Packs data into an Int16 format
   * @private
   * @param size 0 = 1x Int16, 1 = 2x Int16
   * @param arg Value to pack
   * @returns Uint8Array
   */
  private packData(size: number, arg: number): Uint8Array {
    return [
      new Uint8Array([arg, arg >> 8]),
      new Uint8Array([arg, arg >> 8, arg >> 16, arg >> 24]),
    ][size]
  }

  /**
   * Packs audio into "audio/wav" Blob
   * @param sampleRate Sample rate of audio
   * @param audio Audio object containing details
   * @returns WavPackerAudioType
   */
  public pack(
    sampleRate: number,
    audio: { bitsPerSample: number; channels: Float32Array[]; data: Int16Array | ArrayBuffer }
  ): WavPackerAudioType {
    if (!audio?.bitsPerSample) {
      throw new Error(`Missing "bitsPerSample"`);
    } else if (!audio?.channels) {
      throw new Error(`Missing "channels"`);
    } else if (!audio?.data) {
      throw new Error(`Missing "data"`);
    }

    const { bitsPerSample, channels, data } = audio;
    const output: Array<Uint8Array | string | Int16Array | ArrayBuffer> = [
      // Header
      'RIFF',
      this.packData(
        1,
        4 + (8 + 24) /* chunk 1 length */ + (8 + 8) /* chunk 2 length */
      ),
      'WAVE',
      // Chunk 1
      'fmt ',
      this.packData(1, 16), // Chunk length
      this.packData(0, 1), // Audio format (1 is linear quantization)
      this.packData(0, channels.length),
      this.packData(1, sampleRate),
      this.packData(1, (sampleRate * channels.length * bitsPerSample) / 8), // Byte rate
      this.packData(0, (channels.length * bitsPerSample) / 8),
      this.packData(0, bitsPerSample),
      // Chunk 2
      'data', // Sub-chunk identifier
      this.packData(
        1,
        (channels[0].length * channels.length * bitsPerSample) / 8
      ), // Chunk length
      data,
    ];

    const blob = new Blob(output, { type: 'audio/mpeg' });
    const url = URL.createObjectURL(blob);

    return {
      blob,
      url,
      channelCount: channels.length,
      sampleRate,
      duration: data.byteLength / (channels.length * sampleRate * 2),
    };
  }
}
