import {useEffect,useState,type CSSProperties} from 'react';
import type {Location} from './activities';
import {availableFloorCoin,floorCoinReward,nextFloorCoinChange} from './floorCoin';
import type {Game} from './game';
import {serverNow} from './gameClock';
import {rubles} from './money';
import {prepareRoomSound} from './roomSoundEffects';

type CoinPoint={x:number;y:number};
export type FloorCoinCollector=(id:number,origin:CoinPoint)=>void;
export type FloorCoinFlightPath={from:CoinPoint;to:CoinPoint};

function FloorCoinArt(){
 return <span className="room-coin-art" aria-hidden="true"><span className="room-coin-spin">
  <span className="room-coin-edge"/><span className="room-coin-face">₽</span><span className="room-coin-face">₽</span>
 </span></span>;
}

export function FloorCoinFlight({path,onArrival}:{path:FloorCoinFlightPath;onArrival:()=>void}){
 const {from,to}=path;
 return <div className="room-coin-flight" aria-hidden="true" style={{
  left:from.x,top:from.y,'--coin-flight-x':`${to.x-from.x}px`,'--coin-flight-y':`${to.y-from.y}px`,
 } as CSSProperties} onAnimationEnd={event=>{if(event.target===event.currentTarget)onArrival();}}>
  <FloorCoinArt/>
 </div>;
}

export function RoomFloorCoin({game,location,onCollect}:{game:Game;location:Location;onCollect:FloorCoinCollector}){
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
 const visible=coin?.location===location;
 useEffect(()=>{
  if(visible)void prepareRoomSound('floor-coin').catch(()=>{});
 },[visible]);
 if(!coin||coin.location!==location)return null;
 return <button key={coin.id} type="button" className="room-coin"
  style={{left:`${coin.x}%`,bottom:`calc(var(--room-floor,49px) + ${coin.rise}cqh)`}}
  aria-label={`Подобрать монетку · ${rubles(floorCoinReward)}`} onClick={event=>{
   const button=event.currentTarget;
   const box=(button.querySelector('.room-coin-art')??button).getBoundingClientRect();
   onCollect(coin.id,{x:box.x+box.width/2,y:box.y+box.height/2});
  }}>
  <FloorCoinArt/>
  <span className="room-coin-shine" aria-hidden="true"/>
 </button>;
}
