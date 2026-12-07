// Stimuli: "xle ǹCV́ xi eve", low tone on the nasal and high tone on the vowel.
// Three fixed orders of the same 20 items, one per block. Every participant
// gets the same orders.
const VERSION = "pilot-3";

const ORDERS = [
  ["nsɔ", "ngɔ", "nba", "nta", "nkɔ", "nkpɔ", "ndɔ", "nkpa", "nda", "ngba", "nka", "nga", "npɔ", "nla", "ngbɔ", "npa", "nsa", "ntɔ", "nbɔ", "nlɔ"],
  ["nsɔ", "nkpɔ", "nla", "ndɔ", "nkpa", "ngɔ", "ngba", "nka", "nbɔ", "nta", "nlɔ", "npɔ", "nba", "nkɔ", "nda", "ntɔ", "ngbɔ", "nga", "npa", "nsa"],
  ["nlɔ", "nbɔ", "ngba", "ntɔ", "ngɔ", "ngbɔ", "nka", "nkpa", "nba", "nga", "npa", "ndɔ", "npɔ", "nda", "nkpɔ", "nsa", "nla", "nta", "nkɔ", "nsɔ"]
];

function makeItem(raw) {
  const vowel = raw.slice(-1), consonant = raw.slice(1, -1);
  const display = ("ǹ" + consonant + vowel + "́").normalize("NFC");
  const role = ["kp", "gb"].includes(consonant) ? "test"
    : ["p", "b"].includes(consonant) ? "labial_control"
    : ["t", "d"].includes(consonant) ? "alveolar_control"
    : ["k", "g"].includes(consonant) ? "velar_control" : "filler";
  return { raw: raw, display: display, consonant: consonant, vowel: vowel, role: role, sentence: `xle ${display} xi eve` };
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
