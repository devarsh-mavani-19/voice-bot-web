/**
 * AudioWorklet processor that captures raw PCM from the microphone.
 * Buffers 128-sample frames into ~100ms chunks (1600 samples at 16kHz),
 * converts Float32 to Int16, and posts to the main thread.
 */
class AudioCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(1600); // 100ms at 16kHz
    this.offset = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0]; // mono

    for (let i = 0; i < channelData.length; i++) {
      this.buffer[this.offset++] = channelData[i];

      if (this.offset >= this.buffer.length) {
        // Convert Float32 [-1, 1] to Int16 [-32768, 32767]
        const int16 = new Int16Array(this.buffer.length);
        for (let j = 0; j < this.buffer.length; j++) {
          const s = Math.max(-1, Math.min(1, this.buffer[j]));
          int16[j] = s < 0 ? s * 32768 : s * 32767;
        }

        this.port.postMessage(int16.buffer, [int16.buffer]);
        this.buffer = new Float32Array(1600);
        this.offset = 0;
      }
    }

    return true;
  }
}

registerProcessor("audio-capture-processor", AudioCaptureProcessor);
