import {getEffectsOutput} from './sound';
import {useEffect} from 'react';
import {getSoundContext,isSoundMuted,soundEpoch,trackSoundSource} from './sound';

const count=6;
const downloads=new Map<number,Promise<ArrayBuffer>>();
const recordings=new Map<number,Promise<AudioBuffer>>();

function download(index:number){
 let task=downloads.get(index);
 if(!task){
  task=fetch(`/assets/audio/character-held-${index+1}.wav`).then(response=>{
   if(!response.ok)throw new Error('Held voice unavailable');
   return response.arrayBuffer();
  }).catch(error=>{downloads.delete(index);throw error;});
  downloads.set(index,task);
 }
 return task;
}

export function prepareHeldVoices(){
 for(let index=0;index<count;index++)void download(index).catch(()=>{});
 const audio=getSoundContext(false);
 if(!audio)return;
 for(let index=0;index<count;index++)void decode(index,audio).catch(()=>{});
}

function decode(index:number,audio:AudioContext){
 let task=recordings.get(index);
 if(!task){
  task=download(index).then(data=>audio.decodeAudioData(data.slice(0)))
   .catch(error=>{recordings.delete(index);throw error;});
  recordings.set(index,task);
 }
 return task;
}

export function useHeldVoice(held:boolean,active=true){
 useEffect(()=>{
  if(active)prepareHeldVoices();
 },[active]);
 useEffect(()=>{
  if(!held||!active)return;
  let disposed=false;
  let generation=0;
  let previous=-1;
  let timer:number|undefined;
  let playing:AudioBufferSourceNode|undefined;
  let gain:GainNode|undefined;

  function stopVoice(){
   generation++;
   try{playing?.stop();}catch{/* Already stopped by the sound lifecycle. */}
   playing?.disconnect();
   gain?.disconnect();
   playing=undefined;
   gain=undefined;
  }
  function play(){
   stopVoice();
   const audio=getSoundContext(false);
   if(disposed||!audio||isSoundMuted())return;
   const epoch=soundEpoch(),request=generation;
   let index=Math.floor(Math.random()*(previous<0?count:count-1));
   if(previous>=0&&index>=previous)index++;
   previous=index;
   void decode(index,audio).then(buffer=>{
    if(disposed||request!==generation||epoch!==soundEpoch()||isSoundMuted())return;
    const source=trackSoundSource(audio.createBufferSource()),volume=audio.createGain();
    playing=source;gain=volume;
    source.buffer=buffer;
    volume.gain.value=.7;
    source.connect(volume).connect(getEffectsOutput(audio));
    source.onended=()=>{
     source.disconnect();volume.disconnect();
     if(playing===source){playing=undefined;gain=undefined;}
    };
    source.start();
   }).catch(()=>{});
  }
  function sync(){
   window.clearInterval(timer);timer=undefined;
   stopVoice();
   if(disposed||isSoundMuted())return;
   play();
   timer=window.setInterval(play,2000);
  }
  sync();
  window.addEventListener('petrashka-sound-change',sync);
  document.addEventListener('visibilitychange',sync);
  return ()=>{
   disposed=true;
   window.clearInterval(timer);
   stopVoice();
   window.removeEventListener('petrashka-sound-change',sync);
   document.removeEventListener('visibilitychange',sync);
  };
 },[held,active]);
}
