import {getEffectsOutput} from './sound';
import {trackSoundSource,soundEpoch,getSoundContext,isSoundMuted} from './sound';
import floorCoinSound from './assets/audio/floor-coin-pickup.mp3';

const effects={
 footstep:{file:'room-footsteps.wav',duration:.225,gain:.5},
 sponge:{file:'bath-sponge.wav',duration:.285,gain:.62},
 eating:{file:'eating-first-crunch.wav',duration:1.32,gain:.68},
 ball:{file:'room-ball-contacts.wav',duration:.52,gain:.74},
 'dog-bark':{file:'dog-touch-bark.wav',duration:1,gain:.68},
 'dog-happy':{file:'dog-touch-puppy.wav',duration:1,gain:.64},
 'pig-grunt':{file:'pig-grunts.wav',duration:.4,gain:.62},
 'floor-coin':{url:floorCoinSound,gain:.62,maxDelay:2000},
} as const;
type Effect=keyof typeof effects;
const downloads=new Map<Effect,Promise<ArrayBuffer>>();
const recordings=new Map<Effect,Promise<AudioBuffer>>();
const nextClip:Partial<Record<Effect,number>>={};

export function prepareRoomSound(kind:Effect){
 let cached=downloads.get(kind);
 if(!cached){
  const effect=effects[kind];
  const url='url' in effect?effect.url:`/assets/audio/${effect.file}`;
  cached=fetch(url).then(response=>{
   if(!response.ok)throw new Error('Room sound unavailable');
   return response.arrayBuffer();
  }).catch(error=>{downloads.delete(kind);throw error;});
  downloads.set(kind,cached);
 }
 return cached;
}

export function playRoomSound(kind:Effect,ambient=false){
 if(document.hidden)return;
 const audio=getSoundContext(!ambient);
 if(!audio||ambient&&audio.state!=='running')return;
 const at=performance.now(),epoch=soundEpoch();
 let recording=recordings.get(kind);
 if(!recording){
  recording=prepareRoomSound(kind).then(data=>audio.decodeAudioData(data.slice(0)))
   .catch(error=>{recordings.delete(kind);downloads.delete(kind);throw error;});
  recordings.set(kind,recording);
 }
 let stopped=false;
 let playing:AudioBufferSourceNode|undefined;
 void recording.then(buffer=>{
  const effect=effects[kind];
  const maxDelay='maxDelay' in effect?effect.maxDelay:100;
  if(epoch!==soundEpoch()||stopped||isSoundMuted()||document.hidden||performance.now()-at>maxDelay)return;
  const duration='duration' in effect?effect.duration:buffer.duration;
  const count=Math.round(buffer.duration/duration);
  if(!count)return;
  const random=kind==='ball'||kind==='dog-happy'||kind==='pig-grunt';
  const index=random?Math.floor(Math.random()*count):(nextClip[kind]??0)%count;
  nextClip[kind]=index+1;
  const source=trackSoundSource(audio.createBufferSource()),gain=audio.createGain();
  source.buffer=buffer;gain.gain.value=effect.gain;
  source.connect(gain).connect(getEffectsOutput(audio));
  playing=source;
  source.onended=()=>{playing=undefined;source.disconnect();gain.disconnect();};
  source.start(0,index*duration,duration);
 }).catch(()=>{});
 return ()=>{
  if(stopped)return;
  stopped=true;
  playing?.stop();
 };
}
