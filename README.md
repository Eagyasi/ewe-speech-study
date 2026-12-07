# Ewe speech study

Researcher test version of a 60-sentence Ewe recording task.

- Three fixed blocks of 20 trials, with practice and microphone check.
- Low tone on the initial nasal and high tone on the final vowel.
- Instruction: **Do not pause between words.**
- Marked items repeat at the end of the block; all attempts are retained.
- Genuine mono 16-bit PCM WAV capture and ZIP/CSV export.

## Data handling

The website does not upload recordings. Audio and progress are saved in IndexedDB on the same device/browser until downloaded or deleted. Browser storage can be cleared or evicted, so download completed sessions. No names, contacts, payment information, credentials or participant recordings are included in this repository.

This is a test version, not a live participant collection system. Approved participant materials, a separate restricted upload service, and real-device testing are needed before remote collection.

## Hosting

GitHub Pages serves the main branch at its root. All application assets are local; no external JavaScript libraries are required.

For local testing, use an HTTP server and open localhost. Microphone access requires localhost or HTTPS.
