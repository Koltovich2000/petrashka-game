import type {Ref} from 'react';
import {rubles} from './economy';
import {xpProgress} from './balance';
import {GameIcon} from './GameIcon';
import {PastelIcon} from './PastelIcon';
import {AvatarHeadArt} from './AvatarHeadArt';
import type {HairWetness} from './hair';

export function PlayerBar({name,level,xp,balance,walletRef,wetness,onHelp,onGifts,giftsDisabled,giftsActive,giftsButtonRef}:{name:string;level:number;xp:number;balance:number;walletRef:Ref<HTMLDivElement>;wetness:HairWetness;onHelp:()=>void;onGifts:()=>void;giftsDisabled:boolean;giftsActive:boolean;giftsButtonRef:Ref<HTMLButtonElement>}){
 const {progress,required,max}=xpProgress(xp);
 return <header className="player-bar">
  <AvatarHeadArt className="player-portrait" wetness={wetness} aria-hidden="true"/>
  <div className="player-identity">
   <div className="player-name"><strong dir="auto" title={name}>{name}</strong></div>
   <div className="player-xp"><span>Ур. {level}</span><div className="xp-track">
    <progress aria-label="Опыт до следующего уровня" value={progress} max={required}/>
    <span>{max?'Макс. уровень':`${progress} / ${required} XP`}</span>
   </div></div>
  </div>
  <div ref={walletRef} className="player-wallet"><PastelIcon name="money"/><strong>{rubles(balance)}</strong></div>
  <button type="button" className="player-help" aria-label="Настройки" onClick={onHelp}><GameIcon name="settings"/></button>
  <button ref={giftsButtonRef} type="button" className="player-gifts" data-guide-tab="gifts" aria-label="Подарки" aria-current={giftsActive?'page':undefined} disabled={giftsDisabled} onClick={onGifts}><PastelIcon name="gifts"/></button>
 </header>;
}
