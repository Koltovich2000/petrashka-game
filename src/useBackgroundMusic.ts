import {useEffect,useRef} from 'react';
import {channelVolume} from './audioSettings';
import {musicSwitchSeconds,rampMusicGain} from './musicSwitch';
import {getSoundContext,isSoundMuted} from './sound';

export function useBackgroundMusic(enabled:boolean,speakerPlaying:boolean){
 const source=useRef<MediaElementAudioSourceNode|null>(null);
 const volume=useRef<GainNode|null>(null);
 const track=useRef<HTMLAudioElement|null>(null);
 const speakerActive=useRef(speakerPlaying);
 const syncPlayback=useRef<()=>void>(()=>{});

 useEffect(()=>{
  speakerActive.current=speakerPlaying;
  syncPlayback.current();
 },[speakerPlaying]);

 useEffect(()=>{
  if(!enabled)return;
  if(!track.current){
   const audio=new Audio();
   audio.loop=true;
   audio.preload='none';
   audio.src='/assets/audio/background-music.m4a';
   track.current=audio;
  }
  const audio=track.current;
  let pauseTimer:number|undefined;
  let lastTarget:number|undefined;
  function sync(){
   window.clearTimeout(pauseTimer);
   const level=channelVolume('music');
   if(isSoundMuted()||level===0){
    audio.pause();
    lastTarget=undefined;
    return;
   }
   const context=getSoundContext(false);
   if(context&&!source.current){
    source.current=context.createMediaElementSource(audio);
    volume.current=context.createGain();
    volume.current.gain.value=audio.paused?0:audio.volume;
    audio.volume=1;
    source.current.connect(volume.current).connect(context.destination);
    lastTarget=undefined;
   }
   const target=speakerActive.current?0:level;
   if(context&&volume.current){
    if(lastTarget!==target||audio.paused&&target>0){
     rampMusicGain(volume.current.gain,target,context.currentTime);
    }
    if(target===0&&!audio.paused)pauseTimer=window.setTimeout(()=>audio.pause(),musicSwitchSeconds*1000);
   }else{
    audio.volume=target;
    if(target===0)audio.pause();
   }
   lastTarget=target;
   if(target>0&&audio.paused)void audio.play().catch(()=>{});
  }
  syncPlayback.current=sync;
  window.addEventListener('petrashka-sound-change',sync);
  window.addEventListener('petrashka-volume-change',sync);
  // Retry in a user gesture if the browser blocked autoplay.
  window.addEventListener('click',sync,true);
  window.addEventListener('keydown',sync,true);
  sync();
  return()=>{
   syncPlayback.current=()=>{};
   window.clearTimeout(pauseTimer);
   window.removeEventListener('petrashka-sound-change',sync);
   window.removeEventListener('petrashka-volume-change',sync);
   window.removeEventListener('click',sync,true);
   window.removeEventListener('keydown',sync,true);
   audio.pause();
   const context=getSoundContext(false);
   if(context&&volume.current){
    volume.current.gain.cancelScheduledValues(context.currentTime);
    volume.current.gain.setValueAtTime(0,context.currentTime);
   }
  };
 },[enabled]);
}
