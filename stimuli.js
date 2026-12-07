export const VERSION = 'pilot-test-1';
export const ORDERS = [
 ['nsɔ','ngɔ','nba','nta','nkɔ','nkpɔ','ndɔ','nkpa','nda','ngba','nka','nga','npɔ','nla','ngbɔ','npa','nsa','ntɔ','nbɔ','nlɔ'],
 ['nsɔ','nkpɔ','nla','ndɔ','nkpa','ngɔ','ngba','nka','nbɔ','nta','nlɔ','npɔ','nba','nkɔ','nda','ntɔ','ngbɔ','nga','npa','nsa'],
 ['nlɔ','nbɔ','ngba','ntɔ','ngɔ','ngbɔ','nka','nkpa','nba','nga','npa','ndɔ','npɔ','nda','nkpɔ','nsa','nla','nta','nkɔ','nsɔ']
];
export function makeItem(raw) {
 const vowel = raw.slice(-1), consonant = raw.slice(1,-1);
 const display = ('n\u0300' + consonant + vowel + '\u0301').normalize('NFC');
 const role = ['kp','gb'].includes(consonant) ? 'test' : ['p','b'].includes(consonant) ? 'labial_control' : ['t','d'].includes(consonant) ? 'alveolar_control' : ['k','g'].includes(consonant) ? 'velar_control' : 'filler';
 return {raw, display, consonant, vowel, role, sentence:`xle ${display} xi eve`};
}
export const BLOCKS = ORDERS.map((order,b)=>order.map((raw,t)=>({...makeItem(raw), block:b+1, position:t+1, trial_id:`B${b+1}_T${String(t+1).padStart(2,'0')}`})));
export const PRACTICE = ['nsa','nlɔ'].map((raw,i)=>({...makeItem(raw),trial_id:`PRACTICE_${i+1}`,block:0,position:i+1}));
export function nextStep(state) {
 const s = structuredClone(state);
 if(s.phase==='check') {s.phase='practice';s.practice=0;return s;}
 if(s.phase==='practice') {s.practice++;if(s.practice>=PRACTICE.length){s.phase='trial';s.block=0;s.position=0;}return s;}
 if(s.phase==='trial') {
  s.position++;
  if(s.position>=20) {s.phase=s.queue.length?'makeup':'break';s.makeup=0;}
 } else if(s.phase==='makeup') {
  s.makeup++;
  if(s.makeup>=s.queue.length)s.phase='break';
 }
 if(s.phase==='break' && s.block===2)s.phase='complete';
 return s;
}
export function beginNextBlock(state) {return {...state,phase:'trial',block:state.block+1,position:0,queue:[],makeup:0};}
export function queueRetry(state,item) {const s=structuredClone(state);s.queue.push({...item});return s;}
export function currentItem(s) {
 if(s.phase==='check')return {...makeItem('nsa'),trial_id:'MIC_CHECK',block:0,position:0};
 if(s.phase==='practice')return PRACTICE[s.practice];
 if(s.phase==='makeup')return s.queue[s.makeup];
 return BLOCKS[s.block]?.[s.position];
}
