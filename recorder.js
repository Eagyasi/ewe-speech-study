import {encodeWav} from './formats.js';
import {analyse, micType} from './quality.js';

export const PRE_ROLL_S = 0.5;   // sound kept from before Start
export const POST_ROLL_S = 0.4;  // recording continues this long after Stop

// The browser's own processing is switched off (no echo cancellation, noise
// suppression or automatic gain), and nothing is added afterwards: the WAV is
// the raw microphone signal, as mono 16-bit PCM.
export class Recorder {
  async connect(deviceId) {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access requires HTTPS or localhost and a supported browser.');
    const audio = {channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false};
    if (deviceId) audio.deviceId = {exact: deviceId};
    this.stream = await navigator.mediaDevices.getUserMedia({audio});
    try {
      this.track = this.stream.getAudioTracks()[0];
      this.settings = this.track.getSettings();
      this.deviceId = this.settings.deviceId || deviceId || '';
      this.micType = micType(this.track.label);
      await this.makeContext();
      await this.ctx.audioWorklet.addModule('./recorder-worklet.js');
      // channelCount 1 + 'speakers' mixes a stereo-only microphone down to mono.
      this.node = new AudioWorkletNode(this.ctx, 'pcm-recorder', {channelCount: 1, channelCountMode: 'explicit', channelInterpretation: 'speakers', processorOptions: {preRollSeconds: PRE_ROLL_S}});
      this.analyser = this.ctx.createAnalyser(); this.analyser.fftSize = 1024;
      this.source.connect(this.analyser); this.source.connect(this.node); this.node.connect(this.ctx.destination);
      this.node.port.onmessage = (e) => {
        if (e.data.type === 'preroll') { this.preroll = e.data.data.length; this.chunks.push(e.data.data); }
        if (e.data.type === 'samples') this.chunks.push(e.data.data);
        if (e.data.type === 'stopped' && this.finish) { this.finish(); this.finish = null; }
      };
      this.track.onended = () => this.onEnded?.();
    } catch (e) { this.close(); throw e; }
  }

  // Record at the microphone's own rate when the browser allows it, so the
  // audio is not resampled. If the browser refuses that rate, use its default.
  async makeContext() {
    const rate = this.settings.sampleRate;
    const tries = rate ? [{sampleRate: rate}, {}] : [{}];
    let last;
    for (const opts of tries) {
      try {
        this.ctx = new AudioContext(opts);
        this.source = this.ctx.createMediaStreamSource(this.stream);
        await this.ctx.resume();
        return;
      } catch (e) { last = e; this.ctx?.close(); this.ctx = null; }
    }
    throw last;
  }

  async start() {
    await this.ctx.resume();
    this.chunks = []; this.preroll = 0;
    this.started = new Date().toISOString();
    this.node.port.postMessage('start');
    this.active = true;
  }

  async stop() {
    if (!this.active) throw new Error('There is no active recording.');
    this.active = false;
    await new Promise((r) => setTimeout(r, POST_ROLL_S * 1000));
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.finish = null; reject(new Error('The recorder stopped responding. Please check the microphone and retry.')); }, 4000);
      this.finish = () => { clearTimeout(timer); resolve(); };
      this.node.port.postMessage('stop');
    });
    const size = this.chunks.reduce((n, c) => n + c.length, 0);
    if (!size) throw new Error('No audio samples were captured. Please check the microphone.');
    const samples = new Float32Array(size); let i = 0;
    for (const c of this.chunks) { samples.set(c, i); i += c.length; }
    const rate = this.ctx.sampleRate;
    const {deviceId, groupId, ...mic} = this.settings;  // device ids are not needed in the data
    return {
      wav: encodeWav(samples, rate), duration_s: size / rate, sample_rate: rate,
      preroll_s: this.preroll / rate, postroll_s: POST_ROLL_S,
      ...analyse(samples, rate),
      mic_type: this.micType, mic_settings: mic,
      started_at: this.started, ended_at: new Date().toISOString(),
    };
  }

  close() { this.active = false; this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.ctx?.close(); }
}

export async function listMicrophones() {
  try { return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId); }
  catch { return []; }
}
