# Ewe speech study

Online recording task: 60 Ewe sentences ("xle ǹCV́ xi eve") in three blocks of 20, with consent, a microphone check and two practice sentences.

- Live link (real participants): https://eagyasi.github.io/ewe-speech-study/
- Test link (practice runs; nothing is uploaded, no number is used, recordings can be downloaded as a ZIP): https://eagyasi.github.io/ewe-speech-study/?test
- Low tone on the initial nasal and high tone on the final vowel.
- Instruction: **Do not pause between words.**
- Marked items repeat at the end of the block; all attempts are retained.

## Data collection (live link)

Recordings go to the researcher's Google Drive through DataPipe (pipe.jspsych.org, experiment ID in `config.js`), in the folder DataPipe › this experiment. Each WAV is sent as soon as it is recorded; nothing waits until the end, and everything is also kept in the participant's browser until it has arrived, so a reload or a dropped connection loses nothing.

Files per participant (the 8-character session code links them):

- `START_<session>.csv`: someone agreed to the consent and started.
- `<session>_<trial>_<item>_a<attempt>.wav`: every attempt, including microphone check, practice, discarded and repeated attempts.
- `<session>_data_block1.csv`, `_block2.csv`: trial log after each block, in case someone stops early.
- `<session>_data.csv`: the full trial log (one row per attempt, with keep/repeat decisions and sound-quality columns).
- `COMPLETE_<E###>_<session>.csv`: the participant finished. Participant numbers (E001, E002, ...) come from DataPipe's sequential condition counter and are given out only after every recording has arrived, so people who quit never use a number. `UNNUMBERED` means DataPipe could not be reached for a number; `recordings_missing` above 0 means the participant chose to finish after repeated upload failures.

Your own finished runs on the live link use up a number; use the test link for practice.

## Recording quality

- **Raw signal.** The browser's echo cancellation, noise suppression and automatic gain are switched off, and no gain or filtering is applied afterwards. The WAV is what the microphone delivered.
- **Native sample rate.** Recording runs at the microphone's own rate where the browser allows it, so the audio is not resampled.
- **Margins.** Each file starts with 0.5 s of sound from before Start was pressed and runs 0.4 s past Stop, so a quick tap cannot cut the sentence's edges.
- **Automatic sound check on every recording** (40 ms frames, same voice test as the Gurune production study):
  - *no_voice*, *clipped* (distorted) and *low_rate* (below 32 kHz, usually a Bluetooth headset) ask the participant to record again at once; the failed attempt is kept with `repeat_reason = technical: ...`.
  - *quiet* (loudest frame below -45 dBFS) and *noisy* (speech less than 20 dB above the background) are shown as advice.
- **Microphone choice** on the microphone-check page, remembered for the session; a Bluetooth or low-rate microphone is flagged before recording.
- **Level data in the CSV:** `peak_dbfs`, `clipped_samples`, `speech_level_dbfs`, `noise_floor_dbfs`, `snr_db`, `voice_ms`, `issues`, `mic_type`, `preroll_s`, `postroll_s`. The microphone's name is never saved (it can contain a person's name).
- **ASCII file names:** `O` stands for open o, so `nsO` = nsɔ.
- The browser is asked to keep the saved session persistently, so it is less likely to be cleared before download.

## Hosting

GitHub Pages serves the main branch at its root. All application assets are local; no external JavaScript libraries are required.

For local testing, use an HTTP server and open localhost. Microphone access requires localhost or HTTPS.
