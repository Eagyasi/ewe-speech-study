// Stimuli: "xle NCV́ xi eve", low tone on the nasal and high tone on the vowel.
// 38 items: 19 nasal + consonant combinations, each with a and with ɔ. The
// nasal is written n, m or ŋ (items from "Nasal + Root Pilot - Recording
// Sheet.docx"). Each participant reads all 38 items three times, once per
// block, in a new random order for every block and every participant.
const VERSION = "pilot-5";

const ITEMS = [
  "npa", "npɔ", "nba", "nbɔ", "mpa", "mpɔ", "mba", "mbɔ",          // labials
  "nta", "ntɔ", "nda", "ndɔ",                                        // alveolars
  "nka", "nkɔ", "nga", "ngɔ", "ŋka", "ŋkɔ", "ŋga", "ŋgɔ",          // velars
  "nkpa", "nkpɔ", "ngba", "ngbɔ", "mkpa", "mkpɔ", "mgba", "mgbɔ",
  "ŋkpa", "ŋkpɔ", "ŋgba", "ŋgbɔ",                                    // labial-velars (test)
  "nsa", "nsɔ", "nla", "nlɔ", "nfa", "nfɔ"                           // fillers
];

const ROLES = { kp: "test", gb: "test", p: "labial_control", b: "labial_control",
  t: "alveolar_control", d: "alveolar_control", k: "velar_control", g: "velar_control" };

// Phonemic coding. Orthography: raw (no tones) and display (with tones).
// Phonemic value, two ways: ipa_written codes the nasal as the sound its letter
// stands for (n = /n/); ipa_homorganic gives the nasal the place of the next
// consonant (ǹpá = /m̀pá/, ǹkpá = /ŋ͡m̀k͡pá/). What each speaker actually said is
// coded later from the recordings.
const NASALS = {
  n: { ipa: "n", place: "alveolar" },
  m: { ipa: "m", place: "labial" },
  "ŋ": { ipa: "ŋ", place: "velar" }
};
const CONSONANTS = {
  p:  { ipa: "p",   place: "labial",       voicing: "voiceless", manner: "stop" },
  b:  { ipa: "b",   place: "labial",       voicing: "voiced",    manner: "stop" },
  t:  { ipa: "t",   place: "alveolar",     voicing: "voiceless", manner: "stop" },
  d:  { ipa: "d",   place: "alveolar",     voicing: "voiced",    manner: "stop" },
  k:  { ipa: "k",   place: "velar",        voicing: "voiceless", manner: "stop" },
  g:  { ipa: "\u0261", place: "velar",        voicing: "voiced",    manner: "stop" },
  kp: { ipa: "k\u0361p", place: "labial-velar", voicing: "voiceless", manner: "stop" },
  gb: { ipa: "\u0261\u0361b", place: "labial-velar", voicing: "voiced",    manner: "stop" },
  f:  { ipa: "f",   place: "labiodental",  voicing: "voiceless", manner: "fricative" },
  s:  { ipa: "s",   place: "alveolar",     voicing: "voiceless", manner: "fricative" },
  l:  { ipa: "l",   place: "alveolar",     voicing: "voiced",    manner: "lateral" }
};
// The nasal with the place of the following consonant.
const HOMORGANIC = { labial: "m", alveolar: "n", velar: "ŋ", "labial-velar": "ŋ\u0361m", labiodental: "\u0271" };
// Real Ewe words (from the researcher), all with a velar nasal. ŋgɔ and ŋkɔ are
// in the list as spelled. ngɔ, nkɔ, ndɔ and ntɔ differ from a real word only in
// the nasal letter, so a speaker may say the real word instead.
const REAL_WORDS = ["ŋgɔ", "ŋkɔ", "ŋdɔ", "ŋtɔ"];
const VOWELS = { a: "a", "ɔ": "ɔ" };

// Does the written nasal share the place of the consonant? Before kp/gb,
// m and ŋ each share one of the two places ("partial").
function nasalMatch(nasalPlace, consPlace) {
  if (nasalPlace === consPlace) return "yes";
  if (consPlace === "labial-velar" && (nasalPlace === "labial" || nasalPlace === "velar")) return "partial";
  if (consPlace === "labiodental" && nasalPlace === "labial") return "partial";
  return "no";
}

function makeItem(raw) {
  const nasal = raw[0], vowel = raw.slice(-1), consonant = raw.slice(1, -1);
  const display = (nasal + "\u0300" + consonant + vowel + "\u0301").normalize("NFC");
  const N = NASALS[nasal], C = CONSONANTS[consonant], V = VOWELS[vowel];
  if (!N || !C || !V) throw new Error("Unknown stimulus: " + raw);
  return {
    raw: raw, display: display, nasal: nasal, consonant: consonant, vowel: vowel,
    ipa_written: (N.ipa + "\u0300" + C.ipa + V + "\u0301").normalize("NFC"),
    ipa_homorganic: (HOMORGANIC[C.place] + "\u0300" + C.ipa + V + "\u0301").normalize("NFC"),
    nasal_written_ipa: N.ipa, nasal_homorganic_ipa: HOMORGANIC[C.place],
    consonant_ipa: C.ipa, vowel_ipa: V, tone: "L.H",
    nasal_place: N.place, consonant_place: C.place,
    consonant_voicing: C.voicing, consonant_manner: C.manner,
    nasal_match: nasalMatch(N.place, C.place),
    real_word: REAL_WORDS.includes(raw) ? "yes" : "no",
    real_word_form: REAL_WORDS.find((w) => w.slice(1) === consonant + vowel) || "",
    role: ROLES[consonant] || "filler", sentence: `xle ${display} xi eve`
  };
}

// ---------------------------------------------------------------- orders
// A small seeded random generator, so any participant's order can be rebuilt
// from the seed saved with their data (or tried with ?seed=12345).
function mulberry32(seed) {
  return function () {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ORDER_SEED = (() => {
  const given = new URLSearchParams(window.location.search).get("seed");
  if (given && /^\d+$/.test(given)) return Number(given) >>> 0;
  return crypto.getRandomValues(new Uint32Array(1))[0];
})();

// Rules for every order: the same consonant never comes twice in a row, and
// two test items (kp, gb) never come back to back. This holds across the
// break between blocks as well.
function fits(prev, next) {
  if (!prev) return true;
  if (prev.consonant === next.consonant) return false;
  if (prev.role === "test" && next.role === "test") return false;
  return true;
}

function makeOrder(items, prev, rand) {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const left = items.slice(), out = [];
    let last = prev;
    while (left.length) {
      const ok = left.filter((it) => fits(last, it));
      if (!ok.length) break;
      // Place the remaining test items first when they would otherwise run out
      // of spaces between non-test items.
      const tests = left.filter((it) => it.role === "test").length;
      const others = left.length - tests;
      let pool = ok;
      if (tests > others) { const t = ok.filter((it) => it.role === "test"); if (t.length) pool = t; }
      const pick = pool[Math.floor(rand() * pool.length)];
      left.splice(left.indexOf(pick), 1);
      out.push(pick);
      last = pick;
    }
    if (out.length === items.length) return out;
  }
  throw new Error("Could not build an order");
}

const BLOCKS = 3;
const TRIALS = [];
(() => {
  const rand = mulberry32(ORDER_SEED);
  const items = ITEMS.map(makeItem);
  let prev = null;
  for (let b = 1; b <= BLOCKS; b++) {
    makeOrder(items, prev, rand).forEach((it, t) => TRIALS.push(Object.assign({}, it, {
      block: b,
      position: t + 1,
      order: TRIALS.length + 1,
      trial_id: `B${b}_T${String(t + 1).padStart(2, "0")}`,
      order_seed: ORDER_SEED
    })));
    prev = TRIALS[TRIALS.length - 1];
  }
})();

// The sound check and the two practice sentences are never saved.
const CHECK_ITEM = makeItem("nsa");
const PRACTICE_ITEMS = ["nsa", "nlɔ"].map(makeItem);
