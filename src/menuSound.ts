import {getSoundContext,getEffectsOutput,isSoundMuted,soundEpoch,trackSoundSource} from './sound';

const controls=[
 '.bottom-nav button',
 '.player-help',
 '.player-gifts',
 '.player-tasks',
 '.sound-settings-rename',
 '.sound-settings-save button',
 '.locations button',
 '.quick-actions button',
 '.computer-arcade button',
 '.fitting-arrow',
 '.range-selector button[aria-label="Предыдущее оружие"]',
 '.range-selector button[aria-label="Следующее оружие"]',
 'button[aria-label="Предыдущая страница"]',
 'button[aria-label="Следующая страница"]',
].join(',');
let download:Promise<ArrayBuffer>|undefined;
let recording:Promise<AudioBuffer>|undefined;

function load(){
 download??=fetch('/assets/audio/menu-pop.mp3').then(response=>{
  if(!response.ok)throw new Error('Menu sound unavailable');
  return response.arrayBuffer();
 }).catch(error=>{download=undefined;throw error;});
 return download;
}

export function initializeMenuSound(){
 void load().catch(()=>{});
 function click(event:MouseEvent){
  const button=(event.target as Element|null)?.closest<HTMLButtonElement>(controls);
  if(!button||button.disabled||button.closest('[inert]')||isSoundMuted())return;
  const audio=getSoundContext();
  if(!audio)return;
  const epoch=soundEpoch(),requestedAt=performance.now();
  recording??=load().then(data=>audio.decodeAudioData(data.slice(0)))
   .catch(error=>{recording=undefined;throw error;});
  void recording.then(buffer=>{
   if(epoch!==soundEpoch()||isSoundMuted()||performance.now()-requestedAt>400)return;
   const source=trackSoundSource(audio.createBufferSource());
   const volume=audio.createGain();
   volume.gain.value=.125;
   source.buffer=buffer;
   source.connect(volume).connect(getEffectsOutput(audio));
   source.onended=()=>{source.disconnect();volume.disconnect();};
   source.start();
  }).catch(()=>{});
 }
 document.addEventListener('click',click,true);
 return ()=>document.removeEventListener('click',click,true);
}
