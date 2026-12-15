// WAV recording for the jsPsych audio plugin.
//
// jsPsych normally records with the browser's MediaRecorder, which gives
// compressed webm or m4a files. WavRecorder behaves like a MediaRecorder for
// the plugin, but records the raw signal through an AudioWorklet and hands
// back a mono 16-bit PCM WAV file. Each file also keeps PRE_ROLL_S of sound
// from just before recording started and POST_ROLL_S after Done is tapped,
// so the start and end of the sentence are never cut off.

const PRE_ROLL_S = 0.5;
const POST_ROLL_S = 0.4;

function encodeWav(samples, sampleRate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2), v = new DataView(buffer);
  const text = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  text(0, "RIFF"); v.setUint32(4, buffer.byteLength - 8, true); text(8, "WAVE"); text(12, "fmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); text(36, "data");
  v.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const n = Math.max(-1, Math.min(1, samples[i]));
    v.setInt16(44 + i * 2, n < 0 ? n * 32768 : n * 32767, true);
  }
  return buffer;
}

// Level measures of one recording, in 40 ms frames.
function analyseWav(samples, sampleRate) {
  const db = (x) => (x > 0 ? 20 * Math.log10(x) : -120);
  const r1 = (x) => Math.round(x * 10) / 10;
  let peak = 0, clipped = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
  }
  const size = Math.round(sampleRate * 0.04), frames = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let s = 0;
    for (let j = i; j < i + size; j++) s += samples[j] * samples[j];
    frames.push(Math.sqrt(s / size));
  }
  const sorted = frames.slice().sort((a, b) => a - b);
  const floor = sorted.length ? sorted[Math.floor(sorted.length * 0.1)] : 0;
  const top = sorted.length ? sorted[sorted.length - 1] : 0;
  return {
    wav_duration_s: Math.round(samples.length / sampleRate * 1000) / 1000,
    wav_sample_rate: sampleRate,
    wav_peak_dbfs: r1(db(Math.min(peak, 1))),
    wav_clipped_samples: clipped,
    wav_speech_level_dbfs: r1(db(top)),
    wav_noise_floor_dbfs: r1(db(floor)),
    wav_snr_db: r1(db(top) - db(floor)),
    preroll_s: PRE_ROLL_S,
    postroll_s: POST_ROLL_S
  };
}

// A rough microphone type from its label. The label itself is never saved,
// because it can contain a person's name (for example "Ama's AirPods").
function micType(label) {
  if (!label) return "unknown";
  if (/bluetooth|airpods|buds|hands-?free|\bbt\b/i.test(label)) return "bluetooth";
  if (/built-?in|internal|macbook|default/i.test(label)) return "built_in";
  if (/usb|wired|external|line|headset|microphone \(/i.test(label)) return "external";
  return "other";
}

// ASCII file names: ɔ becomes O, ɛ becomes E and ŋ becomes N.
function asciiItem(raw) {
  return String(raw).replace(/ɔ/g, "O").replace(/ɛ/g, "E").replace(/ŋ/g, "N").normalize("NFD").replace(/[^\x20-\x7e]/g, "");
}

// One capture node per session, fed by the volume (gain) node.
class WavCapture {
  constructor(ctx, input) {
    this.ctx = ctx;
    this.node = new AudioWorkletNode(ctx, "pcm-recorder", {
      channelCount: 1, channelCountMode: "explicit", channelInterpretation: "speakers",
      processorOptions: { preRollSeconds: PRE_ROLL_S }
    });
    input.connect(this.node);
    this.node.connect(ctx.destination);       // keeps the node running; it outputs silence
    this.chunks = [];
    this.node.port.onmessage = (e) => {
      if (e.data.type === "preroll" || e.data.type === "samples") this.chunks.push(e.data.data);
      if (e.data.type === "samples") {
        this.live += e.data.data.length;
        if (!this.heardAny) this.heardAny = e.data.data.some((x) => x !== 0);
      }
      if (e.data.type === "stopped" && this.finish) { this.finish(); this.finish = null; }
    };
  }
  start() {
    if (this.ctx.state !== "running") this.ctx.resume().catch(() => {});   // otherwise resumed on the next tap
    this.chunks = [];
    this.live = 0;
    this.heardAny = false;
    this.t0 = performance.now();
    this.node.port.postMessage("start");
  }
  async stop() {
    await new Promise((r) => setTimeout(r, POST_ROLL_S * 1000));
    const expected = (performance.now() - this.t0) / 1000;
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 3000);
      this.finish = () => { clearTimeout(timer); resolve(); };
      this.node.port.postMessage("stop");
    });
    const size = this.chunks.reduce((n, c) => n + c.length, 0);
    const samples = new Float32Array(size);
    let i = 0;
    for (const c of this.chunks) { samples.set(c, i); i += c.length; }
    // An alarm, a call or another app can take the phone's sound away. The
    // audio engine then stops (too few samples arrive) or the microphone is
    // muted (only exact zeros arrive). Either way the recording is not usable.
    const captured = this.live / this.ctx.sampleRate;
    this.problem = expected > 1 && captured < 0.7 * expected ? "audio_stopped" : (this.heardAny ? "" : "silent_input");
    return samples;
  }
}

// What the jsPsych audio plugin sees as its "MediaRecorder".
class WavRecorder extends EventTarget {
  constructor() {
    super();
    this.state = "inactive";
    this.mimeType = "audio/wav";
  }
  start() {
    if (this.state !== "inactive") return;
    this.state = "recording";
    WavRecorder.capture.start();
    setTimeout(() => this.dispatchEvent(new Event("start")), 0);
  }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    const capture = WavRecorder.capture;
    // The plugin waits for these two events, so they are always sent, even
    // when the recording failed.
    const send = (samples) => {
      const rate = capture.ctx.sampleRate;
      WavRecorder.lastMetrics = analyseWav(samples, rate);
      WavRecorder.lastProblem = capture.problem || "";
      const ev = new Event("dataavailable");
      ev.data = new Blob([encodeWav(samples, rate)], { type: "audio/wav" });
      this.dispatchEvent(ev);
      this.dispatchEvent(new Event("stop"));
    };
    capture.stop().then(send, () => { capture.problem = "audio_stopped"; send(new Float32Array(0)); });
  }
  pause() {}
  resume() {}
  requestData() {}
}
WavRecorder.capture = null;
WavRecorder.lastMetrics = null;
WavRecorder.lastProblem = "";

// An audio context at the microphone's own sample rate when the browser
// allows it, so the sound is not resampled.
async function makeAudioContext(stream) {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const rate = stream.getAudioTracks()[0].getSettings().sampleRate;
  const tries = rate ? [{ sampleRate: rate }, {}] : [{}];
  let last;
  for (const opts of tries) {
    let ctx = null;
    try {
      ctx = new Ctx(opts);
      const source = ctx.createMediaStreamSource(stream);
      return { ctx, source };
    } catch (e) { last = e; if (ctx) ctx.close(); }
  }
  throw last;
}
