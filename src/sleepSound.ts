import {getEffectsOutput} from './sound';
import {getSoundContext,isSoundMuted,soundEpoch,trackSoundSource} from './sound';

const recordings=new Map<string,Promise<AudioBuffer>>();
const phraseInterval=10*60_000;
const phrasePause=2;
const snoreGain=.5;

function load(path:string,audio:AudioContext){
 let recording=recordings.get(path);
 if(!recording){
  recording=fetch(path).then(async response=>{
   if(!response.ok)throw new Error('Sleep recording unavailable');
   return audio.decodeAudioData(await response.arrayBuffer());
  }).catch(error=>{recordings.delete(path);throw error;});
  recordings.set(path,recording);
 }
 return recording;
}

export function playSleepLoop(){
 let disposed=false;
 let source:AudioBufferSourceNode|undefined;
 let volume:GainNode|undefined;
 let phrase:AudioBufferSourceNode|undefined;
 let phraseVolume:GainNode|undefined;
 let lastPhrase=-1;
 let phrasePending=false;
 let phraseTimer:number;
 function stopPhrase(){
  if(!phrase)return;
  phrase.onended=null;
  try{phrase.stop();}catch{/* Already stopped by the app lifecycle. */}
  phrase.disconnect();
  phrase=undefined;
  phraseVolume?.disconnect();
  phraseVolume=undefined;
 }
 function stop(){
  if(!source)return;
  try{source.stop();}catch{/* The app may already have stopped background audio. */}
  source.disconnect();
  source=undefined;
  volume?.disconnect();
  volume=undefined;
 }
 function sync(){
  if(disposed||isSoundMuted()){stop();stopPhrase();return;}
  // Call on click as well as on mount. A touch gesture can unlock audio at click,
  // even when the earlier pointerdown could not.
  const audio=getSoundContext();
  if(!audio||source)return;
  const epoch=soundEpoch();
  void load('/assets/audio/sleep-loop.m4a',audio).then(buffer=>{
   if(disposed||source||isSoundMuted()||epoch!==soundEpoch()||audio.state==='closed')return;
   source=trackSoundSource(audio.createBufferSource());
   source.buffer=buffer;
   source.loop=true;
   volume=audio.createGain();
   volume.gain.value=snoreGain;
   source.connect(volume).connect(getEffectsOutput(audio));
   source.start();
  }).catch(()=>{});
 }
 function sayPhrase(){
  if(disposed||phrasePending||phrase||isSoundMuted())return;
  const audio=getSoundContext(false);
  if(!audio||audio.state!=='running'||!volume)return;
  let index=Math.floor(Math.random()*(lastPhrase<0?6:5));
  if(lastPhrase>=0&&index>=lastPhrase)index++;
  const epoch=soundEpoch();
  phrasePending=true;
  void load(`/assets/audio/sleep-phrase-${index+1}.wav`,audio).then(buffer=>{
   if(disposed||phrase||!volume||isSoundMuted()||epoch!==soundEpoch()||audio.state!=='running')return;
   const now=audio.currentTime;
   const silenceAt=now+.035;
   const speechAt=silenceAt+phrasePause;
   const snoreAt=speechAt+buffer.duration+phrasePause;
   phrase=trackSoundSource(audio.createBufferSource());
   phrase.buffer=buffer;
   phraseVolume=audio.createGain();
   phraseVolume.gain.value=.2;
   phrase.connect(phraseVolume).connect(getEffectsOutput(audio));
   phrase.onended=stopPhrase;
   phrase.start(speechAt);
   volume.gain.setValueAtTime(snoreGain,now);
   volume.gain.linearRampToValueAtTime(0,silenceAt);
   volume.gain.setValueAtTime(0,snoreAt);
   volume.gain.linearRampToValueAtTime(snoreGain,snoreAt+.035);
   lastPhrase=index;
  }).catch(()=>{}).finally(()=>{phrasePending=false;});
 }
 function schedulePhrase(){
  sayPhrase();
  phraseTimer=window.setTimeout(schedulePhrase,phraseInterval);
 }
 sync();
 phraseTimer=window.setTimeout(schedulePhrase,phraseInterval-phrasePause*1000);
 window.addEventListener('petrashka-sound-change',sync);
 // A saved sleeping game can load before the browser permits audio playback.
 // Retry directly in the next gesture so the context can be unlocked.
 window.addEventListener('click',sync,true);
 window.addEventListener('keydown',sync,true);
 return()=>{
  disposed=true;
  window.clearTimeout(phraseTimer);
  window.removeEventListener('petrashka-sound-change',sync);
  window.removeEventListener('click',sync,true);
  window.removeEventListener('keydown',sync,true);
  stop();
  stopPhrase();
 };
}
