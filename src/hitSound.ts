import {getEffectsOutput} from './sound';
import {trackSoundSource,soundEpoch,isSoundMuted,getSoundContext} from './sound';

const voiceUrls=Array.from({length:5},(_,i)=>`/assets/audio/voice-${i+1}.wav`);
const impactUrls=Array.from({length:3},(_,i)=>`/assets/audio/impact-${i+1}.wav`);

const recordings=new Map<string,Promise<AudioBuffer>>();
let prepared:[string,string]|undefined;
let active:AudioBufferSourceNode[]=[];
let generation=0;

function load(context:AudioContext,url:string){
 let recording=recordings.get(url);
 if(!recording){
  recording=fetch(url).then(async response=>{
   if(!response.ok)throw new Error(`Failed to load ${url}`);
   return context.decodeAudioData(await response.arrayBuffer());
  }).catch(error=>{recordings.delete(url);throw error;});
  recordings.set(url,recording);
 }
 return recording;
}

function pickSounds():[string,string]{
 return [voiceUrls[Math.floor(Math.random()*voiceUrls.length)],impactUrls[Math.floor(Math.random()*impactUrls.length)]];
}

export function prepareHitSound(){
 const context=getSoundContext();
 if(!context)return;
 prepared=pickSounds();
 for(const url of prepared)void load(context,url).catch(()=>{});
}

export function stopHitSound(){
 generation++;
 for(const source of active){
  source.stop();
  source.disconnect();
 }
 active=[];
}

export function playHitSound(){
 stopHitSound();
 const context=getSoundContext();
 if(!context)return;

 const request=generation,epoch=soundEpoch();
 const pair=prepared??pickSounds();
 prepared=undefined;
 void Promise.all(pair.map(url=>load(context,url))).then(buffers=>{
  if(request!==generation||epoch!==soundEpoch()||isSoundMuted())return;
  const start=context.currentTime+.005;
  for(const [index,buffer] of buffers.entries()){
   const source=trackSoundSource(context.createBufferSource());
   source.buffer=buffer;
   const gain=context.createGain();
   gain.gain.value=index===0?.9:1;
   source.connect(gain).connect(getEffectsOutput(context));
   source.onended=()=>{
    source.disconnect();
    gain.disconnect();
    active=active.filter(node=>node!==source);
   };
   active.push(source);
   source.start(start);
  }
 }).catch(()=>{});
}
