// Settings for the study. This is the only file you normally need to change.
// The study works like the Gurune production study, with WAV recordings.
const CONFIG = {
  // DataPipe experiment (pipe.jspsych.org) that receives the recordings and
  // hands out the participant numbers. Adding ?test to the web address gives
  // TEST MODE: nothing is uploaded, no number is used, and the last page lets
  // you play back and download every recording.
  DATAPIPE_ID: "s2VP5ZbtuwnK",

  // Participant numbers are given out automatically in order: E001, E002, ...
  // A number is given only when someone FINISHES the study, so people who
  // start and quit never use one up.
  PARTICIPANT_PREFIX: "E",

  // Two questions about the speaker, asked before the recordings start: sex
  // and age range. The answers are saved with every recording's row.
  ASK_ABOUT: true,
  AGE_RANGES: ["18-25", "26-30", "31-35", "36-40", "Over 40"],

  // Longest recording per sentence, in milliseconds. Tapping Done ends it sooner.
  MAX_RECORDING_MS: 10000,

  // Silent pause between sentences, in milliseconds.
  GAP_MS: 500,

  // A participant who pauses or stumbles can tap "Read it again". This is how
  // many readings of one sentence are allowed in all. Only the last one is saved.
  MAX_READINGS: 3,

  // Sound level. During the sound check the study measures the voice once and
  // sets one fixed volume for the whole session, so quiet microphones still
  // give a healthy level. A fixed volume does not change the formants.
  // TARGET_LEVEL is the loudness aimed for (0 to 1). MAX_GAIN caps the boost.
  TARGET_LEVEL: 0.12,
  MAX_GAIN: 20,

  // Loudness guard. After the sound check the volume can only go DOWN.
  // If any recording, practice or real, peaks above GUARD_PEAK (1 is the
  // loudest the recorder can hold; above it the sound is distorted), the
  // volume is lowered so that the same voice would peak at SAFE_PEAK.
  // Every recording's volume is saved in the data as gain_used.
  GUARD_PEAK: 0.7,
  SAFE_PEAK: 0.35,

  // Empty recordings. A recording counts as empty when it has less than
  // MIN_VOICE_MS of sound that stands out from its own background, or when
  // its loudest moment is below MIN_VOICE_LEVEL (a silent room). The
  // participant then sees "We did not hear you" and reads the sentence again,
  // up to EMPTY_RETRIES more times. Only the last attempt is saved.
  MIN_VOICE_MS: 240,
  MIN_VOICE_LEVEL: 0.007,
  EMPTY_RETRIES: 2,

  // The sound check asks again when it hears no voice. After this many tries
  // the study goes on anyway, and the loudness guard keeps the volume safe.
  CHECK_ATTEMPTS: 3,

  // How many times each upload is tried before it is set aside for a retry.
  UPLOAD_ATTEMPTS: 3
};
