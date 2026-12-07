import {useEffect,useRef,useState} from 'react';
import {GameIcon} from './GameIcon';
import {ErrorNotice} from './ErrorNotice';
import {hospitalAdController,type HospitalAds} from './hospitalAds';
import {maxCharacterNameLength,parseCharacterName} from './characterName';
import './game-events.css';

type Props={name:string;ads?:HospitalAds;error:string;onClose:()=>void;onChange:()=>void;
 onRename:(name:string)=>Promise<boolean>;onStart:()=>Promise<string|undefined>;
 onCancel:(id:string)=>Promise<void>;onSync:()=>Promise<unknown>};
export function RenameDialog(p:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const [name,setName]=useState(p.name);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');
 const inProgress=useRef(false);
 const automatic=useRef(false);
 const watched=p.ads?.watched??0;
 const parsed=parseCharacterName(name);
 async function save(){
  if(!parsed)return;
  if(await p.onRename(parsed))p.onClose();
  else setMessage('Имя не изменено. Проверь имя и попробуй ещё раз.');
 }
 useEffect(()=>{
  const node=dialog.current;
  if(node&&!node.open)node.showModal();
 },[]);
 useEffect(()=>{
  if(!busy&&!inProgress.current&&watched===3&&!automatic.current&&parsed&&parsed!==p.name){automatic.current=true;void save();}
 },[watched,busy]);
 async function watch(){
  if(inProgress.current||!parsed||parsed===p.name||!p.ads||p.ads.pending)return;
  inProgress.current=true;setBusy(true);setMessage('');
  let attempt:string|undefined;
  try{
   if(watched>=3){await save();return;}
   const controller=await hospitalAdController(p.ads.blockId);
   attempt=await p.onStart();
   if(!attempt){setMessage('Не удалось начать просмотр. Попробуй ещё раз.');return;}
   // A modal dialog sits above the SDK overlay and makes its close button inert.
   // Leave the browser's top layer before showing the ad, retaining the form state.
   dialog.current?.close();
   const result=await controller.show();
   if(!result.done||result.error){
    await p.onCancel(attempt);setMessage('Досмотри рекламу, чтобы просмотр засчитался.');
   }else await p.onSync();
  }catch{
   if(attempt)await p.onCancel(attempt);
   setMessage('Реклама сейчас недоступна. Попробуй позже.');
  }finally{
   inProgress.current=false;
   const node=dialog.current;
   if(node?.isConnected){
    if(!node.open)node.showModal();
    setBusy(false);
   }
  }
 }
 return <dialog ref={dialog} className="event-dialog poll-dialog" aria-labelledby="rename-title"
  onCancel={event=>{event.preventDefault();if(!busy)p.onClose();}}>
  <div className="poll-card rename-card">
   <h2 id="rename-title" className="poll-title">Имя персонажа</h2>
   <button type="button" className="event-close" aria-label="Закрыть смену имени" disabled={busy} onClick={p.onClose}>×</button>
   <label>Новое имя<input value={name} placeholder="Придумай имя персонажу" maxLength={maxCharacterNameLength}
    disabled={busy||p.ads?.pending} onChange={event=>{setName(event.target.value);p.onChange();}} autoComplete="off" dir="auto"/></label>
   <p>Смена имени за 3 просмотра рекламы. После третьего просмотра имя изменится.</p>
   <button type="button" className="poll-ok rename-ad" aria-label={`Смотреть рекламу для смены имени. Просмотрено ${watched} из 3`}
    disabled={busy||!p.ads||p.ads.pending||!parsed||parsed===p.name} onClick={()=>void watch()}>
    <GameIcon name="video"/> {watched}/3
   </button>
   {!p.ads&&<p role="status">Реклама сейчас недоступна.</p>}
   {p.ads?.pending&&!busy&&<p role="status">Ждём подтверждение просмотра…</p>}
   <ErrorNotice message={p.error||message}/>
  </div>
 </dialog>;
}
