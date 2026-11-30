import {getEffectsOutput,getSoundContext,isSoundMuted,soundEpoch,trackSoundSource} from './sound';
import type {VehicleKind} from './crazyRoad';

type Voice=[OscillatorType,number,number,number,number];
const voices:Record<VehicleKind['id'],Voice>={
 chicken:['triangle',680,430,.16,.082],sausage:['sine',195,260,.2,.075],
 bin:['square',140,94,.21,.038],poop:['triangle',180,87,.21,.055],
};
const crashClipDuration=.75;
const crashClips=[{first:0,count:4,gain:.9},{first:4,count:7,gain:.8}];
const previousCrashClips:number[]=[];
let crashRecording:Promise<AudioBuffer>|undefined;

function loadCrashRecording(context:AudioContext){
 crashRecording??=fetch('/assets/audio/road-crash-sounds.wav').then(async response=>{
  if(!response.ok)throw new Error('Road crash sounds unavailable');
  return context.decodeAudioData(await response.arrayBuffer());
 }).catch(error=>{crashRecording=undefined;throw error;});
 return crashRecording;
}

export function prepareRoadCrashSound(){
 const context=getSoundContext();
 if(context)void loadCrashRecording(context).catch(()=>{});
}

function playRoadCrash(context:AudioContext){
 const epoch=soundEpoch(),requestedAt=performance.now();
 let cancelled=false;
 const playing=new Set<AudioBufferSourceNode>();
 void loadCrashRecording(context).then(buffer=>{
  if(cancelled||epoch!==soundEpoch()||isSoundMuted()||context.state!=='running'||performance.now()-requestedAt>500)return;
  const start=context.currentTime+.012;
  for(const [part,clips] of crashClips.entries()){
   const previous=previousCrashClips[part];
   let index=Math.floor(Math.random()*(previous===undefined?clips.count:clips.count-1));
   if(previous!==undefined&&index>=previous)index++;
   const source=trackSoundSource(context.createBufferSource()),gain=context.createGain();
   source.buffer=buffer;
   gain.gain.value=clips.gain;
   source.connect(gain).connect(getEffectsOutput(context));
   playing.add(source);
   source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect();};
   source.start(start,(clips.first+index)*crashClipDuration,crashClipDuration);
   previousCrashClips[part]=index;
  }
 }).catch(()=>{});
 return ()=>{
  cancelled=true;
  for(const source of playing){
   try{source.stop();}catch{/* The sound lifecycle may have already stopped playback. */}
  }
 };
}

function tone(context:AudioContext,[wave,from,to,duration,volume]:Voice,delay=0){
 const at=context.currentTime+delay;
 const oscillator=trackSoundSource(context.createOscillator()),amp=context.createGain();
 oscillator.type=wave;
 oscillator.frequency.setValueAtTime(from,at);
 oscillator.frequency.exponentialRampToValueAtTime(to,at+duration);
 amp.gain.setValueAtTime(0,at);
 amp.gain.linearRampToValueAtTime(volume,at+.018);
 amp.gain.exponentialRampToValueAtTime(.0001,at+duration);
 oscillator.connect(amp).connect(getEffectsOutput(context));
 oscillator.addEventListener('ended',()=>amp.disconnect(),{once:true});
 oscillator.start(at);oscillator.stop(at+duration);
}
export function roadTrafficSound(kind:VehicleKind,crash=false){
 const context=getSoundContext(false);
 if(!context||context.state!=='running')return;
 if(crash)return playRoadCrash(context);
 tone(context,voices[kind.id]);
 if(kind.id==='chicken')tone(context,voices[kind.id],.10);
}
