import {useLayoutEffect,useRef,useState} from 'react';
import './error-notice.css';

type Props={message?:string|null;id?:string;onRetry?:()=>void;retryLabel?:string;fallback?:boolean};

export function ErrorNotice({message,...props}:Props){
 return message?<ErrorCard key={message} message={message} {...props}/>:null;
}

function ErrorCard({message,id,onRetry,retryLabel='Повторить',fallback}:Props){
 const [dismissed,setDismissed]=useState(false);
 const notice=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{
  const node=notice.current;
  const dialog=node?.closest('dialog');
  if(!node?.showPopover||!dialog)return;
  function sync(){
   if(!node||!dialog)return;
   const showing=node.matches(':popover-open');
   if(!dialog.open){if(showing)node.hidePopover();return;}
   if(showing)return;
   // Keep the notice within its dialog's focus scope and above any clipped content.
   node.setAttribute('popover','manual');
   node.showPopover();
  }
  const observer=new MutationObserver(sync);
  observer.observe(dialog,{attributeFilter:['open']});
  sync();
  return()=>observer.disconnect();
 },[dismissed]);

 if(dismissed)return null;
 return <div ref={notice} className="error-notice" data-error-fallback={fallback||undefined}>
  <span id={id} role="alert" dir="auto">{message}</span>
  {onRetry?<button type="button" className="error-notice-button error-notice-retry" onClick={onRetry}>{retryLabel}</button>
   :<button type="button" className="error-notice-button" aria-label="Закрыть уведомление об ошибке" onClick={()=>setDismissed(true)}>×</button>}
 </div>;
}
