import {useEffect,useLayoutEffect,useRef,useState,type CSSProperties} from 'react';
import {apartmentCleanMs,apartmentCleanRoomMs,locationIds,type ApartmentCleaning} from './activities';
import {gameNow} from './gameClock';
import {PastelIcon} from './PastelIcon';
import {PixelAvatar} from './PixelAvatar';
import type {HairWetness} from './hair';
import type {Outfit} from './wardrobe';
import {apartmentCleanPrice} from './apartment';
import {rubles} from './money';

const stepMs=apartmentCleanRoomMs/4;
const steps=apartmentCleanMs/stepMs;
const visitOf=(step:number)=>Math.min(locationIds.length-1,Math.floor(step/4));

export function useApartmentSweep(action:ApartmentCleaning|null,active:boolean,paused:boolean,updated:number){
 const [clock,setClock]=useState<{id:string;step:number;offset:number}>();
 const id=action?.id,started=action?.started;
 useLayoutEffect(()=>{
  if(id===undefined||started===undefined||!active||paused)return;
  const sessionId=id,startAt=started;
  let timer:number|undefined;
  function tick(){
   const elapsed=Math.max(0,gameNow()-startAt);
   const step=Math.min(steps,Math.floor(elapsed/stepMs));
   setClock(previous=>{
    if(previous?.id===sessionId&&previous.step===step)return previous;
    const visit=visitOf(step);
    const offset=previous?.id===sessionId&&visitOf(previous.step)===visit?previous.offset:Math.min(apartmentCleanRoomMs,elapsed-visit*apartmentCleanRoomMs);
    return {id:sessionId,step,offset};
   });
   if(step<steps)timer=window.setTimeout(tick,(step+1)*stepMs-elapsed);
  }
  tick();
  return()=>window.clearTimeout(timer);
 },[id,started,active,paused]);
 if(!action)return;
 const elapsed=Math.max(0,updated-action.started);
 const step=clock?.id===action.id&&!paused?clock.step:Math.min(steps,Math.floor(elapsed/stepMs));
 const visit=visitOf(step);
 const location=locationIds[(locationIds.indexOf(action.cleanupLocation)+visit)%locationIds.length];
 const offset=clock?.id===action.id&&visitOf(clock.step)===visit?clock.offset:Math.min(apartmentCleanRoomMs,elapsed-visit*apartmentCleanRoomMs);
 return {location,offset,visit,cleared:step>=steps?3:step%4,done:step>=steps};
}

export function ApartmentSweeper({outfit,wetness,hygiene,offset,paused,done}:{outfit:Outfit;wetness:HairWetness;hygiene:number;offset:number;paused:boolean;done:boolean}){
 return <div className="apartment-sweeper" data-paused={paused||undefined} aria-hidden="true"
  style={{'--sweep-delay':`${-offset}ms`} as CSSProperties}>
  <PixelAvatar outfit={outfit} wetness={wetness} hygiene={hygiene} pose={done?'idle':'walking'} runnyNose/>
  {!done&&<PastelIcon name="clean"/>}
 </div>;
}

export function ApartmentCleaningOffer({level,healthLoss,reason,onClose,onStart}:{
 level:number;healthLoss:number;reason:string;onClose:()=>void;onStart:()=>Promise<boolean>;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 useEffect(()=>{dialog.current?.showModal();},[]);
 async function start(){
  if(busy||reason)return;
  setBusy(true);setFailed(false);
  if(await onStart())onClose();
  else{setBusy(false);setFailed(true);}
 }
 return <dialog ref={dialog} className="event-dialog poll-dialog apartment-clean-offer" aria-labelledby="apartment-clean-title"
  onCancel={event=>{event.preventDefault();if(!busy)onClose();}}>
  <div className="poll-card">
   <h2 className="poll-title" id="apartment-clean-title"><PastelIcon name="clean"/>Уборка</h2>
   <button type="button" className="event-close" aria-label="Закрыть уборку" disabled={busy} onClick={onClose}>×</button>
   <p>{level?`Грязь в квартире · ${level} из 7`:'Генеральная уборка'}</p>
   {healthLoss>0&&<p>Грязь отнимает {healthLoss} п. здоровья за сутки бодрствования.</p>}
   <p>Петрашка уберёт все четыре локации за {apartmentCleanMs/1000} сек.</p>
   {reason&&<p role="status">{reason}</p>}
   {failed&&<p role="alert">Не удалось начать уборку. Попробуй ещё раз.</p>}
   <button type="button" className="poll-ok" disabled={busy||Boolean(reason)} onClick={()=>void start()}>
    {busy?'Начинаем…':`Убрать за ${rubles(apartmentCleanPrice)}`}
   </button>
  </div>
 </dialog>;
}
