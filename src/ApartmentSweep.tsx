import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {ErrorNotice} from './ErrorNotice';
import type {ApartmentCleaning} from './activities';
import {gameNow} from './gameClock';
import {PastelIcon} from './PastelIcon';
import {PixelAvatar} from './PixelAvatar';
import type {HairWetness} from './hair';
import type {Outfit} from './wardrobe';
import {apartmentCleanPrice,apartmentSweepAt} from './apartment';
import {placeFloorClutter,type FloorClutterGeometry} from './floorClutterLayout';
import {rubles} from './money';

export function useApartmentSweep(action:ApartmentCleaning|null,active:boolean,paused:boolean,updated:number){
 const [clock,setClock]=useState<{id:string;now:number}>();
 const id=action?.id,started=action?.started,ends=action?.ends,cleanupLocation=action?.cleanupLocation;
 useLayoutEffect(()=>{
  if(id===undefined||started===undefined||ends===undefined||!cleanupLocation||!active||paused)return;
  const sessionId=id,session={started,ends,cleanupLocation};
  let timer:number|undefined;
  function tick(){
   const now=gameNow(),frame=apartmentSweepAt(session,now);
   setClock({id:sessionId,now});
   if(!frame.done)timer=window.setTimeout(tick,Math.max(1,Math.ceil(frame.nextChange-now)));
  }
  tick();
  return()=>window.clearTimeout(timer);
 },[id,started,ends,cleanupLocation,active,paused]);
 if(!action)return;
 return apartmentSweepAt(action,clock?.id===action.id&&!paused?Math.max(clock.now,updated):updated);
}

export function ApartmentSweeper({outfit,wetness,hygiene,frame,geometry,paused}:{
 outfit:Outfit;wetness:HairWetness;hygiene:number;frame:ReturnType<typeof apartmentSweepAt>;geometry?:FloorClutterGeometry;paused:boolean;
}){
 const spot=geometry&&placeFloorClutter(frame.location,geometry,frame.x,frame.depth,Math.min(geometry.width*.08,28),7);
 return <div className="apartment-sweeper" data-paused={paused||undefined} data-facing-left={(spot?.x??frame.x)>63||undefined} aria-hidden="true"
  style={{left:`${spot?.x??frame.x}%`,top:spot?`${spot.y}%`:undefined}}>
  <PixelAvatar outfit={outfit} wetness={wetness} hygiene={hygiene} pose={frame.done?'idle':'mopping'}/>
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
   <p>Петрашка уберёт все четыре локации за 1 минуту.</p>
   {reason&&<p role="status">{reason}</p>}
   {failed&&<ErrorNotice message="Не удалось начать уборку. Попробуй ещё раз."/>}
   <button type="button" className="poll-ok" disabled={busy||Boolean(reason)} onClick={()=>void start()}>
    {busy?'Начинаем…':`Убрать за ${rubles(apartmentCleanPrice)}`}
   </button>
  </div>
 </dialog>;
}
