import {BLOCKS,PRACTICE,VERSION,currentItem,nextStep,beginNextBlock,queueRetry} from './stimuli.js';
import {Recorder,listMicrophones,PRE_ROLL_S,POST_ROLL_S} from './recorder.js';
import {issues,ISSUE_TEXT,TECHNICAL,MIN_RATE,asciiItem} from './quality.js';
import {openStore,readState,readUploaded,saveUploaded,records,save,clear} from './storage.js';
import {csv,makeZip} from './formats.js';
import {CONFIG,TEST_MODE} from './config.js';
import {CONSENT_HTML,CONSENT_BUTTON} from './text.js';
import {sendFile,toBase64,nextNumber} from './upload.js';
const $=id=>document.getElementById(id), view=$('view');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let db,state,all=[],pending=null,recorder=null,busy=false,active=false,playUrl=null,raf=0,startTime=0,autoStop=null,interrupted=false;
let uploaded=new Set(),skip=new Set(),pumping=null;
const notify=t=>{$('notice').textContent=t;};
const click=(id,fn)=>{const el=$(id);if(el)el.onclick=()=>run(fn);};
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){console.error(e);notify(e.message||'Something went wrong. Your saved recordings are still available.');}finally{busy=false;}}
function setStep(id){document.querySelectorAll('.steps li').forEach(el=>el.classList.toggle('active',el.id===id));$('session-id').textContent=state?.id||'Not started';}
function resetAudio(){if(playUrl){URL.revokeObjectURL(playUrl);playUrl=null;}}
function closeMic(){cancelAnimationFrame(raf);recorder?.close();recorder=null;}
function baseHeader(eyebrow,title,copy=''){return `<div class="eyebrow">${eyebrow}</div><h1>${title}</h1>${copy?`<p class="lead muted">${copy}</p>`:''}`;}
const sessionCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>'abcdefghijkmnpqrstuvwxyz23456789'[b%32]).join('');
const mobile=()=>/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

// ---------------------------------------------------------------- start pages
function home(){
 setStep('');resetAudio();
 if(state?.phase==='complete')return finished();
 if(state){
  view.innerHTML=baseHeader('','Welcome back','Your progress is saved on this device. You can carry on where you stopped.')+
  `<div class="actions"><button id="resume">Continue</button></div><button class="quiet" id="restart">Start again from the beginning</button>${TEST_MODE?'<button class="quiet" id="export-existing">Download saved recordings</button>':''}`;
  click('resume',async()=>render());click('export-existing',exportAll);
  click('restart',async()=>{const unsent=all.filter(r=>!uploaded.has(r.id)).length;if(!confirm(TEST_MODE?'Download any saved recordings first. Starting again deletes this practice run. Continue?':unsent?`${unsent} recording(s) have not been sent yet and will be lost. Start again anyway?`:'Start again from the beginning?'))return;await clear(db);await saveUploaded(db,[]);uploaded=new Set();all=[];state=null;consent();});
  return;
 }
 consent();
}
function consent(){
 view.innerHTML=CONSENT_HTML+(TEST_MODE?'<p class="test-copy">Test mode: nothing is uploaded and no participant number is used.</p>':'')+`<div class="actions"><button id="agree">${CONSENT_BUTTON}</button></div>`;
 click('agree',async()=>instructions());
}
function instructions(){
 view.innerHTML=baseHeader('','Before you start','You will read 60 sentences in three blocks. You can take a break after each block.')+
 `<div class="instruction"><ol><li>Find a quiet place. Keep the microphone about a hand's length from your mouth.</li><li>Read each sentence aloud at your usual speaking pace.</li><li><strong>Do not pause between words.</strong></li><li>Listen to each recording. If you paused or made a mistake, choose <em>Repeat at block end</em>.</li></ol></div>
 <div class="actions"><button id="begin">Start</button></div>`;
 click('begin',startSession);
}
async function startSession(){
 await clear(db);await saveUploaded(db,[]);uploaded=new Set();all=[];navigator.storage?.persist?.().catch(()=>{});
 const now=new Date().toISOString();
 state={id:sessionCode(),version:VERSION,test:TEST_MODE,created_at:now,consented_at:now,phase:'check',practice:0,block:0,position:0,queue:[],makeup:0,pending_id:null};
 await save(db,state);
 if(!TEST_MODE)sendFile('csv',`START_${state.id}.csv`,csv([{trial_type:'start-record',session:state.id,version:VERSION,started:now,mobile:mobile(),browser:navigator.userAgent,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}],{bom:false}));
 render();
}

// ------------------------------------------------------------------ recording
function render(){
 resetAudio();pending=all.find(r=>r.id===state.pending_id)||null;notify('');
 if(state.phase==='complete')return finished();
 if(state.phase==='break')return blockBreak();
 const item=currentItem(state),phase=state.phase;
 const step=phase==='check'?'step-setup':phase==='practice'?'step-practice':`step-b${state.block+1}`;setStep(step);
 const blockCount=all.filter(r=>r.phase==='trial'&&r.status!=='discarded').map(r=>r.trial_id);const complete=new Set(blockCount).size;
 const heading=phase==='check'?'Microphone check':phase==='practice'?'Practice':phase==='makeup'?'Repeat the marked sentence.':`Block ${state.block+1}`;
 const copy=phase==='check'?'Allow microphone access, then record and listen to this sentence.':phase==='practice'?`Practice ${state.practice+1} of ${PRACTICE.length}. These recordings are kept separate from the study trials.`:phase==='makeup'?`Repetition ${state.makeup+1} of ${state.queue.length} for this block.`:'Read the sentence aloud at your usual speaking pace.';
 view.innerHTML=baseHeader(phase==='check'?'MICROPHONE CHECK':phase==='practice'?'PRACTICE':'SENTENCE RECORDING',heading,copy)+
 `<div class="trial-meta"><span>${phase==='trial'?`Sentence ${state.position+1} of 20`:phase==='makeup'?'End-of-block repetitions':'Prepare, record, listen'}</span><span>${complete} / 60 sentences recorded</span></div><progress max="60" value="${complete}" aria-label="Sentences recorded"></progress>
 <div class="phrase-panel" id="panel"><span class="eyebrow">READ ALOUD</span><div class="phrase" lang="ee">${esc(item.sentence)}</div><p class="no-pause">Do not pause between words.</p>
 <div class="record-controls"><button id="record"><span class="record-dot" aria-hidden="true"></span>${recorder?'Start recording':'Enable microphone'}</button></div>
 <div class="meter"><span>Microphone</span><div class="meter-track"><div id="meter-fill" class="meter-fill"></div></div><span class="timer" id="timer">0:00</span></div>
 ${phase==='check'&&recorder?'<div id="mic-choice" class="mic-choice"></div>':''}<div class="record-status" id="record-status" role="status" aria-live="polite">${recorder?'Ready when you are.':'Your browser will ask for microphone access.'}</div><div id="playback" class="playback"></div></div>
 <div id="review-actions"></div><div class="actions"><button class="quiet" id="pause-session">Save and pause</button>${TEST_MODE?'<button class="quiet" id="download-progress">Download progress</button>':''}</div>`;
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
 notify('');interrupted=false;await recorder.start();active=true;startTime=performance.now();$('panel').classList.add('recording');$('record').innerHTML='<span class="record-dot" aria-hidden="true"></span>Stop recording';$('record-status').textContent='Recording. Read the sentence once, then stop.';$('pause-session').disabled=true;if($('download-progress'))$('download-progress').disabled=true;
 autoStop=setTimeout(()=>run(stopCapture),15000);meterLoop();
}
async function stopCapture(){
 if(!active)return;clearTimeout(autoStop);active=false;$('record').disabled=true;$('record-status').textContent='Saving recording…';
 try{
  const audio=await recorder.stop(),item=currentItem(state),attempt=all.filter(r=>r.trial_id===item.trial_id).length+1;
  const record={id:crypto.randomUUID(),session_id:state.id,experiment_version:VERSION,phase:state.phase,trial_id:item.trial_id,block:item.block,position:item.position,raw_item:item.raw,display_item:item.display,sentence:item.sentence,consonant:item.consonant,vowel:item.vowel,role:item.role,attempt,status:'pending',repeat_reason:'',is_makeup:state.phase==='makeup',interrupted,issues:issues(audio).join(';'),browser:navigator.userAgent,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,...audio};
  const next={...state,pending_id:record.id};await save(db,next,record);state=next;all.push(record);render();
  skip.clear();pumpUploads();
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
 else if(main)html=`<label class="small">If a repetition is needed<select id="reason"><option value="pause">Pause between words</option><option value="mistake">Reading mistake</option><option value="noise">Noise or recording problem</option><option value="other">Other reason</option></select></label><div class="actions"><button id="accept">Keep and continue</button><button class="secondary" id="mark-repeat">Repeat at block end</button></div><p class="small">A new attempt is requested at the end of this block. The first one is kept too.</p>`;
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
 // A copy of the trial log after each block, in case the participant stops early.
 if(state.phase==='break'&&!TEST_MODE)sendFile('csv',`${state.id}_data_block${state.block+1}.csv`,dataCsv());
 if(['break','complete'].includes(state.phase))closeMic();render();
}
function blockBreak(){
 setStep(`step-b${state.block+1}`);view.innerHTML='<div class="success-mark" aria-hidden="true">✓</div>'+baseHeader('TAKE A BREAK',`Block ${state.block+1} of 3 is complete.`,'Rest your voice before the next block. Keep your microphone position the same when you return.')+`<div class="actions"><button id="next-block">Begin block ${state.block+2}</button>${TEST_MODE?'<button class="secondary" id="break-download">Download progress</button>':''}</div><button class="quiet" id="pause-break">Save and pause</button>`;
 click('next-block',async()=>{const next=beginNextBlock(state);await save(db,next);state=next;render();});click('break-download',exportAll);click('pause-break',async()=>home());
}

// -------------------------------------------------------------------- uploads
// Every attempt is sent as soon as it is recorded, in the background, one at a
// time. Which recordings have arrived is stored separately from the
// recordings, so sending never overwrites a participant's keep/repeat choice.
const uploadName=r=>`${r.session_id}_${r.trial_id}_${asciiItem(r.raw_item)}_a${r.attempt}.wav`;
// (The loop runs in its own function and "pumping" is cleared in .finally, so
// a pass that finds nothing to send can never leave the queue jammed.)
function pumpUploads(){
 if(TEST_MODE)return Promise.resolve();
 if(!pumping)pumping=pumpLoop().finally(()=>{pumping=null;});
 return pumping;
}
async function pumpLoop(){
 for(;;){
  const next=all.find(r=>!uploaded.has(r.id)&&!skip.has(r.id));if(!next)return;
  const res=await sendFile('audio',uploadName(next),toBase64(next.wav));
  if(res.ok||(res.final&&/exist/i.test(res.error))){uploaded.add(next.id);await saveUploaded(db,[...uploaded]);continue;}
  console.warn('Upload failed',uploadName(next),res.error);skip.add(next.id);
  // A failure that is not about this one file (no connection, server error):
  // stop here and try again after the next recording or on "Try again".
  if(!res.final)return;
 }
}
function dataCsv(){
 return csv(all.map(({wav,...r})=>({trial_type:'recording',participant:state.participant||'',...r,audio_file:uploadName(r),uploaded:uploaded.has(r.id)})),{bom:false});
}

// ------------------------------------------------------------------- the end
// The participant number is asked for only once every recording has arrived,
// so a session that never finishes uploading does not use up a number.
async function finished(){
 closeMic();setStep('step-export');
 if(TEST_MODE)return summary(true);
 if(state.final_sent)return thanks();
 const total=all.length;
 view.innerHTML=baseHeader('','Sending your recordings…','Please keep this page open. This can take a minute.')+`<p id="send-status" class="small"></p>`;
 const tick=setInterval(()=>{if($('send-status'))$('send-status').textContent=`${uploaded.size} of ${total} recordings sent`;},300);
 skip.clear();await pumpUploads();clearInterval(tick);
 const missing=all.filter(r=>!uploaded.has(r.id)).length;
 if(missing&&!state.finish_anyway)return sendFailed(`${missing} recording${missing>1?'s have':' has'} not been sent yet. They are safe on this device.`);
 if(!state.participant){
  const n=await nextNumber();
  state={...state,participant:n||'UNNUMBERED',participant_source:n?'sequence':'fallback'};await save(db,state);
 }
 const last=all.at(-1)||{};
 const complete=csv([{trial_type:'completion-record',participant:state.participant,participant_source:state.participant_source,session:state.id,status:'complete',started:state.created_at,completed:state.completed_at,version:VERSION,recordings_sent:uploaded.size,recordings_missing:all.filter(r=>!uploaded.has(r.id)).length,accepted_sentences:new Set(all.filter(r=>['trial','makeup'].includes(r.phase)&&r.status==='accepted').map(r=>r.trial_id)).size,mobile:mobile(),mic_type:last.mic_type,sample_rate:last.sample_rate,browser:navigator.userAgent}],{bom:false});
 const a=await sendFile('csv',`${state.id}_data.csv`,dataCsv());
 const b=await sendFile('csv',`COMPLETE_${state.participant}_${state.id}.csv`,complete);
 if(!(a.ok||a.final)||!(b.ok||b.final))return sendFailed('The last part of your session has not been sent yet.');
 state={...state,final_sent:true};await save(db,state);
 thanks();
}
// After a few failed tries the participant may finish anyway: the missing
// recordings stay on their device and the COMPLETE file records how many.
let failedTries=0;
function sendFailed(message){
 failedTries++;
 view.innerHTML=baseHeader('','Almost done',message+' Check your internet connection, then press Try again.')+'<div class="actions"><button id="try-again">Try again</button></div>'+(failedTries>=3&&!state.participant?'<button class="quiet" id="finish-anyway">Finish without the missing recordings</button>':'');
 click('try-again',finished);click('finish-anyway',async()=>{state={...state,finish_anyway:true};await save(db,state);await finished();});
}
function thanks(){
 view.innerHTML='<div class="success-mark" aria-hidden="true">✓</div>'+baseHeader('','Thank you!','All your recordings have arrived.')+
 `<p class="lead">Your participant number is <strong>${esc(state.participant)}</strong>.</p><p class="small">You can now close this page.</p>`;
}

// ------------------------------------------------------- test mode: download
function summary(complete){
 closeMic();setStep('step-export');const main=all.filter(r=>['trial','makeup'].includes(r.phase)),accepted=new Set(main.filter(r=>r.status==='accepted').map(r=>r.trial_id)).size;
 view.innerHTML='<div class="success-mark" aria-hidden="true">✓</div>'+baseHeader('TEST SESSION',complete?'Your recordings are ready.':'Saved recordings','Test mode: nothing has been uploaded. Download the session for listening and Praat review.')+`<div class="summary"><div><strong>${accepted} / 60</strong><span>accepted sentences</span></div><div><strong>${main.length}</strong><span>sentence attempts</span></div><div><strong>${all.length}</strong><span>audio files including checks</span></div></div>
 <div class="actions"><button id="download-all">Download WAV files and trial log</button></div><p id="export-status" role="status" class="small">The ZIP includes original attempts, repetitions, a CSV trial log, and the stimulus list.</p>
 <details><summary>Review individual recordings</summary><div class="results-wrap"><table class="results"><thead><tr><th>Trial</th><th>Item</th><th>Attempt</th><th>Status</th><th>Sound</th><th>Audio</th></tr></thead><tbody>${all.map((r,i)=>`<tr><td>${esc(r.trial_id)}</td><td lang="ee">${esc(r.display_item)}</td><td>${r.attempt}</td><td>${esc(r.status)}</td><td>${esc(r.issues||'ok')}</td><td><button class="quiet" data-audio="${i}">Download WAV</button></td></tr>`).join('')}</tbody></table></div></details><button class="quiet danger" id="delete-local">Delete this practice run</button>`;
 click('download-all',exportAll);document.querySelectorAll('[data-audio]').forEach(b=>b.onclick=()=>{const r=all[Number(b.dataset.audio)];download(new Blob([r.wav],{type:'audio/wav'}),filename(r));});
 click('delete-local',async()=>{if(!confirm('Delete all locally saved recordings? Download your ZIP first. This cannot be undone.'))return;await clear(db);state=null;all=[];home();});
}
function filename(r){const phase=['trial','makeup'].includes(r.phase)?'trials':r.phase;return `${phase}/${r.session_id}_${r.trial_id}_${asciiItem(r.raw_item)}_a${r.attempt}.wav`;}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name.split('/').pop();document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
async function exportAll(){
 if(!all.length){notify('There are no saved recordings yet.');return;}
 const enc=new TextEncoder(),table=all.map(({wav,...r})=>({...r,audio_file:filename(r)}));
 const files=all.map(r=>({name:filename(r),data:r.wav}));
 files.push({name:'trial_data.csv',data:enc.encode(csv(table))},{name:'session.json',data:enc.encode(JSON.stringify(state,null,2))},{name:'stimuli.csv',data:enc.encode(csv(BLOCKS.flat()))},{name:'README.txt',data:enc.encode(ZIP_README)});
 const zip=makeZip(files);download(zip,`${state.id}_ewe_speech_study_TEST.zip`);if($('export-status'))$('export-status').textContent='Download requested. Check your Downloads folder before deleting local recordings.';
}
const ZIP_README=`Ewe speech study - TEST MODE RUN (${VERSION})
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
window.addEventListener('beforeunload',e=>{if(active||pumping){e.preventDefault();e.returnValue='';}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&active){interrupted=true;run(async()=>{await stopCapture();notify('The page was hidden during recording. Listen to the saved attempt and mark it for repetition if needed.');});}});
document.querySelector('.test-label').textContent=TEST_MODE?'Test mode':'';
document.querySelector('footer').textContent=TEST_MODE?'Test mode · Recordings stay on this device · Nothing is uploaded':'Your recordings are sent to the research team as you go.';
try{db=await openStore(TEST_MODE);state=await readState(db);all=await records(db);uploaded=new Set(await readUploaded(db));all.sort((a,b)=>a.started_at.localeCompare(b.started_at));home();if(state&&!TEST_MODE)pumpUploads();}catch(e){view.innerHTML=baseHeader('LOCAL STORAGE UNAVAILABLE','This browser cannot save the session.','Please use a browser with local storage enabled. Recordings cannot begin until local saving works.');notify(e.message);}
