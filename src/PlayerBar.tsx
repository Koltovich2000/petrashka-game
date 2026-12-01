import {rubles} from './economy';
import {xpProgress} from './balance';
import {GameIcon} from './GameIcon';
import {PastelIcon} from './PastelIcon';
import {AvatarHeadArt} from './AvatarHeadArt';
import type {HairWetness} from './hair';

export function PlayerBar({name,level,xp,balance,wetness,onHelp,onRename}:{name:string;level:number;xp:number;balance:number;wetness:HairWetness;onHelp:()=>void;onRename?:()=>void}){
 const {progress,required,max}=xpProgress(xp);
 return <header className="player-bar">
  <AvatarHeadArt className="player-portrait" wetness={wetness} aria-hidden="true"/>
  <div className="player-identity">
   <div className="player-name"><strong dir="auto" title={name}>{name}</strong>{onRename&&<button type="button" className="rename-pencil" aria-label="Изменить имя персонажа" onClick={onRename}><GameIcon name="pencil"/></button>}</div>
   <div className="player-xp"><span>Ур. {level}</span><div className="xp-track">
    <progress aria-label="Опыт до следующего уровня" value={progress} max={required}/>
    <span>{max?'Макс. уровень':`${progress} / ${required} XP`}</span>
   </div></div>
  </div>
  <div className="player-wallet"><PastelIcon name="money"/><strong>{rubles(balance)}</strong></div>
  <button type="button" className="player-help" aria-label="Настройки" onClick={onHelp}><GameIcon name="settings"/></button>
 </header>;
}
