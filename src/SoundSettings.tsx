import {useId,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from 'react';
import type {Location} from './activities';
import {SuggestionForm} from './SuggestionForm';
import {suggestionTitle} from './suggestions';
import musicIcon from './assets/sound-settings/music.png';
import effectsIcon from './assets/sound-settings/speaker.png';
import saveIcon from './assets/sound-settings/save.png';
import './sound-settings.css';

const controls=[
 {id:'music',title:'Фоновая музыка',label:'Громкость фоновой музыки',icon:musicIcon},
 {id:'effects',title:'Звуковые эффекты',label:'Громкость звуковых эффектов',icon:effectsIcon},
] as const;
type Channel=typeof controls[number]['id'];

type Props={
 settings:Record<Channel,number>;
 onChange:(channel:Channel,value:number)=>void;
 onSave:()=>void;
 onClose:()=>void;
 onRename?:()=>void;
 notifications?:ReactNode;
 gameToken?:string;
 location:Location;
};

export function SoundSettings({settings,onChange,onSave,onClose,onRename,notifications,gameToken,location}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const title=useId();
 const [writing,setWriting]=useState(false);
 const suggestionButton=useRef<HTMLButtonElement>(null);
 const restoreFocus=useRef(false);

 useLayoutEffect(()=>{
  const element=dialog.current;
  element?.showModal();
  return()=>{element?.close();};
 },[]);
 useLayoutEffect(()=>{
  if(!writing&&restoreFocus.current){
   restoreFocus.current=false;
   suggestionButton.current?.focus();
  }
 },[writing]);

 function close(){
  if(writing){restoreFocus.current=true;setWriting(false);}
  else onClose();
 }

 return <dialog ref={dialog} className="sound-settings" aria-labelledby={title}
  onCancel={event=>{event.preventDefault();close();}} onClick={event=>event.stopPropagation()}>
  <div className="sound-settings-card" data-suggestion={writing||undefined}>
   <button type="button" className="sound-settings-close" aria-label={writing?'Назад к настройкам':'Закрыть'} autoFocus={!writing} onClick={close}>×</button>
   <h2 className="sound-settings-heading" id={title}>{writing?suggestionTitle:'Настройки'}</h2>
   {writing?<SuggestionForm token={gameToken} location={location}/>:<>
   <div className="sound-settings-fields">
    {controls.map(({id,title:labelText,label,icon})=>{
     const volume=Math.round(settings[id]*100);
     return <label className="sound-setting" key={id}>
      <span className="sound-setting-label">
       <img src={icon} alt="" draggable={false}/><span>{labelText} · {volume}%</span>
      </span>
      <input type="range" min="0" max="100" value={volume} aria-label={label}
       style={{'--sound-volume':`${volume}%`} as CSSProperties}
       onChange={event=>onChange(id,event.currentTarget.valueAsNumber/100)}/>
     </label>;
    })}
   </div>
   {onRename&&<button type="button" className="sound-settings-rename" onClick={onRename}>Изменить ник</button>}
   <div className="sound-settings-save">
    <button type="button" onClick={onSave}><img src={saveIcon} alt="" draggable={false}/>Сохранить</button>
   </div>
   {notifications&&<details className="sound-settings-notifications">
    <summary>Уведомления Telegram</summary>
    {notifications}
   </details>}
   <button ref={suggestionButton} type="button" className="sound-settings-suggestion" onClick={()=>setWriting(true)}>{suggestionTitle}</button>
   </>}
  </div>
 </dialog>;
}
