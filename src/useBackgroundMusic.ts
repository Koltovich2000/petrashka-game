import {useEffect,useRef} from 'react';
import {channelVolume} from './audioSettings';
import {getSoundContext,isSoundMuted} from './sound';

export function useBackgroundMusic(enabled:boolean){
 const source=useRef<MediaElementAudioSourceNode|null>(null);
 const volume=useRef<GainNode|null>(null);
 const track=useRef<HTMLAudioElement|null>(null);
 useEffect(()=>{
  if(!enabled)return;
  if(!track.current){
   // The file is already quiet, including on devices that ignore HTML media volume.
   const audio=new Audio();
   audio.loop=true;
   audio.preload='none';
   audio.src='/assets/audio/background-music.m4a';
   track.current=audio;
  }
  const audio=track.current;
  function sync(){
   const context=getSoundContext(false);
   if(context&&!source.current){
    source.current=context.createMediaElementSource(audio);
    volume.current=context.createGain();
    source.current.connect(volume.current).connect(context.destination);
   }
   if(volume.current)volume.current.gain.value=channelVolume('music');
   else audio.volume=channelVolume('music');
   if(isSoundMuted()||channelVolume('music')===0)audio.pause();
   else if(audio.paused)void audio.play().catch(()=>{});
  }
  window.addEventListener('petrashka-sound-change',sync);
  window.addEventListener('petrashka-volume-change',sync);
  // Retry in a user gesture if the browser blocked autoplay.
  window.addEventListener('click',sync,true);
  window.addEventListener('keydown',sync,true);
  sync();
  return()=>{
   window.removeEventListener('petrashka-sound-change',sync);
   window.removeEventListener('petrashka-volume-change',sync);
   window.removeEventListener('click',sync,true);
   window.removeEventListener('keydown',sync,true);
   audio.pause();
  };
 },[enabled]);
}
