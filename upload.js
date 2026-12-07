// Uploads to DataPipe (pipe.jspsych.org), which stores the files in the
// researcher's Google Drive. Audio goes to /api/base64/, CSV files to /api/data/.
import {CONFIG} from './config.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function toBase64(buffer) {
  const bytes = new Uint8Array(buffer); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// Returns true when DataPipe accepted the file. A 4xx answer (for example a
// file name that already exists) is not retried, because retrying will not help.
export async function sendFile(kind, filename, data) {
  const url = 'https://pipe.jspsych.org/api/' + (kind === 'csv' ? 'data/' : 'base64/');
  let error = '';
  for (let attempt = 1; attempt <= CONFIG.UPLOAD_ATTEMPTS; attempt++) {
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {'Content-Type': 'application/json', Accept: '*/*'},
        body: JSON.stringify({experimentID: CONFIG.DATAPIPE_ID, filename, data}),
      });
      if (res.ok) return {ok: true};
      error = `${res.status} ${(await res.text()).slice(0, 200)}`;
      if (res.status >= 400 && res.status < 500) return {ok: false, error, final: true};
    } catch (e) { error = String(e); }
    await sleep(1500 * attempt);
  }
  return {ok: false, error};
}

// The next participant number from DataPipe's sequential condition counter.
// Every call uses up a number, so it is called once, at the very end.
export async function nextNumber() {
  const abort = new AbortController(), timer = setTimeout(() => abort.abort(), 10000);
  try {
    const res = await fetch('https://pipe.jspsych.org/api/condition/', {
      method: 'POST',
      headers: {'Content-Type': 'application/json', Accept: '*/*'},
      body: JSON.stringify({experimentID: CONFIG.DATAPIPE_ID}),
      signal: abort.signal,
    });
    const json = res.ok ? await res.json() : null;
    if (json && Number.isInteger(json.condition)) return CONFIG.PARTICIPANT_PREFIX + String(json.condition + 1).padStart(3, '0');
  } catch {}
  finally { clearTimeout(timer); }
  return null;
}
