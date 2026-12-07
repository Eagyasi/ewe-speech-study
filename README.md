# Ewe speech study

Researcher test version of a 60-sentence Ewe recording task.

- Three fixed blocks of 20 trials, with practice and microphone check.
- Low tone on the initial nasal and high tone on the final vowel.
- Instruction: **Do not pause between words.**
- Marked items repeat at the end of the block; all attempts are retained.
- Genuine mono 16-bit PCM WAV capture and ZIP/CSV export.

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

## Data handling

The website does not upload recordings. Audio and progress are saved in IndexedDB on the same device/browser until downloaded or deleted. Browser storage can be cleared or evicted, so download completed sessions. No names, contacts, payment information, credentials or participant recordings are included in this repository.

This is a test version, not a live participant collection system. Approved participant materials, a separate restricted upload service, and real-device testing are needed before remote collection.

## Hosting

GitHub Pages serves the main branch at its root. All application assets are local; no external JavaScript libraries are required.

For local testing, use an HTTP server and open localhost. Microphone access requires localhost or HTTPS.
