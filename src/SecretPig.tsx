import {useEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react';
import {serverNow} from './gameClock';
import {SecretPigArt} from './SecretPigArt';
import {playRoomSound,prepareRoomSound} from './roomSoundEffects';
import {rubles} from './money';
import {pigPay} from './work';
import {advancePigGesture,startPigGesture,type PigGesture} from './pigGesture';
import './secret-pig.css';

export function SecretPig({enabled,restUntil,onStroke}:{enabled:boolean;restUntil:number;onStroke?:()=>Promise<boolean>}){
 const pointer=useRef<{id:number;gesture:PigGesture}|null>(null);
 const keys=useRef<string[]>([]);
 const [paid,setPaid]=useState(0);
 const [rubbing,setRubbing]=useState(false);
 useEffect(()=>{
  if(enabled)void prepareRoomSound('pig-grunt').catch(()=>{});
 },[enabled]);
 async function stroke(){
  if(!enabled||!onStroke)return;
  if(serverNow()>=restUntil)playRoomSound('pig-grunt');
  if(await onStroke())setPaid(count=>count+1);
 }
 function down(event:PointerEvent<HTMLButtonElement>){
  if(!enabled||pointer.current||event.button!==0)return;
  if(serverNow()<restUntil){void onStroke?.();return;}
  const gesture=startPigGesture(event.clientX,event.clientY,event.currentTarget.getBoundingClientRect());
  if(!gesture)return;
  event.currentTarget.setPointerCapture(event.pointerId);
  pointer.current={id:event.pointerId,gesture};
  setRubbing(true);
 }
 function move(event:PointerEvent<HTMLButtonElement>){
  const current=pointer.current;
  if(!current||current.id!==event.pointerId)return;
  if(serverNow()<restUntil){clearPointer(event);return;}
  const {gesture}=current;
  const samples=event.nativeEvent.getCoalescedEvents?.()??[];
  for(const sample of samples){
   if(!track(sample.clientX,sample.clientY))return;
  }
  track(event.clientX,event.clientY);

  function track(x:number,y:number){
   const result=advancePigGesture(gesture,x,y);
   if(result==='invalid'){
    clearPointer(event);
    return false;
   }
   if(result==='complete')void stroke();
   return true;
  }
 }
 function clearPointer(event:PointerEvent<HTMLButtonElement>){
  if(pointer.current?.id!==event.pointerId)return;
  pointer.current=null;
  setRubbing(false);
 }
 function up(event:PointerEvent<HTMLButtonElement>){
  move(event);
  clearPointer(event);
 }
 function keyDown(event:KeyboardEvent<HTMLButtonElement>){
  if(event.key!=='ArrowLeft'&&event.key!=='ArrowRight')return;
  event.preventDefault();
  if(event.repeat)return;
  if(serverNow()<restUntil){keys.current=[];void onStroke?.();return;}
  const sequence=keys.current;
  if(sequence.length&&sequence.at(-1)===event.key)return;
  sequence.push(event.key);
  if(sequence.length===3){
   keys.current=[];
   void stroke();
  }
 }
 return <div className="secret-pig" data-rubbing={rubbing&&enabled&&serverNow()>=restUntil||undefined} aria-label="Тайный свин">
  <SecretPigArt/>
  {onStroke&&<button type="button" className="secret-pig-belly" disabled={!enabled}
   aria-label="Погладить пузико свина: проведите туда и обратно" title="Проведи по пузику туда и обратно"
   onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={clearPointer} onLostPointerCapture={clearPointer}
   onContextMenu={event=>event.preventDefault()} onKeyDown={keyDown} onBlur={()=>{keys.current=[];}}/>}
  {paid>0&&<span key={paid} className="secret-pig-feedback" role="status">{`+${rubles(pigPay)}`}</span>}
 </div>;
}
