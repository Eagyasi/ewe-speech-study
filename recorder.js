import {encodeWav} from './formats.js';
export class Recorder {
 async connect(){
  if(!navigator.mediaDevices?.getUserMedia)throw new Error('Microphone access requires HTTPS or localhost and a supported browser.');
  this.stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  try{
   this.track=this.stream.getAudioTracks()[0];this.settings=this.track.getSettings();
   this.ctx=new AudioContext();await this.ctx.resume();
   await this.ctx.audioWorklet.addModule('./recorder-worklet.js');
   this.node=new AudioWorkletNode(this.ctx,'pcm-recorder');this.source=this.ctx.createMediaStreamSource(this.stream);this.analyser=this.ctx.createAnalyser();this.analyser.fftSize=1024;
   this.source.connect(this.analyser);this.source.connect(this.node);this.node.connect(this.ctx.destination);
   this.node.port.onmessage=e=>{
    if(e.data.type==='samples')this.chunks.push(e.data.data);
    if(e.data.type==='stopped'&&this.finish){this.finish();this.finish=null;}
   };
   this.track.onended=()=>this.onEnded?.();
  }catch(e){this.close();throw e;}
 }
 async start(){await this.ctx.resume();this.chunks=[];this.started=new Date().toISOString();this.node.port.postMessage('start');this.active=true;}
 async stop(){
  if(!this.active)throw new Error('There is no active recording.');
  this.active=false;
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{this.finish=null;reject(new Error('The recorder stopped responding. Please check the microphone and retry.'));},4000);this.finish=()=>{clearTimeout(timer);resolve();};this.node.port.postMessage('stop');});
  const size=this.chunks.reduce((n,c)=>n+c.length,0);if(!size)throw new Error('No audio samples were captured. Please check the microphone.');
  const samples=new Float32Array(size);let i=0;for(const c of this.chunks){samples.set(c,i);i+=c.length;}
  let sum=0,peak=0,clipped=0;for(const n of samples){sum+=n*n;peak=Math.max(peak,Math.abs(n));if(Math.abs(n)>=.999)clipped++;}
  return {wav:encodeWav(samples,this.ctx.sampleRate),duration_s:size/this.ctx.sampleRate,sample_rate:this.ctx.sampleRate,peak,rms:Math.sqrt(sum/size),clipped_samples:clipped,started_at:this.started,ended_at:new Date().toISOString(),mic_settings:this.settings};
 }
 close(){this.active=false;this.stream?.getTracks().forEach(t=>{t.onended=null;t.stop();});this.ctx?.close();}
}
