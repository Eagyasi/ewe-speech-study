class PCMRecorder extends AudioWorkletProcessor {
 constructor(){super();this.active=false;this.port.onmessage=e=>{if(e.data==='start')this.active=true;if(e.data==='stop'){this.active=false;this.port.postMessage({type:'stopped'});}};}
 process(inputs,outputs){const input=inputs[0]?.[0];if(this.active&&input)this.port.postMessage({type:'samples',data:new Float32Array(input)});for(const output of outputs)for(const channel of output)channel.fill(0);return true;}
}
registerProcessor('pcm-recorder',PCMRecorder);
