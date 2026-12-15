// Stimuli: "xle NCV́ xi eve", low tone on the nasal and high tone on the vowel.
// 38 items: 19 nasal + consonant combinations, each with a and with ɔ. The
// nasal is written n, m or ŋ. Three fixed orders of the same 38 items, one per
// block (from "Nasal + Root Pilot - Recording Sheet.docx"). Every participant
// gets the same orders.
const VERSION = "pilot-4";

const ORDERS = [
  [
    "nla", "ngbɔ", "mbɔ", "nkɔ", "ŋga", "mgbɔ", "nka", "nbɔ", "nlɔ", "mpa",
    "mgba", "nga", "ngba", "ndɔ", "nba", "nsɔ", "mba", "ŋgɔ", "ŋkpa", "ŋgba",
    "mkpɔ", "mpɔ", "nfɔ", "ŋkpɔ", "ŋka", "mkpa", "ŋkɔ", "nkpa", "ngɔ", "nfa",
    "ntɔ", "ŋgbɔ", "nda", "nta", "npa", "nkpɔ", "npɔ", "nsa"
  ],
  [
    "nfɔ", "mpɔ", "ngbɔ", "nkpa", "ŋgɔ", "ŋkpa", "mpa", "ngba", "nsɔ", "nta",
    "nbɔ", "mgbɔ", "mba", "ŋkpɔ", "ŋgba", "nsa", "mgba", "ŋka", "nga", "ndɔ",
    "mbɔ", "nda", "nfa", "nkɔ", "ntɔ", "mkpɔ", "ŋga", "ŋgbɔ", "ŋkɔ", "nla",
    "nkpɔ", "npa", "nka", "ngɔ", "mkpa", "nba", "npɔ", "nlɔ"
  ],
  [
    "nlɔ", "ŋgbɔ", "mpɔ", "ŋkpɔ", "nba", "nda", "ŋka", "nga", "nsa", "ŋga",
    "nkpɔ", "npa", "mba", "ndɔ", "ngbɔ", "nla", "mpa", "mbɔ", "mgba", "nta",
    "ŋkpa", "ŋgɔ", "nsɔ", "npɔ", "mkpɔ", "nbɔ", "mgbɔ", "nka", "ngba", "nfɔ",
    "mkpa", "ŋkɔ", "ŋgba", "ngɔ", "nkɔ", "nkpa", "ntɔ", "nfa"
  ]
];

const ROLES = { kp: "test", gb: "test", p: "labial_control", b: "labial_control",
  t: "alveolar_control", d: "alveolar_control", k: "velar_control", g: "velar_control" };

function makeItem(raw) {
  const nasal = raw[0], vowel = raw.slice(-1), consonant = raw.slice(1, -1);
  const display = (nasal + "\u0300" + consonant + vowel + "\u0301").normalize("NFC");
  return {
    raw: raw, display: display, nasal: nasal, consonant: consonant, vowel: vowel,
    role: ROLES[consonant] || "filler", sentence: `xle ${display} xi eve`
  };
}

const TRIALS = [];
ORDERS.forEach((order, b) => order.forEach((raw, t) => TRIALS.push(Object.assign(makeItem(raw), {
  block: b + 1,
  position: t + 1,
  order: TRIALS.length + 1,
  trial_id: `B${b + 1}_T${String(t + 1).padStart(2, "0")}`
}))));

// The sound check and the two practice sentences are never saved.
const CHECK_ITEM = makeItem("nsa");
const PRACTICE_ITEMS = ["nsa", "nlɔ"].map(makeItem);
