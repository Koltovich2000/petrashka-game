import {useState} from 'react';
type Channel='music'|'effects';
function read(channel:Channel){
 try{const value=localStorage.getItem('petrashka:volume:'+channel);return value===null?1:Math.max(0,Math.min(1,Number(value)||0));}catch{return 1;}
}
const volumes={music:read('music'),effects:read('effects')};
export const channelVolume=(channel:Channel)=>volumes[channel];
export function useAudioSettings(){
 const [settings,setSettings]=useState({...volumes});
 function change(channel:Channel,value:number){
  volumes[channel]=Math.max(0,Math.min(1,value));
  setSettings({...volumes});
  window.dispatchEvent(new Event('petrashka-volume-change'));
 }
 function save(){
  try{
   for(const channel of ['music','effects'] as const)localStorage.setItem('petrashka:volume:'+channel,String(volumes[channel]));
  }catch{}
 }
 return {settings,change,save};
}
