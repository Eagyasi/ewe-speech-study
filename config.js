// Study settings.
export const CONFIG = {
  // DataPipe experiment (pipe.jspsych.org) that receives the recordings and
  // hands out participant numbers ("Assign conditions in sequence", 1000 conditions).
  DATAPIPE_ID: 's2VP5ZbtuwnK',
  // Participant numbers are given out automatically, in order, when a
  // participant finishes and all their recordings have arrived: E001, E002, ...
  PARTICIPANT_PREFIX: 'E',
  // How many times each upload is tried before it waits for a later retry.
  UPLOAD_ATTEMPTS: 3,
};

// Add ?test to the link for a practice run: nothing is uploaded, no
// participant number is used, and the recordings can be downloaded at the end.
export const TEST_MODE = new URLSearchParams(location.search).has('test');
