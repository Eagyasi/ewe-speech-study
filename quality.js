// Recording quality checks.
// Every threshold works on the raw microphone signal: no gain or processing is
// applied, so the saved WAV is exactly what the microphone delivered.
// The voice test is the one used in the Gurune production study, checked
// there against 1,125 real phone and laptop recordings.

export const FRAME_S = 0.04;        // level is measured in 40 ms frames
export const MIN_VOICE_MS = 240;    // at least this much voice to count as speech
export const QUIET_DBFS = -45;      // loudest frame below this: too quiet
export const MIN_SNR_DB = 20;       // voice must stand this far above the background
export const CLIP_SAMPLES = 3;      // this many samples at full scale: distorted
export const MIN_RATE = 32000;      // below this the microphone is narrow-band (often Bluetooth)

const db = (x) => (x > 0 ? 20 * Math.log10(x) : -120);
const round = (x, n = 1) => Math.round(x * 10 ** n) / 10 ** n;

export function analyse(samples, sampleRate) {
  let peak = 0, sum = 0, clipped = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
    if (a >= 0.999) clipped++;
    sum += a * a;
  }
  const size = Math.round(sampleRate * FRAME_S), frames = [];
  for (let i = 0; i + size <= samples.length; i += size) {
    let s = 0;
    for (let j = i; j < i + size; j++) s += samples[j] * samples[j];
    frames.push(Math.sqrt(s / size));
  }
  const sorted = frames.slice().sort((a, b) => a - b);
  const floor = sorted.length ? sorted[Math.floor(sorted.length * 0.1)] : 0;
  const top = sorted.length ? sorted[sorted.length - 1] : 0;
  const ms = (t) => frames.filter((f) => f >= t).length * FRAME_S * 1000;
  // A voice is either clearly loud, or stands well above the quietest moments
  // of the same recording for long enough to be a phrase (a tap is too short).
  // (The Gurune study's lower limit of 0.002 is relaxed to 0.0005 here, so a
  // voice that is merely quiet is reported as 'quiet', not as 'no voice'.)
  const loud = ms(0.02), relative = ms(Math.max(0.0005, 2.5 * floor));
  const heard = frames.length > 0 &&
    (loud >= MIN_VOICE_MS || (top >= 0.0005 && top >= 4 * floor && relative >= MIN_VOICE_MS));
  return {
    peak: round(peak, 4),
    peak_dbfs: round(db(peak)),
    rms: round(Math.sqrt(sum / Math.max(1, samples.length)), 5),
    clipped_samples: clipped,
    speech_level_dbfs: round(db(top)),
    noise_floor_dbfs: round(db(floor)),
    snr_db: round(db(top) - db(floor)),
    voice_ms: heard ? Math.round(Math.max(loud, relative)) : 0,
  };
}

// Problems with one recording, most serious first.
export function issues(m) {
  const out = [];
  if (m.sample_rate && m.sample_rate < MIN_RATE) out.push('low_rate');
  if (!m.voice_ms) out.push('no_voice');
  if (m.clipped_samples >= CLIP_SAMPLES) out.push('clipped');
  if (m.voice_ms && m.speech_level_dbfs < QUIET_DBFS) out.push('quiet');
  if (m.voice_ms && m.snr_db < MIN_SNR_DB) out.push('noisy');
  return out;
}

// Problems that make a recording unusable: the participant records it again at once.
export const TECHNICAL = ['low_rate', 'no_voice', 'clipped'];

export const ISSUE_TEXT = {
  low_rate: 'This microphone records at low quality (usually a Bluetooth headset or earbuds). Please switch to the built-in or a wired microphone.',
  no_voice: 'We could not hear a voice in this recording. Check that the microphone is on, then record it again.',
  clipped: 'Too loud: the sound is distorted. Hold the microphone a little further away, then record it again.',
  quiet: 'Very quiet. Move closer to the microphone or speak a little louder.',
  noisy: 'There is a lot of background noise. Move somewhere quieter if you can.',
};

// A rough microphone type from its label. The label itself is never saved,
// because it can contain a person's name (for example "Ama's AirPods").
export function micType(label) {
  if (!label) return 'unknown';
  if (/bluetooth|airpods|buds|hands-?free|\bbt\b/i.test(label)) return 'bluetooth';
  if (/built-?in|internal|macbook|default/i.test(label)) return 'built_in';
  if (/usb|wired|external|line|headset|microphone \(/i.test(label)) return 'external';
  return 'other';
}

// ASCII file names: ɔ becomes O, so names work in every program and system.
export function asciiItem(raw) {
  return String(raw).replaceAll('ɔ', 'O').replaceAll('ɛ', 'E').normalize('NFD').replace(/[^\x20-\x7e]/g, '');
}
