# Ewe speech study

Online recording task built with jsPsych, using the same interface as the Gurune production study. Participants read 114 Ewe sentences ("xle NCV́ xi eve") in three parts of 38. Each part has the same 38 items: 19 nasal + consonant combinations, each with *a* and with *ɔ*. The nasal is written n, m or ŋ (for example ǹkpá, m̀kpá, ŋ̀kpá). The items come from `Nasal + Root Pilot - Recording Sheet.docx` (Dissertation Proposal › Experimental Designs). The fillers nfa and nfɔ have not yet been checked by a native speaker.

**Orders.** Every participant gets a new random order, and each of the three parts is shuffled separately. In every order the same consonant never comes twice in a row, and two test items (kp, gb) are never back to back, including across the break between parts. The order comes from a random seed that is saved as `order_seed` in the data, START and COMPLETE files, so any participant's order can be rebuilt. Adding `?seed=12345` to the link (with `?test`) shows the order for that seed.

- Live link (real participants): https://eagyasi.github.io/ewe-speech-study/
- Test link (practice runs; nothing is uploaded and no number is used; the last page plays back every recording and offers the data CSV): https://eagyasi.github.io/ewe-speech-study/?test
- The initial nasal has a low tone and the final vowel has a high tone.
- Instruction: **Do not pause between words.**

## Flow

If the link is opened inside another app (Facebook, Messenger, Instagram and similar), a page first asks the person to open it in Safari or Chrome and offers a Copy button. They can still choose to continue. Nothing is saved on that page.

1. Consent. This is the UWM IRB consent form (`Consent form_REV2.docx`), simplified for an online study, with no payment or extra credit.
2. Sex and age range.
3. Browser check.
4. Microphone permission.
5. Instructions.
6. **Sound check.** The participant reads one sentence, and the recording volume is set from it. The volume stays fixed for the whole study. It is lowered only if the participant starts to get too loud.
7. Two practice sentences. The participant can listen to each and record it again.
8. Parts 1–3, with a short rest screen between parts.
9. Saving, then the participant number.

**Interruptions (phones).** A call, alarm or notification sound can take the sound away from the page. When that happens:
- The audio engine stops, or the microphone is muted or switched off.
- The recording in progress is ended at once.
- A screen says the recording was interrupted. The participant's tap on Continue restarts the sound, reopening the microphone if needed.
- The same sentence is read again, at the same recording volume.

The interrupted reading is logged with `interrupted` = the reason and `kept` = false, and the COMPLETE file counts the `interruptions`. The microphone page asks phone users to turn on Do Not Disturb.

During each recording a green bar moves with the voice. There is a quiet **Read it again** button for pauses or mistakes. A participant can read a sentence up to 3 times, and only the last reading is saved. If no voice is heard, the participant is asked to read the sentence again.

## Data collection (live link)

Recordings go to the researcher's Google Drive through DataPipe (pipe.jspsych.org). The experiment ID is in `config.js`. Files appear in the folder DataPipe › this experiment. Each WAV is uploaded as soon as it is recorded, and failed uploads are retried.

Files per participant (the 8-character session code links them):

- `START_<session>.csv`: someone agreed to the consent and turned on the microphone. `in_app` names the app if the link was opened inside one (facebook, messenger, instagram, other_app); empty means a normal browser.
- `STEP_<session>_1_instructions.csv`, `STEP_<session>_2_sound_check.csv`, `STEP_<session>_3_practice.csv`: saved as the participant finishes each of these steps, with the time and the number of sound-check tries. For an unfinished session with no recordings, the last file shows where the person stopped (for example, 1 but no 2 = stopped at the sound check). If one of these small files cannot be sent it is skipped.
- `<session>_<order>_<trial>_<item>.wav`: one file per sentence, for example `7p36xg45_002_B1_T02_ngO.wav`. Practice and the sound check are not saved.
- `<session>_data_part1.csv`, `_part2.csv`: the trial log after each part, in case someone stops early.
- `<session>_data.csv`: the full trial log.
- `COMPLETE_<E###>_<session>.csv`: the participant finished. It also holds sex, age range, microphone type, sample rate and recording volume.

Participant numbers (E001, E002, ...) come from DataPipe's sequential condition counter. A number is given only after every recording has arrived, so people who quit never use one. `UNNUMBERED` means DataPipe could not be reached for a number.

Your own finished runs on the live link use up a number, so use the test link for practice.

## Recording quality

- **WAV, mono 16-bit, at the microphone's own sample rate** where the browser allows it, so the audio is not resampled.
- The browser's echo cancellation, noise suppression and automatic gain are switched off.
- **Fixed recording volume** is set by the sound check (Gurune settings: target level 0.12, maximum gain ×20). The volume drops only if a reading comes close to clipping.
- **Margins.** Each file starts with 0.5 s of sound from before the sentence appeared and runs 0.4 s past Done.
- **Columns in the CSV:**
  - Recording: `gain_used`, `level_peak`, `voice_ms`, `heard`, `attempt`, `read_again`, `interrupted`.
  - WAV measures: `wav_peak_dbfs`, `wav_clipped_samples`, `wav_speech_level_dbfs`, `wav_noise_floor_dbfs`, `wav_snr_db`, `wav_sample_rate`.
  - Microphone: `mic_type`. The microphone's name is never saved, because it can contain a person's name.
- **ASCII file names:** `O` stands for open o and `N` for ŋ, so `nsO` = nsɔ and `NkpO` = ŋkpɔ.
- **Item columns in the CSV:**
  - Orthography: `raw` (spelling without tones, e.g. ŋkpa), `display` (as shown, with tones, e.g. ŋ̀kpá), `nasal` (n, m or ŋ), `consonant` (e.g. kp), `vowel`.
  - Phonemic value (IPA), two ways:
    - `ipa_written`, `nasal_written_ipa`: the nasal as its letter reads (ǹkpá = /ǹk͡pá/).
    - `ipa_homorganic`, `nasal_homorganic_ipa`: the nasal takes the place of the next consonant (ǹpá = /m̀pá/, ǹkpá = /ŋ͡m̀k͡pá/, ǹká = /ŋ̀ká/, ǹfá = /ɱ̀fá/).
    - `consonant_ipa` (k͡p, ɡ͡b, ɡ …), `vowel_ipa`, `tone` (L.H).
  - What each speaker actually produced is not known to the app; it is coded afterwards from the recordings.
  - Features: `nasal_place`, `consonant_place` (labial, alveolar, velar, labial-velar, labiodental), `consonant_voicing`, `consonant_manner` (stop, fricative, lateral), `nasal_match` (yes = same place; partial = m or ŋ before kp/gb, or m before f; no).
  - Real words: `real_word` (yes for ŋgɔ and ŋkɔ, otherwise no) and `real_word_form` (the real Ewe word with the same consonant and vowel: ŋgɔ for ŋgɔ and ngɔ, ŋkɔ for ŋkɔ and nkɔ, ŋdɔ for ndɔ, ŋtɔ for ntɔ; empty for the rest). All four real words have a velar nasal, including before d and t.
  - Design: `role` (test, labial_control, alveolar_control, velar_control, filler), `block`, `position`, `trial_id` (part and position in that participant's order), `order_seed`.

## Files

- `index.html`: loads jsPsych 8 from unpkg and the scripts below.
- `config.js`: settings.
- `text.js`: all wording.
- `stimuli.js`: items, coding and the random orders.
- `wav.js`: WAV recorder.
- `recorder-worklet.js`: audio capture with the 0.5 s pre-roll.
- `experiment.js`: the timeline.

For local testing, use an HTTP server and open localhost. Microphone access requires localhost or HTTPS.
