import {getEffectsOutput} from './sound';
import {getSoundContext,isSoundMuted,soundEpoch,trackSoundSource} from './sound';

// Valid frames reported by the source MP3, excluding encoder padding.
export const waterShotDuration = 763260 / 48000;
let recording:Promise<AudioBuffer>|undefined;

export function prepareWaterShot(){
 const audio=getSoundContext(false);
 if(!audio)return;
 recording??=fetch('/assets/audio/range-water-shot.mp3').then(async response=>{
  if(!response.ok)throw new Error('Water shot unavailable');
  return audio.decodeAudioData(await response.arrayBuffer());
 }).catch(error=>{recording=undefined;throw error;});
 return recording;
}

export function playWaterShot(onStart:(duration:number,elapsed:()=>number)=>void){
 const audio=getSoundContext();
 const epoch=soundEpoch();
 let cancelled=false;
 let source:AudioBufferSourceNode|undefined;
 let gain:GainNode|undefined;
 function silent(){
  const started=performance.now();
  onStart(waterShotDuration,()=>Math.max(0,(performance.now()-started)/1000));
 }
 if(!audio)silent();
 else{
  void prepareWaterShot()?.then(buffer=>{
   if(cancelled||epoch!==soundEpoch())return;
   if(isSoundMuted()){silent();return;}
   source=trackSoundSource(audio.createBufferSource());
   gain=audio.createGain();
   source.buffer=buffer;
   gain.gain.value=.7;
   source.connect(gain).connect(getEffectsOutput(audio));
   const started=audio.currentTime;
   source.onended=()=>{source?.disconnect();gain?.disconnect();};
   source.start(started);
   onStart(buffer.duration,()=>Math.max(0,audio.currentTime-started));
  }).catch(()=>{if(!cancelled)silent();});
 }
 return ()=>{
  cancelled=true;
  try{source?.stop();}catch{/* The one-shot may already have finished. */}
  source?.disconnect();
  gain?.disconnect();
 };
}
