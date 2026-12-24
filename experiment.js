// Ewe production study. Built from the Gurune production study: same pages,
// same sound check and loudness guard, same uploads and participant numbers.
// The differences: WAV recordings (wav.js), Ewe sentences in three
// blocks (new random order per participant), no invitation codes, no payment, a "Read it again" button, and a
// level bar that moves while the microphone hears sound.
(function () {
  "use strict";

  const params = new URLSearchParams(window.location.search);
  const TEST_MODE = !CONFIG.DATAPIPE_ID || params.has("test");
  const TOTAL = TRIALS.length;

  const jsPsych = initJsPsych({
    show_progress_bar: true,
    auto_update_progress_bar: false,
    message_progress_bar: "",
    on_finish: showLastPage
  });

  // Every session has a random code. Files carry that code while the session
  // runs. The participant number is added only when the session is finished.
  const session = jsPsych.randomization.randomID(8);
  const started = new Date().toISOString();
  let participant = "";
  let isComplete = false;
  const csvLine = (values) => values.map((v) => `"${String(v === null || v === undefined ? "" : v).replace(/"/g, '""')}"`).join(",");
  const toCsv = (row) => csvLine(Object.keys(row)) + "\r\n" + csvLine(Object.values(row)) + "\r\n";
  const fill = (s, values) => s.replace(/\{(\w+)\}/g, (m, k) => (k in values ? values[k] : m));
  const pad = (n) => String(n).padStart(3, "0");
  const leaveWarning = (e) => { e.preventDefault(); e.returnValue = ""; };
  const round3 = (x) => Math.round(x * 1000) / 1000;

  // Links opened inside Facebook, Messenger, Instagram and similar apps use the
  // app's own small browser. The study asks those people to open the link in
  // Safari or Chrome. Returns the app's name, or "" for a normal browser.
  function inAppBrowser(ua) {
    if (/Messenger|MESSENGER|Orca-Android/.test(ua)) return "messenger";
    if (/Instagram/.test(ua)) return "instagram";
    if (/FBAN|FBAV|FB_IAB|FBIOS/.test(ua)) return "facebook";
    if (/; wv\)/.test(ua) || (/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua))) return "other_app";
    return "";
  }
  const IN_APP = inAppBrowser(navigator.userAgent);

  // -------------------------------------------------------------- uploads
  // Recordings are sent in the background, one at a time, so a slow
  // connection never holds the participant up. Failed files are retried at the end.
  const queue = [];
  const failed = [];
  const kept = [];          // test mode: recordings held for the last page
  const waiting = [];
  let running = false;
  let sent = 0;
  let sentAudio = 0;
  let queued = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function trySend(job) {
    const url = "https://pipe.jspsych.org/api/" + (job.kind === "csv" ? "data/" : "base64/");
    for (let attempt = 1; attempt <= CONFIG.UPLOAD_ATTEMPTS; attempt++) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "*/*" },
          body: JSON.stringify({ experimentID: CONFIG.DATAPIPE_ID, filename: job.filename, data: job.data })
        });
        if (res.ok) return true;
        job.error = `${res.status} ${(await res.text()).slice(0, 200)}`;
        if (res.status >= 400 && res.status < 500) return false;   // a retry will not help
      } catch (e) {
        job.error = String(e);
      }
      await sleep(1500 * attempt);
    }
    return false;
  }

  async function pump() {
    if (running) return;
    running = true;
    while (queue.length) {
      const job = queue.shift();
      if (await trySend(job)) { sent++; if (job.kind === "audio") sentAudio++; }
      else if (job.optional) queued--;      // progress notes are never worth holding anyone up
      else failed.push(job);
    }
    running = false;
    waiting.splice(0).forEach((resolve) => resolve());
  }

  function enqueue(job) { queued++; queue.push(job); pump(); }
  const busy = () => running || queue.length > 0;
  const whenIdle = () => (busy() ? new Promise((r) => waiting.push(r)) : Promise.resolve());

  function storeAudio(filename, base64, block) {
    const file = { kind: "audio", filename: filename, data: base64, mime: "audio/wav", block: block };
    if (TEST_MODE) kept.push(file); else enqueue(file);
  }

  const dataCsv = () => jsPsych.data.get().ignore(["response", "stimulus"]).csv();

  // ----------------------------------------------------------- microphone
  // The browser's echo cancellation, noise suppression and automatic gain
  // are switched off because they distort speech for acoustic analysis.
  // microphone -> volume (gain) -> level meter and WAV recorder.
  const mic = { ok: false, info: {}, stream: null, ctx: null, source: null, gain: null, analyser: null, heard: true };
  const MIC_CONSTRAINTS = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } };

  // Each recording gets a brand-new recorder object, as in the Gurune study.
  function newRecorder() {
    const Native = window.MediaRecorder;
    window.MediaRecorder = WavRecorder;
    try { jsPsych.pluginAPI.initializeMicrophoneRecorder(mic.stream); }
    finally { window.MediaRecorder = Native; }
  }

  async function openMic() {
    const stream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
    const track = stream.getAudioTracks()[0];
    const { ctx, source } = await makeAudioContext(stream);
    await ctx.audioWorklet.addModule("recorder-worklet.js");
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(gain);
    gain.connect(analyser);
    WavRecorder.capture = new WavCapture(ctx, gain);
    if (ctx.state !== "running") ctx.resume().catch(() => {});
    // Phones only let sound restart after a tap, so every tap tries.
    document.addEventListener("click", () => { if (ctx.state !== "running") ctx.resume().catch(() => {}); }, true);
    ctx.addEventListener("statechange", () => { if (ctx.state !== "running") interrupt("audio_" + ctx.state); });
    document.addEventListener("visibilitychange", () => { if (document.hidden) interrupt("page_hidden"); });
    mic.stream = stream; mic.ctx = ctx; mic.source = source; mic.gain = gain; mic.analyser = analyser;
    watchTrack(track);
    newRecorder();
    const s = track.getSettings();
    mic.info = {
      mic_type: micType(track.label),
      mic_sample_rate: s.sampleRate || null,
      recording_sample_rate: ctx.sampleRate,
      mic_echo_cancellation: s.echoCancellation === undefined ? null : s.echoCancellation,
      mic_noise_suppression: s.noiseSuppression === undefined ? null : s.noiseSuppression,
      mic_auto_gain: s.autoGainControl === undefined ? null : s.autoGainControl
    };
    jsPsych.data.addProperties({ mic_type: mic.info.mic_type, recording_sample_rate: ctx.sampleRate });
  }

  // ------------------------------------------------------- interruptions
  // On a phone, an alarm, a call or a notification sound can take the sound
  // away from the page: the audio stops or the microphone is muted, and it
  // does not come back by itself. When that happens during a sentence, the
  // recording is ended at once. Before the next recording a screen asks the
  // participant to tap Continue; that tap restarts the sound (and reopens
  // the microphone if needed), and the same sentence is read again.
  let recordingNow = false;
  let interruptedBy = "";
  let interruptions = 0;

  function watchTrack(track) {
    track.addEventListener("mute", () => interrupt("mic_muted"));
    track.addEventListener("ended", () => interrupt("mic_ended"));
  }

  function interrupt(reason) {
    if (!recordingNow || interruptedBy) return;
    interruptedBy = reason;
    const done = document.getElementById("finish-trial");
    if (done) done.click();
  }

  function micHealthy() {
    const track = mic.stream && mic.stream.getAudioTracks()[0];
    return !!(mic.ctx && mic.ctx.state === "running" && track && track.readyState === "live" && !track.muted);
  }

  async function repairMic() {
    try { if (mic.ctx.state !== "running") await mic.ctx.resume(); } catch (e) { /* tried below */ }
    await sleep(400);
    if (micHealthy()) return true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia(MIC_CONSTRAINTS);
      const source = mic.ctx.createMediaStreamSource(stream);
      try { mic.source.disconnect(); } catch (e) { /* already gone */ }
      mic.stream.getTracks().forEach((t) => t.stop());
      source.connect(mic.gain);
      mic.stream = stream; mic.source = source;
      watchTrack(stream.getAudioTracks()[0]);
      if (mic.ctx.state !== "running") await mic.ctx.resume();
      await sleep(400);
    } catch (e) { /* still broken: the screen is shown again */ }
    return micHealthy();
  }

  // Shown before a recording when the sound was interrupted or is not working.
  let needRepair = false;
  let repairTries = 0;
  const interruptScreen = {
    timeline: [
      {
        type: jsPsychHtmlButtonResponse,
        stimulus: () => (repairTries ? TEXT.interrupted_again_html : TEXT.interrupted_html),
        choices: () => [repairTries ? TEXT.interrupted_retry : TEXT.interrupted_button],
        data: { phase: "interrupted" }
      },
      {
        type: jsPsychCallFunction,
        async: true,
        func: (done) => {
          jsPsych.getDisplayElement().innerHTML = `<p>${TEXT.mic_wait}</p>`;
          repairMic().then((ok) => {
            repairTries = ok ? 0 : repairTries + 1;
            if (ok) needRepair = false;
            done({ phase: "mic_restart", mic_restarted: ok });
          });
        }
      }
    ],
    conditional_function: () => needRepair || !micHealthy(),
    loop_function: () => !micHealthy()
  };

  // Loudness meter: watches the signal while a sentence is being recorded,
  // and moves the level bar on the screen.
  const meter = { timer: null, raf: 0, rms: 0, peak: 0, buf: null, frames: [] };
  const TICK_MS = 40;

  function meterStart() {
    if (!mic.analyser) return;
    meter.rms = 0; meter.peak = 0; meter.frames = []; meter.t0 = performance.now();
    meter.buf = meter.buf || new Float32Array(mic.analyser.fftSize);
    clearInterval(meter.timer);
    meter.timer = setInterval(() => {
      // Only listen while a recording is being made, so that playback from
      // the phone's own speaker is never mistaken for the voice.
      let rec = null;
      try { rec = jsPsych.pluginAPI.getMicrophoneRecorder(); } catch (e) { rec = null; }
      if (rec && (rec.state === "inactive" || rec.state === "paused")) return;
      // Skip the first moment of each recording: the meter's buffer can still
      // hold sound from before the volume was last changed.
      if (performance.now() - meter.t0 < 150) return;
      mic.analyser.getFloatTimeDomainData(meter.buf);
      let sum = 0, peak = 0;
      for (let i = 0; i < meter.buf.length; i++) {
        const v = meter.buf[i];
        sum += v * v;
        if (v > peak) peak = v; else if (-v > peak) peak = -v;
      }
      const frame = Math.sqrt(sum / meter.buf.length);
      meter.frames.push(frame);
      meter.rms = Math.max(meter.rms, frame);
      meter.peak = Math.max(meter.peak, peak);
    }, TICK_MS);
    // The level bar: shows that the microphone hears the voice.
    const draw = () => {
      const bar = document.getElementById("level-fill");
      if (bar && mic.analyser) {
        mic.analyser.getFloatTimeDomainData(meter.buf);
        let p = 0;
        for (let i = 0; i < meter.buf.length; i++) p = Math.max(p, Math.abs(meter.buf[i]));
        bar.style.width = Math.min(100, p * 140) + "%";
        bar.style.background = p > 0.95 ? "#b53c3c" : "#238b74";
      }
      meter.raf = requestAnimationFrame(draw);
    };
    cancelAnimationFrame(meter.raf);
    draw();
  }

  function meterStop() {
    clearInterval(meter.timer);
    cancelAnimationFrame(meter.raf);
    return { rms: meter.rms, peak: meter.peak, frames: meter.frames.slice() };
  }

  // How many milliseconds of the recording were at least this loud.
  const soundMs = (frames, threshold) => frames.filter((f) => f >= threshold).length * TICK_MS;

  // Was a voice heard? The recording is judged against itself, not against a
  // fixed loudness, because a quiet voice is still a voice. A voice is sound
  // that stands well above the quietest moments of the same recording and
  // stays near its own loudest level for long enough to be a phrase. A tap
  // on the screen is too short, and a silent room has nothing that stands out.
  // (Checked against 1,125 real Gurune recordings on 18 November 2026.)
  function voiceMs(level) {
    const f = level.frames;
    if (!f.length) return 0;
    const sorted = f.slice().sort((a, b) => a - b);
    const floor = sorted[Math.floor(sorted.length * 0.05)];
    const top = level.rms;
    if (top < CONFIG.MIN_VOICE_LEVEL || top < 6 * floor) return 0;
    return soundMs(f, Math.max(4 * floor, 0.25 * top));
  }

  // The sound check runs before the volume is set, when a quiet microphone
  // and a silent room can look alike. So it accepts either a clearly loud
  // voice, or sound that stands well above the quietest moments of the same
  // recording for long enough to be a phrase and not a tap on the screen.
  function checkHeard(level) {
    if (!level.frames.length) return false;
    if (soundMs(level.frames, 0.02) >= CONFIG.MIN_VOICE_MS) return true;
    const sorted = level.frames.slice().sort((a, b) => a - b);
    const floor = sorted[Math.floor(sorted.length * 0.1)];
    return level.rms >= 0.002 && level.rms >= 4 * floor &&
      soundMs(level.frames, Math.max(0.002, 2.5 * floor)) >= CONFIG.MIN_VOICE_MS;
  }

  // Loudness guard: if a recording came close to the loudest level the
  // recorder can hold, lower the volume for everything that follows. The
  // volume is never raised again, so one loud sentence cannot be followed by
  // distorted ones. A change of volume does not change the formants.
  function guardGain(peak) {
    if (!mic.gain || !(peak > CONFIG.GUARD_PEAK)) return false;
    mic.gain.gain.value = Math.max(0.05, mic.gain.gain.value * CONFIG.SAFE_PEAK / peak);
    return true;
  }

  // --------------------------------------------------------------- trials
  const button = (html, label, extra) =>
    Object.assign({ type: jsPsychHtmlButtonResponse, stimulus: html, choices: [label] }, extra || {});

  const levelBar = '<div class="level"><div class="level-fill" id="level-fill"></div></div>';
  const display = (item, withAgain) =>
    `<div class="phrase" lang="ee">${item.sentence}</div><p class="no-pause">${TEXT.no_pause}</p>` +
    `<div class="rec">${TEXT.recording}</div>${levelBar}` +
    (withAgain ? `<p><button type="button" class="again" id="read-again">${TEXT.read_again}</button></p>` : "");

  // "Read it again": ends this recording the same way Done does, then shows
  // the same sentence again. Only the last reading is saved. (The plugin draws
  // the buttons only once recording has started, so the click is caught here.)
  let readAgain = false;
  document.addEventListener("click", (e) => {
    if (!e.target.closest || !e.target.closest("#read-again")) return;
    readAgain = true;
    const done = document.getElementById("finish-trial");
    if (done) done.click();
  });

  // If nothing was heard, the sentence is shown again. Only the attempt that
  // is kept gets a file. If several sentences in a row stay empty even after
  // their retries, the repeating is switched off so nobody gets stuck.
  let emptyRun = 0;
  function recordTrial(t) {
    let attempt = 0;
    let breaks = 0;
    let empties = 0;
    let again = false;
    let showEmpty = false;
    const trial = {
      type: jsPsychHtmlAudioResponse,
      stimulus: display(t, true),
      recording_duration: CONFIG.MAX_RECORDING_MS,
      show_done_button: true,
      done_button_label: TEXT.done,
      post_trial_gap: CONFIG.GAP_MS,
      data: Object.assign({ phase: "recording" }, t),
      on_start: () => { attempt += 1; readAgain = false; interruptedBy = ""; recordingNow = true; newRecorder(); },
      on_load: meterStart,
      on_finish: (data) => {
        recordingNow = false;
        const level = meterStop();
        // Interrupted (alarm, call, another app): this reading does not count.
        // After three interruptions on one sentence it is kept as it is, so
        // nobody gets stuck.
        const broken = interruptedBy || WavRecorder.lastProblem || (micHealthy() ? "" : "audio_not_running");
        if (broken && breaks < 3) {
          breaks += 1;
          interruptions += 1;
          Object.assign(data, WavRecorder.lastMetrics || {});
          data.attempt = attempt;
          data.interrupted = broken;
          data.kept = false;
          data.response = null;
          attempt -= 1;
          needRepair = true;
          again = true;
          showEmpty = false;
          return;
        }
        data.interrupted = broken || "";
        const voice = mic.analyser ? voiceMs(level) : null;
        const heard = voice === null ? null : voice >= CONFIG.MIN_VOICE_MS;
        data.level_peak = mic.analyser ? round3(level.peak) : null;
        data.level_rms = mic.analyser ? round3(level.rms) : null;
        data.gain_used = mic.gain ? round3(mic.gain.gain.value) : null;
        data.clipped = mic.analyser ? level.peak >= 0.99 : null;
        data.voice_ms = voice;
        data.heard = heard;
        data.attempt = attempt;
        data.read_again = readAgain;
        Object.assign(data, WavRecorder.lastMetrics || {});
        const emptyAgain = heard === false && !readAgain && empties < CONFIG.EMPTY_RETRIES && emptyRun < 3;
        if (emptyAgain) empties += 1;
        again = emptyAgain || (readAgain && attempt < CONFIG.MAX_READINGS);
        showEmpty = emptyAgain;
        data.kept = !again;
        guardGain(level.peak);
        if (again) { data.response = null; return; }
        emptyRun = heard === false ? emptyRun + 1 : 0;
        data.filename = `${session}_${pad(t.order)}_${t.trial_id}_${asciiItem(t.raw)}.wav`;
        data.mime_type = "audio/wav";
        storeAudio(data.filename, data.response, t.block);
        data.response = null;            // the audio is saved as its own file
        jsPsych.progressBar.progress = t.order / TOTAL;
      }
    };
    return {
      timeline: [
        interruptScreen,
        trial,
        { timeline: [button(TEXT.empty_html, TEXT.empty_button)], conditional_function: () => again && showEmpty }
      ],
      loop_function: () => again
    };
  }

  const practiceTrial = (item) => ({
    type: jsPsychHtmlAudioResponse,
    stimulus: display(item, false),
    recording_duration: CONFIG.MAX_RECORDING_MS,
    show_done_button: true,
    done_button_label: TEXT.done,
    allow_playback: true,
    record_again_button_label: TEXT.record_again,
    accept_button_label: TEXT.accept,
    data: { phase: "practice", raw: item.raw, sentence: item.sentence },
    on_start: newRecorder,
    on_load: meterStart,
    on_finish: (data) => {
      const level = meterStop();
      data.level_peak = mic.analyser ? round3(level.peak) : null;
      data.gain_used = mic.gain ? round3(mic.gain.gain.value) : null;
      guardGain(level.peak);
      data.response = null;
    }
  });

  // Sound check: one sentence is measured and the volume is set from it. If no
  // voice is heard the participant is asked to read it again.
  let checkTries = 0;
  const soundCheck = {
    timeline: [
      button(TEXT.check_html, TEXT.check_button),
      {
        type: jsPsychHtmlAudioResponse,
        stimulus: display(CHECK_ITEM, false),
        recording_duration: CONFIG.MAX_RECORDING_MS,
        show_done_button: true,
        done_button_label: TEXT.done,
        data: { phase: "sound_check" },
        on_start: () => { mic.gain.gain.value = 1; newRecorder(); },
        on_load: meterStart,
        on_finish: (data) => {
          const level = meterStop();
          checkTries += 1;
          const voice = checkHeard(level);
          // After the last allowed try the study goes on with its best guess.
          mic.heard = voice || checkTries >= CONFIG.CHECK_ATTEMPTS;
          if (mic.heard && level.rms > 0) {
            mic.gain.gain.value = Math.min(CONFIG.MAX_GAIN, Math.max(0.25, CONFIG.TARGET_LEVEL / level.rms));
          }
          data.response = null;
          data.check_voice = voice;
          data.check_attempt = checkTries;
          data.check_rms = round3(level.rms);
          data.mic_gain = round3(mic.gain.gain.value);
          jsPsych.data.addProperties({ mic_gain: round3(mic.gain.gain.value) });
        }
      },
      { timeline: [button(TEXT.check_fail_html, TEXT.check_retry)], conditional_function: () => !mic.heard }
    ],
    loop_function: () => !mic.heard
  };

  // Participant number: the next number in sequence, handed out by DataPipe.
  // This runs only after every recording has arrived, so only people who
  // finish get a number and the numbers have no gaps.
  const assignNumber = {
    type: jsPsychCallFunction,
    async: true,
    func: (done) => {
      jsPsych.getDisplayElement().innerHTML = `<p>${TEXT.number_wait}</p>`;
      const finish = (id, source) => {
        participant = id;
        jsPsych.data.addProperties({ participant: participant, participant_source: source });
        done({ phase: "participant_number", participant: id, participant_source: source });
      };
      if (TEST_MODE) { finish("TEST", "test"); return; }
      const fallback = () => finish("UNNUMBERED", "fallback");
      const abort = new AbortController();
      const timer = setTimeout(() => abort.abort(), 10000);
      fetch("https://pipe.jspsych.org/api/condition/", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "*/*" },
        body: JSON.stringify({ experimentID: CONFIG.DATAPIPE_ID }),
        signal: abort.signal
      })
        .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
        .then((json) => {
          clearTimeout(timer);
          if (Number.isInteger(json.condition)) finish(CONFIG.PARTICIPANT_PREFIX + pad(json.condition + 1), "sequence");
          else fallback();
        })
        .catch(() => { clearTimeout(timer); fallback(); });
    }
  };

  const micLoop = {
    timeline: [
      button(TEXT.mic_html, TEXT.mic_button),
      {
        type: jsPsychCallFunction,
        async: true,
        func: (done) => {
          jsPsych.getDisplayElement().innerHTML = `<p>${TEXT.mic_wait}</p>`;
          openMic()
            .then(() => { mic.ok = true; done(Object.assign({ mic_ok: true }, mic.info)); })
            .catch((e) => { mic.ok = false; done({ mic_ok: false, mic_error: String(e) }); });
        }
      },
      { timeline: [button(TEXT.mic_error_html, TEXT.mic_retry)], conditional_function: () => !mic.ok }
    ],
    loop_function: () => !mic.ok
  };

  let gaveUp = false;

  // Completion record: one small file that exists only for finished sessions.
  const markComplete = {
    type: jsPsychCallFunction,
    func: () => {
      const device = jsPsych.data.get().filter({ trial_type: "browser-check" }).values()[0] || {};
      const record = {
        trial_type: "completion-record",
        participant: participant,
        session: session,
        status: "complete",
        started: started,
        completed: new Date().toISOString(),
        version: VERSION,
        order_seed: ORDER_SEED,
        expected_recordings: TOTAL,
        recordings_sent: TEST_MODE ? kept.length : sentAudio,
        browser: device.browser,
        os: device.os,
        mobile: device.mobile,
        mic_type: mic.info.mic_type,
        recording_sample_rate: mic.info.recording_sample_rate,
        mic_gain: mic.gain ? round3(mic.gain.gain.value) : "",
        interruptions: interruptions,
        sex: about.sex,
        age_range: about.age_range
      };
      isComplete = true;
      if (TEST_MODE) return;
      enqueue({ kind: "csv", filename: `COMPLETE_${participant}_${session}.csv`, data: toCsv(record) });
      enqueue({ kind: "csv", filename: `${session}_data.csv`, data: dataCsv() });
    }
  };

  // Start record: lets an unfinished session be traced.
  const markStart = {
    type: jsPsychCallFunction,
    func: () => {
      if (TEST_MODE) return;
      const device = jsPsych.data.get().filter({ trial_type: "browser-check" }).values()[0] || {};
      enqueue({
        kind: "csv",
        filename: `START_${session}.csv`,
        data: toCsv({
          trial_type: "start-record",      // DataPipe rejects a CSV without this column
          session: session,
          started: started,
          version: VERSION,
          order_seed: ORDER_SEED,
          expected_recordings: TOTAL,
          browser: device.browser,
          os: device.os,
          mobile: device.mobile,
          mic_type: mic.info.mic_type,
          recording_sample_rate: mic.info.recording_sample_rate,
          in_app: IN_APP
        })
      });
    }
  };

  // Progress notes: one small file for each step finished before the first real
  // recording, so an unfinished session shows where the person stopped.
  // They are optional: if one cannot be sent it is dropped.
  const markStep = (number, step) => ({
    type: jsPsychCallFunction,
    func: () => {
      if (TEST_MODE) return;
      enqueue({
        kind: "csv",
        optional: true,
        filename: `STEP_${session}_${number}_${step}.csv`,
        data: toCsv({
          trial_type: "step-record",
          session: session,
          step: number,
          finished: step,
          time: new Date().toISOString(),
          seconds_since_start: Math.round((Date.now() - Date.parse(started)) / 1000),
          sound_check_tries: checkTries,
          in_app: IN_APP
        })
      });
    }
  });

  // A copy of the trial data after each part, in case someone stops early.
  const partData = (part) => ({
    type: jsPsychCallFunction,
    func: () => { if (!TEST_MODE) enqueue({ kind: "csv", filename: `${session}_data_part${part}.csv`, data: dataCsv() }); }
  });

  const field = (label, input) => `<p><label>${label}<br>${input}</label></p>`;

  // Two questions about the speaker. The answers are research data: they are
  // added to every row of the trial table and to the completion record.
  const about = { sex: "", age_range: "" };
  const aboutForm = {
    type: jsPsychSurveyHtmlForm,
    preamble: TEXT.about_html,
    html:
      field(TEXT.about_sex, `<select name="sex" required><option value="">${TEXT.about_choose}</option>` +
        `<option value="F">${TEXT.about_female}</option><option value="M">${TEXT.about_male}</option></select>`) +
      field(TEXT.about_age, `<select name="age_range" required><option value="">${TEXT.about_choose}</option>` +
        (CONFIG.AGE_RANGES || []).map((a) => `<option>${a}</option>`).join("") + "</select>"),
    button_label: TEXT.about_button,
    data: { phase: "about" },
    on_finish: (data) => {
      const r = data.response || {};
      about.sex = r.sex || "";
      about.age_range = r.age_range || "";
      jsPsych.data.addProperties({ sex: about.sex, age_range: about.age_range });
    }
  };

  const saving = {
    type: jsPsychCallFunction,
    async: true,
    func: (done) => {
      const el = jsPsych.getDisplayElement();
      const render = () => { el.innerHTML = fill(TEXT.saving_html, { sent: sent, total: queued }); };
      render();
      const tick = setInterval(render, 500);
      whenIdle().then(() => {
        clearInterval(tick);
        done({ phase: "saving", uploads_sent: sent, uploads_failed: failed.length });
      });
    }
  };

  const retry = {
    timeline: [{
      type: jsPsychHtmlButtonResponse,
      stimulus: () =>
        fill(TEXT.failed_html, { n: failed.length }) +
        `<p class="note">${failed.length ? failed[0].error || "" : ""}</p>`,
      choices: [TEXT.failed_button, TEXT.failed_skip],
      on_finish: (data) => {
        if (data.response === 0) { failed.splice(0).forEach((job) => queue.push(job)); pump(); }
        else { gaveUp = true; }
      }
    }],
    conditional_function: () => failed.length > 0
  };

  // ------------------------------------------------------------- timeline
  const timeline = [];

  // Shown first, and only inside an app's own browser. Nothing is saved here.
  if (IN_APP) {
    const query = new URLSearchParams(window.location.search);
    query.delete("fbclid");
    const link = window.location.origin + window.location.pathname + (query.toString() ? "?" + query.toString() : "");
    timeline.push(button(fill(TEXT.in_app_html, { link: link.replace(/&/g, "&amp;").replace(/"/g, "&quot;") }), TEXT.in_app_continue, {
      button_html: (choice) => `<button type="button" class="again">${choice}</button>`,
      on_load: () => {
        const copy = document.getElementById("copy-link");
        const box = document.getElementById("study-link");
        copy.addEventListener("click", async () => {
          let ok = false;
          try { await navigator.clipboard.writeText(link); ok = true; }
          catch (e) {
            box.focus(); box.setSelectionRange(0, link.length);
            try { ok = document.execCommand("copy"); } catch (e2) { ok = false; }
          }
          copy.textContent = ok ? TEXT.in_app_copied : TEXT.in_app_copy_failed;
        });
      }
    }));
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.AudioWorkletNode) {
    timeline.push({ type: jsPsychHtmlButtonResponse, stimulus: TEXT.unsupported_html, choices: [] });
  } else {
    timeline.push(button((TEST_MODE ? TEXT.test_note : "") + TEXT.consent_html, TEXT.consent_button, {
      on_finish: () => window.addEventListener("beforeunload", leaveWarning)
    }));
    timeline.push({
      type: jsPsychCallFunction,
      func: () => jsPsych.data.addProperties({ session: session, started: started, version: VERSION, test_mode: TEST_MODE, in_app: IN_APP })
    });
    if (CONFIG.ASK_ABOUT) timeline.push(aboutForm);
    timeline.push({
      type: jsPsychBrowserCheck,
      features: ["width", "height", "browser", "browser_version", "mobile", "os"]
    });
    timeline.push(micLoop);
    timeline.push(markStart);
    timeline.push(button(TEXT.instructions_html, TEXT.instructions_button));
    timeline.push(markStep(1, "instructions"));
    timeline.push(interruptScreen);
    timeline.push(soundCheck);
    timeline.push(markStep(2, "sound_check"));
    timeline.push(button(TEXT.practice_intro_html, TEXT.practice_button));
    PRACTICE_ITEMS.forEach((item) => { timeline.push(interruptScreen); timeline.push(practiceTrial(item)); });
    timeline.push(markStep(3, "practice"));

    // Each part starts with its own screen. From Part 2 on, that screen is
    // also the rest between parts.
    TRIALS.forEach((t, i) => {
      if (i === 0 || TRIALS[i - 1].block !== t.block) {
        if (i > 0) timeline.push(partData(t.block - 1));
        const rest = i > 0 ? fill(TEXT.rest_html, { done: t.block - 1 }) : "";
        timeline.push(button(rest + fill(TEXT.block_html, { part: t.block }), TEXT.block_button));
      }
      timeline.push(recordTrial(t));
    });

    // The ending. A session counts as finished only when every recording has
    // arrived. Only then does it get a number and a completion record.
    const drain = () => ({
      timeline: [saving, retry],
      conditional_function: () => !TEST_MODE,
      loop_function: () => !gaveUp && (failed.length > 0 || busy())
    });
    const allArrived = () => !gaveUp && failed.length === 0;

    timeline.push(drain());
    timeline.push({ timeline: [assignNumber, markComplete, drain()], conditional_function: allArrived });
  }

  // ------------------------------------------------------------ last page
  function toBlob(file) {
    const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
    return new Blob([bytes], { type: file.mime });
  }

  function reviewTable(files) {
    let html = `<p id="review-summary">${files.length} recordings. Checking the sound…</p><table>`;
    [1, 2, 3].forEach((block) => {
      const group = files.filter((f) => f.block === block);
      if (!group.length) return;
      html += `<tr><th colspan="4">Part ${block} (${group.length})</th></tr>`;
      group.forEach((f) => {
        const i = files.indexOf(f);
        const url = URL.createObjectURL(toBlob(f));
        html += `<tr><td>${f.filename}</td><td><audio controls preload="metadata" src="${url}"></audio></td>` +
                `<td id="check-${i}">…</td><td><a download="${f.filename}" href="${url}">${TEXT.download}</a></td></tr>`;
      });
    });
    return html + "</table>";
  }

  // Decodes every recording and reports its length and loudness, so a silent
  // or empty file is obvious without listening to all of them.
  async function checkSound(files) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    const ctx = new Ctx();
    let problems = 0;
    for (let i = 0; i < files.length; i++) {
      const cell = document.getElementById(`check-${i}`);
      let label;
      try {
        const audio = await ctx.decodeAudioData(await toBlob(files[i]).arrayBuffer());
        const samples = audio.getChannelData(0);
        let peak = 0;
        for (let k = 0; k < samples.length; k++) peak = Math.max(peak, Math.abs(samples[k]));
        const level = peak < 0.01 ? "NO SOUND" : peak < 0.05 ? "very quiet" : peak > 0.99 ? "too loud" : "ok";
        if (level === "NO SOUND" || audio.duration < 0.3) problems++;
        label = `${audio.duration.toFixed(1)} s, ${level}`;
      } catch (e) {
        problems++;
        label = "CANNOT BE READ";
      }
      if (cell) { cell.textContent = label; if (/[A-Z]{3}/.test(label)) cell.className = "bad"; }
    }
    const summary = document.getElementById("review-summary");
    if (summary) summary.textContent = `${files.length} recordings. ${problems ? problems + " with a problem." : "All have sound."}`;
  }

  function showLastPage() {
    window.removeEventListener("beforeunload", leaveWarning);
    const unsent = failed.filter((job) => job.kind === "audio");
    const files = TEST_MODE ? kept : unsent;
    const code = fill(TEXT.end_code_html, { code: participant && isComplete ? participant : session });
    let html = TEXT.end_html + code;
    if (TEST_MODE || failed.length) {
      const csv = URL.createObjectURL(new Blob([dataCsv()], { type: "text/csv" }));
      html = (TEST_MODE ? TEXT.end_test_html : fill(TEXT.failed_html, { n: failed.length }) + code) +
        `<div class="review"><p><a download="${session}_data.csv" href="${csv}">${TEXT.download_data}</a></p>` +
        reviewTable(files) + `</div>`;
    }
    jsPsych.getDisplayElement().innerHTML = html;
    const bar = document.querySelector("#jspsych-progressbar-container");
    if (bar) bar.style.display = "none";
    if (TEST_MODE || failed.length) checkSound(files);
  }

  jsPsych.run(timeline);
})();
