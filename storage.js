// Everything is kept in this browser (IndexedDB) until it has been sent, so a
// reload or a lost connection does not lose recordings. Test runs use their own
// store, so a practice run never mixes with a real session.
const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function openStore(test){const r=indexedDB.open(test?'ewe-nasal-root-pilot-test':'ewe-nasal-root-pilot',1);r.onupgradeneeded=()=>{r.result.createObjectStore('state');r.result.createObjectStore('recordings',{keyPath:'id'});};return req(r);}
export async function readState(db){return req(db.transaction('state').objectStore('state').get('current'));}
export async function readUploaded(db){return (await req(db.transaction('state').objectStore('state').get('uploaded')))||[];}
export function saveUploaded(db,ids){return new Promise((resolve,reject)=>{const tx=db.transaction('state','readwrite');tx.objectStore('state').put(ids,'uploaded');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
export async function records(db){return req(db.transaction('recordings').objectStore('recordings').getAll());}
export function save(db,state,record){return new Promise((resolve,reject)=>{const tx=db.transaction(['state','recordings'],'readwrite');tx.objectStore('state').put(state,'current');if(record)tx.objectStore('recordings').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Local save failed.'));});}
export function clear(db){return new Promise((resolve,reject)=>{const tx=db.transaction(['state','recordings'],'readwrite');tx.objectStore('state').clear();tx.objectStore('recordings').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
