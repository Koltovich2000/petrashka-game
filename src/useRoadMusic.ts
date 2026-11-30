import {useCallback,useEffect,useRef} from 'react';
import {channelVolume} from './audioSettings';
import {rampMusicGain} from './musicSwitch';
import {getSoundContext,isSoundMuted} from './sound';

const crashPauseMs=2000;
const loopBlendSeconds=.85;
const trackGain=.35;

function blendLoop(buffer:AudioBuffer){
 const frames=Math.min(Math.round(buffer.sampleRate*loopBlendSeconds),Math.floor(buffer.length/2));
 if(frames<2)return 0;
 const tail=buffer.length-frames;
 for(let channel=0;channel<buffer.numberOfChannels;channel++){
  const samples=buffer.getChannelData(channel);
  for(let frame=0;frame<frames;frame++){
   const blend=(1-Math.cos(Math.PI*frame/(frames-1)))/2;
   samples[tail+frame]=samples[tail+frame]*(1-blend)+samples[frame]*blend;
  }
 }
 // Play the full intro on a fresh start. At the loop seam its first frames
 // are already mixed into the tail, so continue immediately after them.
 return frames/buffer.sampleRate;
}

export function useRoadMusic(){
 const onCrash=useRef<()=>void>(()=>{});
 useEffect(()=>{
  const loadRequest=new AbortController();
  let recording:{buffer:AudioBuffer;loopStart:number}|undefined;
  let loading=false;
  let source:AudioBufferSourceNode|undefined;
  let output:GainNode|undefined;
  let target=0;
  let resumeTimer:number|undefined;

  function stop(){
   if(!source)return;
   source.stop();
   source.disconnect();
   source=undefined;
  }

  function sync(){
   const level=channelVolume('music')*trackGain;
   if(isSoundMuted()||level===0||resumeTimer!==undefined){stop();return;}
   const context=getSoundContext();
   if(!context)return;
   if(!recording){
    if(loading)return;
    loading=true;
    void fetch('/assets/audio/road-music.mp3',{signal:loadRequest.signal})
     .then(response=>{
      if(!response.ok)throw new Error('Road music unavailable');
      return response.arrayBuffer();
     })
     .then(data=>context.decodeAudioData(data))
     .then(buffer=>{
      if(loadRequest.signal.aborted)return;
      recording={buffer,loopStart:blendLoop(buffer)};
      sync();
     })
     .catch(()=>{})
     .finally(()=>{loading=false;});
    return;
   }
   if(!output){
    output=context.createGain();
    output.connect(context.destination);
   }
   const now=context.currentTime;
   if(!source){
    output.gain.cancelScheduledValues(now);
    output.gain.setValueAtTime(0,now);
    source=context.createBufferSource();
    source.buffer=recording.buffer;
    source.loop=true;
    source.loopStart=recording.loopStart;
    source.connect(output);
    source.start(now);
   }else if(target===level)return;
   target=level;
   rampMusicGain(output.gain,level,now);
  }

  onCrash.current=()=>{
   stop();
   window.clearTimeout(resumeTimer);
   resumeTimer=window.setTimeout(()=>{
    resumeTimer=undefined;
    sync();
   },crashPauseMs);
  };
  window.addEventListener('petrashka-sound-change',sync);
  window.addEventListener('petrashka-volume-change',sync);
  window.addEventListener('click',sync,true);
  window.addEventListener('keydown',sync,true);
  sync();

  return()=>{
   onCrash.current=()=>{};
   window.clearTimeout(resumeTimer);
   loadRequest.abort();
   window.removeEventListener('petrashka-sound-change',sync);
   window.removeEventListener('petrashka-volume-change',sync);
   window.removeEventListener('click',sync,true);
   window.removeEventListener('keydown',sync,true);
   stop();
   output?.disconnect();
  };
 },[]);
 return useCallback(()=>onCrash.current(),[]);
}
