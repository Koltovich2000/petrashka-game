import {useLayoutEffect,useState} from 'react';
type Channel='music'|'effects';
const channels=['music','effects'] as const;
function storageKey(channel:Channel,playerId?:string){
 return 'petrashka:volume:'+channel+(playerId?':telegram:'+playerId:'');
}
function read(channel:Channel,playerId?:string){
 try{
  const value=localStorage.getItem(storageKey(channel,playerId))
   ??(playerId?localStorage.getItem(storageKey(channel)):null);
  return value===null?1:Math.max(0,Math.min(1,Number(value)||0));
 }catch{return 1;}
}
const volumes={music:read('music'),effects:read('effects')};
export const channelVolume=(channel:Channel)=>volumes[channel];
export function useAudioSettings(playerId?:string){
 const [settings,setSettings]=useState({...volumes});
 useLayoutEffect(()=>{
  for(const channel of channels)volumes[channel]=read(channel,playerId);
  setSettings({...volumes});
  window.dispatchEvent(new Event('petrashka-volume-change'));
 },[playerId]);
 function save(){
  try{
   for(const channel of channels)localStorage.setItem(storageKey(channel,playerId),String(volumes[channel]));
  }catch{}
 }
 function change(channel:Channel,value:number){
  volumes[channel]=Math.max(0,Math.min(1,value));
  save();
  setSettings({...volumes});
  window.dispatchEvent(new Event('petrashka-volume-change'));
 }
 return {settings,change,save};
}
