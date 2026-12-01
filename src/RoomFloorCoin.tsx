import {useEffect,useState} from 'react';
import type {Location} from './activities';
import {availableFloorCoin,floorCoinReward,nextFloorCoinChange} from './floorCoin';
import type {Game} from './game';
import {serverNow} from './gameClock';
import {rubles} from './money';

export function RoomFloorCoin({game,location,onCollect}:{game:Game;location:Location;onCollect:(id:number)=>void}){
 const [,setClockTick]=useState(0);
 const now=serverNow();
 const nextChange=nextFloorCoinChange(now);
 useEffect(()=>{
  let timer:number;
  function checkTime(){
   const remaining=nextChange-serverNow();
   if(remaining>0)timer=window.setTimeout(checkTime,Math.ceil(remaining));
   else setClockTick(nextChange);
  }
  checkTime();
  return ()=>window.clearTimeout(timer);
 },[nextChange]);

 const coin=availableFloorCoin(game,now);
 if(!coin||coin.location!==location)return null;
 return <button key={coin.id} type="button" className="room-coin"
  style={{left:`${coin.x}%`,bottom:`calc(var(--room-floor,49px) + ${coin.rise}cqh)`}}
  aria-label={`Подобрать монетку · ${rubles(floorCoinReward)}`} onClick={()=>onCollect(coin.id)}>
  <span className="room-coin-art" aria-hidden="true"><span className="room-coin-spin">
   <span className="room-coin-edge"/><span className="room-coin-face">₽</span><span className="room-coin-face">₽</span>
  </span></span>
  <span className="room-coin-shine" aria-hidden="true"/>
 </button>;
}
