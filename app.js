import {BLOCKS,PRACTICE,VERSION,currentItem,nextStep,beginNextBlock,queueRetry} from './stimuli.js';
import {Recorder,listMicrophones,PRE_ROLL_S,POST_ROLL_S} from './recorder.js';
import {issues,ISSUE_TEXT,TECHNICAL,MIN_RATE,asciiItem} from './quality.js';
import {openStore,readState,records,save,clear} from './storage.js';
import {csv,makeZip} from './formats.js';
const $=id=>document.getElementById(id), view=$('view');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let db,state,all=[],pending=null,recorder=null,busy=false,active=false,playUrl=null,raf=0,startTime=0,autoStop=null,interrupted=false;
const notify=t=>{$('notice').textContent=t;};
const click=(id,fn)=>{const el=$(id);if(el)el.onclick=()=>run(fn);};
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){console.error(e);notify(e.message||'Something went wrong. Your saved recordings are still available.');}finally{busy=false;}}
function setStep(id){document.querySelectorAll('.steps li').forEach(el=>el.classList.toggle('active',el.id===id));$('session-id').textContent=state?.id||'Not started';}
function resetAudio(){if(playUrl){URL.revokeObjectURL(playUrl);playUrl=null;}}
function closeMic(){cancelAnimationFrame(raf);recorder?.close();recorder=null;}
function baseHeader(eyebrow,title,copy=''){return `<div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${copy?`<p class="lead muted">${copy}</p>`:''}`;}
function home(){
 setStep('');resetAudio();
 view.innerHTML=baseHeader('', 'Ewe speech study', 'You will read 60 sentences in three blocks. You can take a break after each block.')+
 `<div class="instruction"><ol><li>Use a microphone in a quiet room.</li><li>Read each sentence aloud at your usual speaking pace.</li><li><strong>Do not pause between words.</strong></li><li>If you pause or make a mistake, mark the sentence to repeat at the end of the block.</li></ol></div>
 <p class="test-copy">This is a test version. Recordings are saved on this device. Nothing is uploaded.</p>
 <label><input type="checkbox" id="ack">I understand this is a test session.</label>
 <div class="actions"><button id="begin" disabled>Start</button>${state?`<button class="secondary" id="resume">${state.phase==='complete'?'View saved session':'Resume saved session'}</button>`:''}</div>${state?'<button class="quiet" id="export-existing">Download saved recordings</button>':''}`;
 $('ack').onchange=()=>{$('begin').disabled=!$('ack').checked;};
 click('begin',async()=>{if(state&&!confirm('Download any saved recordings first. Starting a new session deletes this browser’s previous session. Continue?'))return;await clear(db);all=[];navigator.storage?.persist?.().catch(()=>{});state={id:'NRP_'+crypto.randomUUID().slice(0,8),version:VERSION,created_at:new Date().toISOString(),phase:'check',practice:0,block:0,position:0,queue:[],makeup:0,pending_id:null};await save(db,state);render();});
 click('resume',async()=>{render();});click('export-existing',async()=>{await exportAll();});
}
function render(){
 resetAudio();pending=all.find(r=>r.id===state.pending_id)||null;notify('');
 if(state.phase==='complete')return summary(true);
 if(state.phase==='break')return blockBreak();
 const item=currentItem(state),phase=state.phase;
 const step=phase==='check'?'step-setup':phase==='practice'?'step-practice':`step-b${state.block+1}`;setStep(step);
 const blockCount=all.filter(r=>r.phase==='trial'&&r.status!=='discarded').map(r=>r.trial_id);const complete=new Set(blockCount).size;
 const heading=phase==='check'?'Microphone check':phase==='practice'?'Practice':phase==='makeup'?'Repeat the marked sentence.':`Block ${state.block+1}`;
 const copy=phase==='check'?'Allow microphone access, then record and listen to this sentence.':phase==='practice'?`Practice ${state.practice+1} of ${PRACTICE.length}. These recordings are kept separate from the study trials.`:phase==='makeup'?`Repetition ${state.makeup+1} of ${state.queue.length} for this block.`:'Read the sentence aloud at your usual speaking pace.';
 view.innerHTML=baseHeader(phase==='check'?'MICROPHONE CHECK':phase==='practice'?'PRACTICE':'SENTENCE RECORDING',heading,copy)+
 `<div class="trial-meta"><span>${phase==='trial'?`Sentence ${state.position+1} of 20`:phase==='makeup'?'End-of-block repetitions':'Prepare, record, listen'}</span><span>${complete} / 60 main trials recorded</span></div><progress max="60" value="${complete}" aria-label="Main trials recorded"></progress>
 <div class="phrase-panel" id="panel"><span class="eyebrow">READ ALOUD</span><div class="phrase" lang="ee">${esc(item.sentence)}</div><p class="no-pause">Do not pause between words.</p>
 <div class="record-controls"><button id="record"><span class="record-dot" aria-hidden="true"></span>${recorder?'Start recording':'Enable microphone'}</button></div>
 <div class="meter"><span>Microphone</span><div class="meter-track"><div id="meter-fill" class="meter-fill"></div></div><span class="timer" id="timer">0:00</span></div>
 ${phase==='check'&&recorder?'<div id="mic-choice" class="mic-choice"></div>':''}<div class="record-status" id="record-status" role="status" aria-live="polite">${recorder?'Ready when you are.':'Your browser will ask for microphone access.'}</div><div id="playback" class="playback"></div></div>
 <div id="review-actions"></div><div class="actions"><button class="quiet" id="pause-session">Save and pause</button><button class="quiet" id="download-progress">Download progress</button></div>`;
 click('record',async()=>{if(!recorder){await connect();return;}if(active)await stopCapture();else await startCapture();});
 click('pause-session',async()=>{closeMic();home();});click('download-progress',exportAll);
 if(phase==='check'&&recorder)micChoice();
 if(pending)showReview();else if(recorder)meterLoop();
}
async function micChoice(){
 const box=$('mic-choice');if(!box)return;const mics=await listMicrophones();
 const warn=recorder.micType==='bluetooth'||recorder.ctx.sampleRate<MIN_RATE?`<p class="warning">${ISSUE_TEXT.low_rate}</p>`:'';
 box.innerHTML=(mics.length>1?`<label class="small">Microphone<select id="mic-select">${mics.map((m,i)=>`<option value="${esc(m.deviceId)}"${m.deviceId===recorder.deviceId?' selected':''}>${esc(m.label||'Microphone '+(i+1))}</option>`).join('')}</select></label>`:'')+warn;
 const sel=$('mic-select');if(sel)sel.onchange=()=>run(async()=>{if(active||pending)return;localStorage.setItem('ewe-mic',sel.value);closeMic();await connect();});
}
async function connect(){
 notify('');const r=new Recorder();const saved=localStorage.getItem('ewe-mic')||undefined;try{try{await r.connect(saved);}catch(e){if(!saved||e.name==='NotAllowedError')throw e;r.close();localStorage.removeItem('ewe-mic');await r.connect();}recorder=r;recorder.onEnded=()=>{notify('The microphone disconnected. Check the connection before recording again.');if(active)run(stopCapture);else{closeMic();render();notify('The microphone disconnected. Enable it again to continue.');}};render();}catch(e){r.close();throw new Error(e.name==='NotAllowedError'?'Microphone access was not allowed. Enable it in your browser’s site settings, then try again.':e.message);}
}
function meterLoop(){
 cancelAnimationFrame(raf);
 function frame(){if(!recorder?.analyser)return;const a=new Float32Array(recorder.analyser.fftSize);recorder.analyser.getFloatTimeDomainData(a);let p=0;for(const x of a)p=Math.max(p,Math.abs(x));if($('meter-fill')){$('meter-fill').style.width=Math.min(100,p*200)+'%';$('meter-fill').style.background=p>.95?'#b53c3c':'#238b74';}if(active&&$('timer')){const secs=Math.floor((performance.now()-startTime)/1000);$('timer').textContent=`${Math.floor(secs/60)}:${String(secs%60).padStart(2,'0')}`;}raf=requestAnimationFrame(frame);}
 frame();
}
async function startCapture(){
 if(pending){notify('Keep this recording, mark it for repetition, or record it again before continuing.');return;}
 notify('');interrupted=false;await recorder.start();active=true;startTime=performance.now();$('panel').classList.add('recording');$('record').innerHTML='<span class="record-dot" aria-hidden="true"></span>Stop recording';$('record-status').textContent='Recording. Read the sentence once, then stop.';$('pause-session').disabled=true;$('download-progress').disabled=true;
 autoStop=setTimeout(()=>run(stopCapture),15000);meterLoop();
}
async function stopCapture(){
 if(!active)return;clearTimeout(autoStop);active=false;$('record').disabled=true;$('record-status').textContent='Saving recording on this device…';
 try{
  const audio=await recorder.stop(),item=currentItem(state),attempt=all.filter(r=>r.trial_id===item.trial_id).length+1;
  const record={id:crypto.randomUUID(),session_id:state.id,experiment_version:VERSION,phase:state.phase,trial_id:item.trial_id,block:item.block,position:item.position,raw_item:item.raw,display_item:item.display,sentence:item.sentence,consonant:item.consonant,vowel:item.vowel,role:item.role,attempt,status:'pending',repeat_reason:'',is_makeup:state.phase==='makeup',interrupted,issues:issues(audio).join(';'),browser:navigator.userAgent,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,...audio};
  const next={...state,pending_id:record.id};await save(db,next,record);state=next;all.push(record);render();
 }catch(e){render();throw e;}
}
function showReview(){
 const r=pending;playUrl=URL.createObjectURL(new Blob([r.wav],{type:'audio/wav'}));
 const probs=(r.issues||'').split(';').filter(Boolean),technical=probs.some(p=>TECHNICAL.includes(p)),main=['trial','makeup'].includes(state.phase);
 const verdict=probs.length?probs.map(p=>`<p class="warning">${ISSUE_TEXT[p]}</p>`).join(''):'<p class="good">Sound check: clear recording.</p>';
 $('playback').innerHTML=`<audio controls src="${playUrl}" aria-label="Your recording"></audio><div class="quality">${verdict}${r.interrupted?'<p class="warning">Recording interrupted: please check or repeat.</p>':''}</div>`;
 $('record').disabled=true;$('record').textContent='Recording saved';$('record-status').textContent=technical?'Please record this sentence again.':'Listen and choose what to do next.';
 let html;
 if(technical)html=`<div class="actions"><button id="retry">Record again</button></div><button class="quiet" id="accept">${state.phase==='check'?'Continue anyway':'Keep anyway'}</button>`;
 else if(main)html=`<label class="small">If a repetition is needed<select id="reason"><option value="pause">Pause between words</option><option value="mistake">Reading mistake</option><option value="noise">Noise or recording problem</option><option value="other">Other reason</option></select></label><div class="actions"><button id="accept">Keep and continue</button><button class="secondary" id="mark-repeat">Repeat at block end</button></div><p class="small">Marked recordings remain in the export. A new attempt is requested at the end of this block.</p>`;
 else html=`<div class="actions"><button id="accept">${state.phase==='check'?(probs.length?'Continue':'Sound is clear; continue'):'Continue'}</button><button class="secondary" id="retry">Record again</button></div><p class="small">Listen for a clear voice without distortion. Keep the microphone position steady.</p>`;
 $('review-actions').innerHTML=html;
 click('accept',async()=>{await decide(false);});click('mark-repeat',async()=>{await decide(true);});
 click('retry',async()=>{const updated={...r,status:'discarded',repeat_reason:technical?'technical: '+r.issues:'practice_or_mic_retry'};const next={...state,pending_id:null};await save(db,next,updated);all=all.map(x=>x.id===r.id?updated:x);state=next;render();});
}
async function decide(repeat){
 const updated={...pending,status:repeat?'repeat_requested':'accepted',repeat_reason:repeat?$('reason').value:''};
 let next={...state,pending_id:null};if(repeat)next=queueRetry(next,currentItem(state));next=nextStep(next);
 if(next.phase==='complete')next.completed_at=new Date().toISOString();
 await save(db,next,updated);all=all.map(x=>x.id===updated.id?updated:x);state=next;
 if(['break','complete'].includes(state.phase))closeMic();render();
}
function blockBreak(){
 setStep(`step-b${state.block+1}`);view.innerHTML='<div class="success-mark" aria-hidden="true">✓</div>'+baseHeader('TAKE A BREAK',`Block ${state.block+1} is complete.`,'Rest your voice before the next block. Keep your microphone position the same when you return.')+`<div class="actions"><button id="next-block">Begin block ${state.block+2}</button><button class="secondary" id="break-download">Download progress</button></div><button class="quiet" id="pause-break">Save and pause</button>`;
 click('next-block',async()=>{const next=beginNextBlock(state);await save(db,next);state=next;render();});click('break-download',exportAll);click('pause-break',async()=>home());
}
function summary(complete){
 closeMic();setStep('step-export');const main=all.filter(r=>['trial','makeup'].includes(r.phase)),accepted=new Set(main.filter(r=>r.status==='accepted').map(r=>r.trial_id)).size;
 view.innerHTML='<div class="success-mark" aria-hidden="true">✓</div>'+baseHeader('TEST SESSION',complete?'Your recordings are ready.':'Saved recordings','Download the session for listening and Praat review. Nothing has been uploaded.')+`<div class="summary"><div><strong>${accepted} / 60</strong><span>accepted main trials</span></div><div><strong>${main.length}</strong><span>main-trial attempts</span></div><div><strong>${all.length}</strong><span>audio files including checks</span></div></div>
 <div class="actions"><button id="download-all">Download WAV files and trial log</button><button class="secondary" id="back-home">Session overview</button></div><p id="export-status" role="status" class="small">The ZIP includes original attempts, repetitions, a CSV trial log, and the stimulus list.</p>
 <details><summary>Review individual recordings</summary><div class="results-wrap"><table class="results"><thead><tr><th>Trial</th><th>Item</th><th>Attempt</th><th>Status</th><th>Sound</th><th>Audio</th></tr></thead><tbody>${all.map((r,i)=>`<tr><td>${esc(r.trial_id)}</td><td lang="ee">${esc(r.display_item)}</td><td>${r.attempt}</td><td>${esc(r.status)}</td><td>${esc(r.issues||'ok')}</td><td><button class="quiet" data-audio="${i}">Download WAV</button></td></tr>`).join('')}</tbody></table></div></details><button class="quiet danger" id="delete-local">Delete this browser’s saved session</button>`;
 click('download-all',exportAll);click('back-home',async()=>home());document.querySelectorAll('[data-audio]').forEach(b=>b.onclick=()=>{const r=all[Number(b.dataset.audio)];download(new Blob([r.wav],{type:'audio/wav'}),filename(r));});
 click('delete-local',async()=>{if(!confirm('Delete all locally saved recordings? Download your ZIP first. This cannot be undone.'))return;await clear(db);state=null;all=[];home();});
}
function filename(r){const phase=['trial','makeup'].includes(r.phase)?'trials':r.phase;return `${phase}/${r.session_id}_${r.trial_id}_${asciiItem(r.raw_item)}_a${r.attempt}.wav`;}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name.split('/').pop();document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function exportAll(){
 if(!all.length){notify('There are no saved recordings yet.');return;}
 const enc=new TextEncoder(),table=all.map(({wav,...r})=>({...r,audio_file:filename(r)}));
 const files=all.map(r=>({name:filename(r),data:r.wav}));
 files.push({name:'trial_data.csv',data:enc.encode(csv(table))},{name:'session.json',data:enc.encode(JSON.stringify(state,null,2))},{name:'stimuli.csv',data:enc.encode(csv(BLOCKS.flat()))},{name:'README.txt',data:enc.encode(ZIP_README)});
 const zip=makeZip(files);download(zip,`${state.id}_ewe_speech_study.zip`);if($('export-status'))$('export-status').textContent='Download requested. Check your Downloads folder before deleting local recordings.';
}
const ZIP_README=`Ewe speech study - RESEARCHER TEST VERSION (${VERSION})
No uploads occurred. WAV files are mono 16-bit PCM, raw microphone signal: the browser's echo cancellation,
noise suppression and automatic gain were switched off, and no gain or filtering was applied afterwards.
The sample rate is the microphone's own rate where the browser allowed it (column sample_rate).
Each file starts with up to ${PRE_ROLL_S} s of sound from before Start was pressed (preroll_s) and runs ${POST_ROLL_S} s past Stop (postroll_s).
File names are ASCII: O stands for open o (U+0254), so nsO = nsɔ.
All attempts are preserved. Use status=accepted and phase=trial or makeup for accepted main trials.
Quality columns (raw signal, 40 ms frames): peak, peak_dbfs, clipped_samples (samples at full scale), speech_level_dbfs
(loudest frame), noise_floor_dbfs (10th percentile frame), snr_db, voice_ms (0 = no voice heard), mic_type
(built_in, external, bluetooth, other, unknown; the device name itself is not saved), and issues:
low_rate (below 32 kHz, usually Bluetooth), no_voice, clipped, quiet (below -45 dBFS), noisy (SNR below 20 dB).
Attempts discarded with repeat_reason "technical: ..." were recorded again at once because of those problems.
Microphone check and practice recordings are in separate folders.
No automated phonetic or nasal-place labels have been assigned.
`;
window.addEventListener('beforeunload',e=>{if(active){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){interrupted=true;run(async()=>{await stopCapture();notify('The page was hidden during recording. Listen to the saved attempt and mark it for repetition if needed.');});}});
try{db=await openStore();state=await readState(db);all=await records(db);all.sort((a,b)=>a.started_at.localeCompare(b.started_at));home();}catch(e){view.innerHTML=baseHeader('LOCAL STORAGE UNAVAILABLE','This browser cannot save the session.','Please use a browser with local storage enabled. Recordings cannot begin until local saving works.');notify(e.message);}
