import {useId,useRef,useState,type FormEvent} from 'react';
import type {Location} from './activities';
import {maxSuggestionLength,parseSuggestionText} from './suggestions';

const errors:Record<string,string>={
 expired_session:'Сессия истекла. Открой игру заново через бота.',
 suggestion_profile_required:'Сначала закончи вступление и выбери имя персонажа.',
 invalid_suggestion:`Напиши предложение до ${maxSuggestionLength} символов.`,
};
const retryMessage='Не удалось отправить предложение. Попробуй ещё раз.';

export function SuggestionForm({token,location}:{token?:string;location:Location}){
 const input=useId();
 const request=useRef<{id:string;text:string}|undefined>(undefined);
 const sending=useRef(false);
 const [text,setText]=useState('');
 const [busy,setBusy]=useState(false);
 const [sent,setSent]=useState(false);
 const [error,setError]=useState('');

 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();
  const message=parseSuggestionText(text);
  if(!token||!message||sending.current)return;
  sending.current=true;setBusy(true);setError('');setSent(false);
  const controller=new AbortController();
  const timeout=window.setTimeout(()=>controller.abort(),12_000);
  try{
   const operation=request.current?.text===message?request.current:{id:crypto.randomUUID(),text:message};
   request.current=operation;
   const response=await fetch('/api/game',{
    method:'POST',signal:controller.signal,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},
    body:JSON.stringify({location,command:{kind:'submitSuggestion',...operation}}),
   });
   const result=await response.json();
   if(!response.ok||result?.ok!==true){
    if(result?.error==='suggestion_conflict')request.current=undefined;
    setError(errors[result?.error]??retryMessage);
    return;
   }
   request.current=undefined;setText('');setSent(true);
  }catch{setError(retryMessage);}
  finally{window.clearTimeout(timeout);sending.current=false;setBusy(false);}
 }

 return <form className="game-suggestion-form" onSubmit={submit}>
  <label htmlFor={input}>Что добавить или изменить?</label>
  <textarea id={input} rows={5} value={text} maxLength={maxSuggestionLength} required disabled={busy}
   autoFocus onChange={event=>{setText(event.target.value);setError('');setSent(false);}}/>
  {!token&&<p>Чтобы отправить предложение, открой игру через Telegram.</p>}
  {sent&&<p role="status">Спасибо! Предложение отправлено.</p>}
  {error&&<p role="alert">{error}</p>}
  <button type="submit" className="gold-button" disabled={busy||!token||!parseSuggestionText(text)}>
   {busy?'Отправляем…':'Отправить'}
  </button>
 </form>;
}
