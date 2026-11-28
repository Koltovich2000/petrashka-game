import {isSoundMuted,soundEpoch,trackSoundSource} from './sound';

const clipCount=8;
const recordings=new Map<number,Promise<AudioBuffer>>();

function load(index:number,audio:AudioContext){
 let task=recordings.get(index);
 if(!task){
  task=fetch(`/assets/audio/range-groan-${index+1}.wav?v=2`).then(async response=>{
   if(!response.ok)throw new Error('Groan recording unavailable');
   return audio.decodeAudioData(await response.arrayBuffer());
  }).catch(error=>{recordings.delete(index);throw error;});
  recordings.set(index,task);
 }
 return task;
}

export function prepareRangeGroans(audio:AudioContext){
 for(let index=0;index<clipCount;index++)void load(index,audio).catch(()=>{});
}

export function createRangeGroanPlayer(){
 let lastStarted=-Infinity;
 let previous=-1;
 let pending=false;
 let generation=0;
 const active=new Set<AudioBufferSourceNode>();
 return {
  play(audio:AudioContext,output:AudioNode){
   if(pending||isSoundMuted()||performance.now()-lastStarted<2000)return;
   let index=Math.floor(Math.random()*(previous<0?clipCount:clipCount-1));
   if(previous>=0&&index>=previous)index++;
   const epoch=soundEpoch(),requestedGeneration=generation,requestedAt=performance.now();
   pending=true;
   void load(index,audio).then(buffer=>{
    if(requestedGeneration!==generation||epoch!==soundEpoch()||isSoundMuted()||audio.state==='closed'||performance.now()-requestedAt>200)return;
    const source=trackSoundSource(audio.createBufferSource()),gain=audio.createGain();
    source.buffer=buffer;
    gain.gain.value=.8;
    source.connect(gain).connect(output);
    active.add(source);
    source.onended=()=>{active.delete(source);source.disconnect();gain.disconnect();};
    source.start();
    lastStarted=performance.now();
    previous=index;
   }).catch(()=>{}).finally(()=>{if(requestedGeneration===generation)pending=false;});
  },
  stop(){
   generation++;
   pending=false;
   for(const source of active){try{source.stop();}catch{/* Already stopped on backgrounding. */}}
   active.clear();
  },
 };
}
