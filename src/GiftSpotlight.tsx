import {useLayoutEffect,useRef,useState,type RefObject} from 'react';
import {createPortal} from 'react-dom';
import {ErrorNotice} from './ErrorNotice';
import type {GameMessage} from './world';
import './gift-spotlight.css';

type Props={
 message:GameMessage;
 target:RefObject<HTMLButtonElement|null>;
 onRead:(id:string)=>Promise<boolean>;
 onOpen:()=>void;
};

export function GiftSpotlight({message,target,onRead,onOpen}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const pending=useRef(false);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [layout,setLayout]=useState<{target:DOMRect;labelLeft:number;labelWidth:number}>();
 useLayoutEffect(()=>{
  const node=dialog.current,button=target.current;
  if(!node||!button)return;
  function measure(){
   if(!button)return;
   const bounds=button.getBoundingClientRect();
   const labelWidth=Math.min(300,window.innerWidth-24);
   const labelLeft=Math.min(window.innerWidth-labelWidth-12,Math.max(12,bounds.left+bounds.width/2-labelWidth/2));
   setLayout({target:bounds,labelLeft,labelWidth});
  }
  measure();
  node.showModal();
  const resize=new ResizeObserver(measure);
  resize.observe(button);
  window.addEventListener('resize',measure);
  window.addEventListener('scroll',measure,true);
  return()=>{
   resize.disconnect();
   window.removeEventListener('resize',measure);
   window.removeEventListener('scroll',measure,true);
   node.close();
  };
 },[target]);

 async function dismiss(openGifts=false){
  if(pending.current)return;
  pending.current=true;setBusy(true);setError('');
  try{
   if(!await onRead(message.id)){setError('Не удалось закрыть подсказку. Попробуй ещё раз.');return;}
   if(openGifts)onOpen();
  }catch{setError('Не удалось закрыть подсказку. Попробуй ещё раз.');}
  finally{pending.current=false;setBusy(false);}
 }

 const bounds=layout?.target;
 return createPortal(<dialog ref={dialog} className="gift-spotlight" aria-labelledby="gift-spotlight-text"
  onCancel={event=>{event.preventDefault();void dismiss();}}>
  {layout&&bounds&&<>
   <button type="button" className="gift-spotlight-target" aria-label="Открыть подарки"
    style={{left:bounds.left-3,top:bounds.top-3,width:bounds.width+6,height:bounds.height+6}}
    disabled={busy} onClick={()=>void dismiss(true)}/>
   <div className="gift-spotlight-card" style={{left:layout.labelLeft,top:bounds.bottom+14,width:layout.labelWidth}}>
    <p id="gift-spotlight-text">{message.text}</p>
    <button type="button" className="gift-spotlight-close" aria-label="Закрыть подсказку" disabled={busy}
     onClick={()=>void dismiss()}>×</button>
    <ErrorNotice message={error}/>
   </div>
  </>}
 </dialog>,document.body);
}
