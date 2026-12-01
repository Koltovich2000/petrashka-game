import {useId,useLayoutEffect,useRef,type CSSProperties,type ReactNode} from 'react';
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
 notifications?:ReactNode;
};

export function SoundSettings({settings,onChange,onSave,onClose,notifications}:Props){
 const dialog=useRef<HTMLDialogElement>(null);
 const title=useId();

 useLayoutEffect(()=>{
  const element=dialog.current;
  element?.showModal();
  return()=>{element?.close();};
 },[]);

 return <dialog ref={dialog} className="sound-settings" aria-labelledby={title}
  onCancel={event=>{event.preventDefault();onClose();}} onClick={event=>event.stopPropagation()}>
  <div className="sound-settings-card">
   <button type="button" className="sound-settings-close" aria-label="Закрыть" autoFocus onClick={onClose}>×</button>
   <h2 className="sound-settings-heading" id={title}>Настройки звука</h2>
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
   <div className="sound-settings-save">
    <button type="button" onClick={onSave}><img src={saveIcon} alt="" draggable={false}/>Сохранить</button>
   </div>
   {notifications&&<details className="sound-settings-notifications">
    <summary>Уведомления Telegram</summary>
    {notifications}
   </details>}
  </div>
 </dialog>;
}
