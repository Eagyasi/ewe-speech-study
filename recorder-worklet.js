// Captures raw microphone samples. While not recording it keeps the last
// moments of sound in a ring buffer, so each file starts with a short stretch
// of sound from before the participant pressed Start (the pre-roll).
class PCMRecorder extends AudioWorkletProcessor {
  constructor(options) {
    super();
    const pre = Math.max(1, Math.round(sampleRate * (options.processorOptions?.preRollSeconds ?? 0.5)));
    this.ring = new Float32Array(pre); this.ringPos = 0; this.ringFull = false;
    this.batch = new Float32Array(4096); this.n = 0; this.active = false;
    this.port.onmessage = (e) => {
      if (e.data === 'start') {
        const len = this.ringFull ? this.ring.length : this.ringPos, out = new Float32Array(len);
        if (this.ringFull) { out.set(this.ring.subarray(this.ringPos)); out.set(this.ring.subarray(0, this.ringPos), this.ring.length - this.ringPos); }
        else out.set(this.ring.subarray(0, this.ringPos));
        this.port.postMessage({ type: 'preroll', data: out });
        this.n = 0; this.active = true;
      }
      if (e.data === 'stop') {
        this.flush(); this.active = false; this.ringPos = 0; this.ringFull = false;
        this.port.postMessage({ type: 'stopped' });
      }
    };
  }
  flush() { if (this.n) { this.port.postMessage({ type: 'samples', data: this.batch.slice(0, this.n) }); this.n = 0; } }
  process(inputs, outputs) {
    const input = inputs[0]?.[0];
    if (input) {
      if (this.active) {
        for (let i = 0; i < input.length; i++) { this.batch[this.n++] = input[i]; if (this.n === this.batch.length) this.flush(); }
      } else {
        for (let i = 0; i < input.length; i++) { this.ring[this.ringPos++] = input[i]; if (this.ringPos === this.ring.length) { this.ringPos = 0; this.ringFull = true; } }
      }
    }
    for (const output of outputs) for (const channel of output) channel.fill(0);
    return true;
  }
}
registerProcessor('pcm-recorder', PCMRecorder);
