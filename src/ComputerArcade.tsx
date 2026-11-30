import {useEffect,useLayoutEffect,useRef,useState,type ComponentProps} from 'react';
import {computerRunEnergy,type ComputerSession} from './activities';
import {GameIcon} from './GameIcon';
import {PixelAvatar} from './PixelAvatar';
import {RoadRanking,type RoadRankingLoader} from './RoadRanking';
import trafficSpriteUrl from './assets/crazy-road-traffic.png';
import flattenedSpriteUrl from './assets/crazy-road-flattened.png';
import {advanceRoad,crossingY,newRoad,roadHeight,roadHopTime,roadVehicles,roadWidth,stepRoad,type Road,type RoadVehicle} from './crazyRoad';
import {drawRoad,roadViewTop,type RoadArt} from './crazyRoadArt';
import {prepareRoadCrashSound,roadTrafficSound} from './crazyRoadSound';
import {isSoundMuted} from './sound';
import {enterTelegramFullscreen,onTelegramLifecycle} from './telegram';
import {useRoadMusic} from './useRoadMusic';
import './computer-arcade.css';

export type ComputerAction='computerStart'|'computerFinish'|'computerAbort';
export type ArcadeCommand=(kind:ComputerAction,id:string,attempt:number,distance?:number)=>Promise<boolean>;
type Crash={distance:number;vehicle:RoadVehicle};
type LocalRun={attempt:number;road:Road;crash:Crash|null;finished:boolean};
type AvatarLook=Pick<ComponentProps<typeof PixelAvatar>,'outfit'|'wetness'|'hygiene'>;

function readRecord(key:string){
 try{
  const record=Number(localStorage.getItem(key));
  return Number.isSafeInteger(record)&&record>=0?record:0;
 }catch{return 0;}
}

async function loadSprite(src:string){
 const image=new Image();
 image.src=src;
 await image.decode();
 return image;
}

export function ComputerArcade({session,playerId,playerName,energy,blocked,look,loadRanking,onCommand,onClose}:{
 session:ComputerSession;playerId?:string;energy:number;blocked:boolean;look:AvatarLook;
 playerName:string;loadRanking?:RoadRankingLoader;
 onCommand:ArcadeCommand;onClose:()=>Promise<boolean>;
}){
 const recordKey='petrashka:crazy-road:record:'+(playerId??'local');
 const [best,setBest]=useState(()=>readRecord(recordKey));
 const [preview]=useState(()=>newRoad(38));
 const [run,setRun]=useState<LocalRun|null>(null);
 const [distance,setDistance]=useState(0);
 const [waiting,setWaiting]=useState(false);
 const [message,setMessage]=useState('');
 const [art,setArt]=useState<RoadArt|null>(null);
 const [artError,setArtError]=useState(false);
 const [rankingOpen,setRankingOpen]=useState(false);
 const pending=useRef(false);
 const pauseMusicAfterImpact=useRoadMusic();
 const canStart=art!==null&&energy>=computerRunEnergy&&!session.running&&!waiting&&!blocked;
 useEffect(()=>enterTelegramFullscreen(),[]);
 useEffect(()=>{
  let mounted=true;
  void Promise.all([loadSprite(trafficSpriteUrl),loadSprite(flattenedSpriteUrl)]).then(([traffic,splat])=>{
   if(mounted)setArt({traffic,splat});
  },()=>{if(mounted)setArtError(true);});
  return()=>{mounted=false;};
 },[]);
 async function request(action:()=>Promise<boolean>,failure:string){
  if(pending.current)return false;
  pending.current=true;setWaiting(true);setMessage('');
  try{
   const ok=await action();
   if(!ok)setMessage(failure);
   return ok;
  }catch{
   setMessage(failure);
   return false;
  }finally{pending.current=false;setWaiting(false);}
 }
 function submit(kind:ComputerAction,attempt:number,distance?:number){
  return request(()=>onCommand(kind,session.id,attempt,distance),'Не удалось сохранить действие. Попробуй ещё раз.');
 }
 async function start(){
  if(!canStart)return;
  prepareRoadCrashSound();
  const attempt=session.attempt+1;
  if(await submit('computerStart',attempt)){
   setDistance(0);
   setRun({attempt,road:newRoad(Math.floor(Math.random()*2**32)),crash:null,finished:false});
  }
 }
 async function finish(attempt:number,distance:number){
  if(await submit('computerFinish',attempt,distance)){
   setRun(current=>current?.attempt===attempt?{...current,finished:true}:current);
  }
 }
 function crash(result:Crash){
  if(!run||run.crash)return;
  if(result.distance>best){
   const record=Math.max(readRecord(recordKey),result.distance);
   setBest(record);
   try{localStorage.setItem(recordKey,String(record));}catch{/* Keep the record for this session. */}
  }
  setRun({...run,crash:result});
  void finish(run.attempt,result.distance);
 }
 const canRetry=canStart&&Boolean(run?.finished);
 const needsEnergy=energy<computerRunEnergy&&(!run||run.crash)&&!session.running;
 return <main className="computer-arcade" aria-labelledby="arcade-title">
  <RoadStage key={run?.attempt??'preview'} road={run?.road??preview} art={art} look={look}
   active={Boolean(run)&&!blocked&&!waiting&&!rankingOpen} onDistance={setDistance} onImpact={pauseMusicAfterImpact} onCrash={crash}/>
  <header className="arcade-hud">
   <button type="button" className="arcade-exit" disabled={waiting||blocked}
    onClick={()=>void request(onClose,'Не удалось выйти. Попробуй ещё раз.')} aria-label="Выйти в комнату">✕</button>
   <h1 id="arcade-title">Безумная дорога</h1>
   <div className="arcade-record-area">
    <div className="arcade-record"><span><GameIcon name="crown"/>Рекорд</span><strong>{best}</strong></div>
    <button type="button" className="arcade-ranking-button" disabled={blocked} onClick={()=>setRankingOpen(true)}>Рейтинг</button>
   </div>
   <div className="arcade-score"><span>Полосы</span><strong>{distance}</strong></div>
  </header>
  {(!run||run.crash||message)&&<div className="arcade-actions">
   {!run&&<>
    <p>Коснись дороги, чтобы шагнуть. Выбирай момент по движению транспорта.</p>
    {session.running
     ?<button type="button" disabled={waiting||blocked} onClick={()=>void submit('computerAbort',session.attempt)}>Закрыть прошлую попытку</button>
     :<button type="button" className="gold-button" disabled={!canStart} onClick={()=>void start()}>{waiting?'Запускаем…':`Играть · ⚡ −${computerRunEnergy}`}</button>}
   </>}
   {run?.crash&&<>
    <strong className="arcade-crash">{run.crash.vehicle.kind.name}!</strong>
    {run.finished
     ?<button type="button" className="gold-button" disabled={!canRetry} onClick={()=>void start()}>{waiting?'Запускаем…':`Ещё раз · ⚡ −${computerRunEnergy}`}</button>
     :<button type="button" disabled={waiting||blocked} onClick={()=>void finish(run.attempt,run.crash!.distance)}>{waiting?'Сохраняем…':'Сохранить результат'}</button>}
   </>}
   {message||artError?<p className="arcade-feedback" role="status">{message||'Не удалось загрузить спрайты. Открой игру снова.'}</p>
    :needsEnergy&&<p className="arcade-feedback">Для новой попытки нужно {computerRunEnergy} энергии.</p>}
  </div>}
  {rankingOpen&&<RoadRanking playerName={playerName} load={loadRanking} onClose={()=>setRankingOpen(false)}/>}
 </main>;
}

function RoadStage({road,art,look,active,onDistance,onImpact,onCrash}:{
 road:Road;art:RoadArt|null;look:AvatarLook;active:boolean;onDistance:(distance:number)=>void;onImpact:()=>void;onCrash:(result:Crash)=>void;
}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const field=useRef<HTMLButtonElement>(null);
 const avatar=useRef<HTMLSpanElement>(null);
 const [hit,setHit]=useState(false);
 const report=useRef(onCrash);report.current=onCrash;
 const completed=useRef(false);
 const lastDistance=useRef(0);
 const sound=useRef({at:-1,id:''});
 const crashSound=useRef(false);
 const stopCrashSound=useRef<(()=>void)|undefined>(undefined);
 useLayoutEffect(()=>()=>stopCrashSound.current?.(),[]);
 useLayoutEffect(()=>{
  const element=canvas.current;
  const input=field.current;
  const actor=avatar.current;
  const context=element?.getContext('2d');
  if(!element||!input||!actor||!context)return;
  let scaleX=1,scaleY=1;
  const paint=()=>{
   drawRoad(context,road,art);
   const {hit:impact,move}=road;
   const jump=move?4*Math.sin(Math.min(1,move.elapsed/roadHopTime)*Math.PI):0;
   const x=((impact?.x??road.x)-Math.round(road.camera))*scaleX;
   const y=((impact?.y??crossingY)-jump-roadViewTop(road))*scaleY;
   actor.style.visibility=impact&&road.clock>=impact.squashAt?'hidden':'';
   actor.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-51%)`;
   actor.classList.toggle('arcade-avatar-moving',Boolean(move));
  };
  const resize=()=>{
   const width=input.clientWidth,height=input.clientHeight;
   if(!width||!height)return;
   const scale=Math.min(width/roadWidth,height/roadHeight);
   const viewWidth=Math.round(width/scale),viewHeight=Math.round(height/scale);
   const density=Math.min(2,Math.max(1,scale*window.devicePixelRatio));
   const rasterWidth=Math.round(viewWidth*density),rasterHeight=Math.round(viewHeight*density);
   if(element.width!==rasterWidth)element.width=rasterWidth;
   if(element.height!==rasterHeight)element.height=rasterHeight;
   context.setTransform(element.width/viewWidth,0,0,element.height/viewHeight,0,0);
   road.viewWidth=viewWidth;
   road.viewHeight=viewHeight;
   scaleX=width/viewWidth;scaleY=height/viewHeight;
   actor.style.width=`${27*scaleX}px`;
   actor.style.height=`${45*scaleY}px`;
   paint();
  };
  resize();
  const observer=new ResizeObserver(resize);
  observer.observe(input);
  if(!active||completed.current)return()=>observer.disconnect();
  if(!road.hit)input.focus({preventScroll:true});
  let frame=0,previous=0,telegramActive=!document.documentElement.hasAttribute('data-page-hidden');
  let foreground=!document.hidden&&telegramActive;
  function loop(now:number){
   if(!foreground){previous=0;return;}
   const delta=previous===0?0:(now-previous)/1000;
   previous=now;
   stepRoad(road,delta);
   paint();
   if(road.distance!==lastDistance.current){lastDistance.current=road.distance;onDistance(road.distance);}
   if(road.hit){
    if(!crashSound.current){
     crashSound.current=true;setHit(true);
     onImpact();
     stopCrashSound.current=roadTrafficSound(road.hit.vehicle.kind,true);
    }
    if(road.hit.age>=.9&&road.clock>=road.hit.passAt){
     completed.current=true;
     report.current({distance:road.distance,vehicle:road.hit.vehicle});
     return;
    }
   }else if(!isSoundMuted()&&road.time-sound.current.at>.32){
    const near=[road.lane,road.lane+1].flatMap(lane=>roadVehicles(road,lane,crossingY-16,crossingY+16))
     .find(v=>Math.abs(v.y-crossingY)<16&&v.id!==sound.current.id);
    if(near){sound.current={id:near.id,at:road.time};roadTrafficSound(near.kind);}
   }
   frame=requestAnimationFrame(loop);
  }
  function setForeground(value:boolean){
   foreground=value;previous=0;cancelAnimationFrame(frame);
   if(value&&!completed.current)frame=requestAnimationFrame(loop);
  }
  function visibility(){setForeground(!document.hidden&&telegramActive);}
  if(foreground)frame=requestAnimationFrame(loop);
  document.addEventListener('visibilitychange',visibility);
  const unsubscribe=onTelegramLifecycle(()=>{telegramActive=true;visibility();},()=>{telegramActive=false;visibility();});
  return()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);unsubscribe?.();};
 },[road,art,active,onDistance,onImpact]);
 return <button type="button" className="arcade-field" ref={field} disabled={hit||!active} aria-hidden={!active||undefined} aria-label="Шагнуть вперёд"
   onClick={()=>advanceRoad(road)} onKeyDown={event=>{if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault();}}>
   <canvas ref={canvas} width={roadWidth} height={roadHeight} aria-hidden="true"/>
   <span ref={avatar} className="arcade-avatar" aria-hidden="true">
    <PixelAvatar {...look} state={hit?'pain':'happy'} viewBox="17 -6 66 110"/>
   </span>
  </button>
}
