const req=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
export async function openStore(){const r=indexedDB.open('ewe-nasal-root-pilot',1);r.onupgradeneeded=()=>{r.result.createObjectStore('state');r.result.createObjectStore('recordings',{keyPath:'id'});};return req(r);}
export async function readState(db){return req(db.transaction('state').objectStore('state').get('current'));}
export async function records(db){return req(db.transaction('recordings').objectStore('recordings').getAll());}
export function save(db,state,record){return new Promise((resolve,reject)=>{const tx=db.transaction(['state','recordings'],'readwrite');tx.objectStore('state').put(state,'current');if(record)tx.objectStore('recordings').put(record);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||new Error('Local save failed.'));});}
export function clear(db){return new Promise((resolve,reject)=>{const tx=db.transaction(['state','recordings'],'readwrite');tx.objectStore('state').clear();tx.objectStore('recordings').clear();tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});}
