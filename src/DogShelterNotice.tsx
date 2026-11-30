import {useEffect,useId,useRef,useState} from 'react';
import type {Game} from './game';
import {dogReclaimPrice} from './dogSchedule';
import {rubles} from './economy';

export function DogShelterNotice({game,playerKey,suspended,surrenderNoticeLastFedAt,onDismissSurrender}:{
 game:Game;playerKey:string;suspended:boolean;surrenderNoticeLastFedAt:number|null;onDismissSurrender:()=>void;
}){
 const dialog=useRef<HTMLDialogElement>(null);
 const title=useId();
 const care=!game.dog&&game.dogCare?.sheltered?game.dogCare:null;
 const hungerAt=care?.hungerShelterAt;
 const event=hungerAt===undefined?null:String(hungerAt);
 const manual=care!==null&&hungerAt===undefined&&care.lastFedAt===surrenderNoticeLastFedAt;
 const receiptKey='petrashka:shelter-notice:'+playerKey;
 const [dismissed,setDismissed]=useState(()=>{
  try{return localStorage.getItem(receiptKey);}
  catch{return null;}
 });
 const visible=!suspended&&(manual||event!==null&&event!==dismissed);
 useEffect(()=>{
  const node=dialog.current;
  if(visible&&!node?.open)node?.showModal();
  if(!visible&&node?.open)node.close();
 },[visible]);
 function close(){
  if(manual){onDismissSurrender();return;}
  if(event===null)return;
  setDismissed(event);
  try{localStorage.setItem(receiptKey,event);}catch{/* Keep dismissal for this session. */}
 }
 return <dialog ref={dialog} className="event-dialog poll-dialog" aria-labelledby={title}
  onCancel={event=>{event.preventDefault();close();}}>
  <div className="poll-card">
   <h2 id={title} className="poll-title">Собака в приюте</h2>
   <button type="button" className="event-close" aria-label="Закрыть сообщение о приюте" onClick={close}>×</button>
   <p className="game-message-text">{care?.hungerShelterAt!==undefined?'Собаку забрали в приют, потому что она долго оставалась голодной.':'Собака передана в приют.'} Вернуть {care?.name??'собаку'} можно в магазине за {rubles(dogReclaimPrice)}.</p>
  </div>
 </dialog>;
}
