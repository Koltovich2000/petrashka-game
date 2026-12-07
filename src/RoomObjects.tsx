import {TUTORIAL} from './balance';
import {RoomObjectOutline,objectBounds,type RoomObject} from './RoomObjectOutline';
import type {CSSProperties,MouseEvent} from 'react';
import {FurnitureArt,FurnitureOutline,SpeakerLights} from './FurnitureArt';
import {activityReason,furnitureCatalog,type ActivityKind,type Location} from './activities';
import {blocked,type Game} from './game';
interface Props{speakerPlaying:boolean;onSpeaker:()=>void;game:Game;location:Location;onActivity:(a:ActivityKind,event:MouseEvent<HTMLButtonElement>)=>void;onSleep:()=>void;onWake:()=>void;onDoor:()=>void;doorDisabled:boolean;holdingDumbbells:boolean}
export function RoomObjects({speakerPlaying,onSpeaker,game,location,onActivity,onSleep,onWake,onDoor,doorDisabled,holdingDumbbells}:Props){
 const busy=Boolean(game.roomAction||game.restUntil!==null||game.sleepUntil!==null);
 const fixed:Partial<Record<Location,{id:ActivityKind;name:string;className:Extract<RoomObject,'computer'|'bath'|'toilet'>}[]>>={room:[{id:'computer',name:'Компьютер',className:'computer'}],bathroom:[{id:'bath',name:'Ванна',className:'bath'},{id:'toilet',name:'Унитаз',className:'toilet'}]};
 return <>
 {location==='room'&&<button className="room-object object-bed" style={objectBounds('bed')} aria-label={game.sleepUntil!==null ? 'Разбудить' : 'Кровать'} title={game.sleepUntil!==null?'Разбудить':blocked(game,'sleep')||'Уложить спать'} disabled={game.sleepUntil===null&&Boolean(blocked(game,'sleep'))} onClick={game.sleepUntil!==null?onWake:onSleep}><RoomObjectOutline object="bed"/></button>}
 {location==='hallway'&&<button type="button" className="room-object object-door" style={objectBounds('door')} aria-label="Дверь в комнату" title="Войти в комнату" disabled={busy||doorDisabled||game.health===0} onClick={onDoor}><RoomObjectOutline object="door"/></button>}
 {fixed[location]?.map(o=><button key={o.id} className={'room-object object-'+o.className} style={objectBounds(o.className)} aria-label={o.name} title={activityReason(game,o.id)||o.name} disabled={busy||game.health===0||(game.tutorial<TUTORIAL.done&&!(game.tutorial===TUTORIAL.bath&&o.id==='bath'))} onClick={event=>onActivity(o.id,event)}><RoomObjectOutline object={o.className}/></button>)}
 {furnitureCatalog.filter(i=>i.location===location&&game.furniture[i.id]&&
  !(i.id==='yoga'&&game.roomAction?.kind==='yoga')&&!(i.id==='dumbbells'&&holdingDumbbells)).map(item=>{
  const decor='art' in item;
  const style:CSSProperties={left:item.x*100+'%',top:item.y*100+'%'};
  const scalesWithRoom='height' in item;
  if(scalesWithRoom)style.height=item.height+'%';
  if('width' in item){
   style.width=`${item.width}%`;
   if(!scalesWithRoom)style.maxWidth=`${item.width*.85}cqh`;
  }
  const art=<FurnitureArt kind={item.id}/>;
  const speaker=item.id==='hallSpeaker';
  if(decor&&!speaker)return <div key={item.id} className="apartment-decor" style={style} data-decor={item.id} data-room-sized={scalesWithRoom||undefined} data-dog-obstacle={item.floor||undefined} aria-hidden="true">{art}</div>;
  return <button key={item.id} type="button" className={(decor?'apartment-decor':'placed-furniture')+(speaker?' room-speaker':'')}
   data-room-sized={scalesWithRoom||undefined} data-decor={decor?item.id:undefined} data-dog-obstacle={decor&&item.floor||undefined} data-furniture={decor?undefined:item.id}
   aria-label={speaker?(speakerPlaying?'Выключить колонку':'Включить колонку'):item.name} aria-pressed={speaker?speakerPlaying:undefined} disabled={(!speaker&&busy)||game.health===0} style={style}
   title={decor?item.name:activityReason(game,item.id)||item.name}
   onClick={event=>{if(speaker)onSpeaker();else if(!decor)onActivity(item.id,event);}}>
   {art}
   {speaker&&speakerPlaying&&<SpeakerLights/>}
   {(speaker||!decor)&&<FurnitureOutline kind={item.id}/>}
  </button>;
 })}
 </>;
}
