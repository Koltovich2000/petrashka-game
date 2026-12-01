import {channelVolume} from './audioSettings';
let context:AudioContext|undefined;
let muted=false;
let appActive=true;
let windowActive=true;
let pageActive=true;
let soundGeneration=0;
const sources=new Set<AudioScheduledSourceNode>();

export function isSoundMuted(){
 return muted||!appActive||!windowActive||!pageActive||(typeof document!=='undefined'&&document.hidden);
}
export function soundEpoch(){return soundGeneration;}
export function trackSoundSource<T extends AudioScheduledSourceNode>(source:T):T{
 sources.add(source);
 source.addEventListener('ended',()=>sources.delete(source),{once:true});
 return source;
}
function updateSoundState(){
 if(isSoundMuted()){
  soundGeneration++;
  for(const source of sources){
   try{source.stop();}catch{/* A completed source may already have stopped. */}
   source.disconnect();
  }
  sources.clear();
  void context?.suspend().catch(()=>{});
 }else if(context?.state==='suspended')void context.resume().catch(()=>{});
 if(typeof window!=='undefined')window.dispatchEvent(new Event('petrashka-sound-change'));
}
export function setSoundAppActive(active:boolean){appActive=active;updateSoundState();}
export function initializeSoundLifecycle(){
 const visibility=()=>updateSoundState();
 const blur=()=>{windowActive=false;updateSoundState();};
 const focus=()=>{windowActive=true;updateSoundState();};
 const hide=()=>{pageActive=false;updateSoundState();};
 const show=()=>{pageActive=true;windowActive=true;updateSoundState();};
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('blur',blur);
 window.addEventListener('focus',focus);
 window.addEventListener('pagehide',hide);
 window.addEventListener('pageshow',show);
 updateSoundState();
 return ()=>{
  document.removeEventListener('visibilitychange',visibility);
  window.removeEventListener('blur',blur);
  window.removeEventListener('focus',focus);
  window.removeEventListener('pagehide',hide);
  window.removeEventListener('pageshow',show);
 };
}
export function muteSound(value:boolean){muted=value;updateSoundState();}
export function getSoundContext(unlock=true){if(isSoundMuted())return;if(unlock)unlockSound();return context;}
export function unlockSound(){
 if(isSoundMuted())return;
 try{context??=new AudioContext();void context.resume().catch(()=>{});}catch{}
}
export function sound(kind:string){
 if(isSoundMuted())return;
 unlockSound();
 if(!context)return;
 const c=context,start=c.currentTime;
 const osc=trackSoundSource(c.createOscillator()),gain=c.createGain();
 const tones:Record<string,number>={lift:620,fall:90,pet:660,sleep:220,wash:820,play:550,heal:740};
 const frequency=tones[kind]??360;
 osc.type=kind==='fall'?'triangle':'sine';
 osc.frequency.setValueAtTime(frequency,start);
 osc.frequency.exponentialRampToValueAtTime(kind==='lift'?1000:Math.max(45,frequency*.45),start+.18);
 gain.gain.setValueAtTime(0,start);
 gain.gain.linearRampToValueAtTime(.09,start+.008);
 gain.gain.exponentialRampToValueAtTime(.001,start+.23);
 osc.connect(gain).connect(getEffectsOutput(c));
 osc.start(start);osc.stop(start+.25);
 osc.onended=()=>{osc.disconnect();gain.disconnect();};
}

let toiletPeeRecording:Promise<AudioBuffer>|undefined;
function loadToiletPee(audio:AudioContext){
 toiletPeeRecording??=fetch('/assets/audio/toilet-pee-whistle-loop.m4a').then(response=>{
  if(!response.ok)throw new Error('Toilet sound unavailable');
  return response.arrayBuffer();
 }).then(data=>audio.decodeAudioData(data)).catch(error=>{toiletPeeRecording=undefined;throw error;});
 return toiletPeeRecording;
}

export function prepareToiletPeeSound(){
 if(!isSoundMuted()&&context)void loadToiletPee(context).catch(()=>{});
}

export function playToiletSound(){
 const audio=getSoundContext();
 if(!audio)return;
 const bufferReady=loadToiletPee(audio);
 const generation=soundEpoch();
 let source:AudioBufferSourceNode|undefined;
 let disposed=false;
 function stopSource(){
  const playing=source;
  source=undefined;
  if(playing){playing.stop();playing.disconnect();}
 }
 const sync=()=>{
  if(isSoundMuted()){stopSource();return;}
  void bufferReady.then(buffer=>{
   if(disposed||source||isSoundMuted()||generation!==soundEpoch())return;
   const player=trackSoundSource(audio.createBufferSource());
   player.buffer=buffer;
   player.loop=true;
   player.connect(getEffectsOutput(audio));
   source=player;
   player.start();
  }).catch(()=>{});
 };
 sync();
 document.addEventListener('visibilitychange',sync);
 window.addEventListener('petrashka-sound-change',sync);
 return ()=>{
  disposed=true;
  document.removeEventListener('visibilitychange',sync);
  window.removeEventListener('petrashka-sound-change',sync);
  stopSource();
 };
}

let rangeShot:Promise<AudioBuffer>|undefined;
export function prepareRangeShot(){
 const audio=getSoundContext();
 if(!audio)return;
 rangeShot??=fetch('/assets/audio/range-pistol-single.wav').then(response=>{
  if(!response.ok)throw new Error('Shot unavailable');
  return response.arrayBuffer();
 }).then(data=>audio.decodeAudioData(data)).catch(error=>{rangeShot=undefined;throw error;});
 void rangeShot.catch(()=>{});
}
export function playRangeShot(output:AudioNode){
 prepareRangeShot();
 const audio=getSoundContext();
 if(!audio)return;
 const generation=soundEpoch();
 void rangeShot?.then(buffer=>{
  if(isSoundMuted()||generation!==soundEpoch())return;
  const source=trackSoundSource(audio.createBufferSource());source.buffer=buffer;
  const volume=audio.createGain();volume.gain.value=.325;
  source.connect(volume).connect(output);source.onended=()=>{source.disconnect();volume.disconnect();};source.start();
 }).catch(()=>{});
}

const effectOutputs=new WeakMap<AudioContext,GainNode>();
export function getEffectsOutput(audio:AudioContext){
 let output=effectOutputs.get(audio);
 if(!output){
  output=audio.createGain();
  output.gain.value=channelVolume('effects');
  output.connect(audio.destination);
  effectOutputs.set(audio,output);
  const bus=output;
  if(typeof window!=='undefined')window.addEventListener('petrashka-volume-change',()=>{
   if(audio.state!=='closed')bus.gain.setTargetAtTime(channelVolume('effects'),audio.currentTime,.025);
  });
 }
 return output;
}
