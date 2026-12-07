import {memo,useEffect,useLayoutEffect,useRef,useState,type ComponentProps} from 'react';
import {computerRunEnergy,type ComputerSession} from './activities';
import {GameIcon} from './GameIcon';
import {ErrorNotice} from './ErrorNotice';
import {PixelAvatar} from './PixelAvatar';
import {PixelIcon} from './PixelIcon';
import {RoadRanking,type RoadRankingLoader} from './RoadRanking';
import {roadWeeklyRule} from './roadWeek';
import trafficSpriteUrl from './assets/crazy-road-traffic.webp';
import flattenedSpriteUrl from './assets/crazy-road-flattened.webp';
import {crossingY,hopRoad,newRoad,roadHeight,roadHopTime,roadVehicles,roadWidth,stepRoad,type Road,type RoadVehicle} from './crazyRoad';
import {createRoadRenderer,roadViewTop,type RoadArt} from './crazyRoadArt';
import {prepareRoadCrashSound,roadTrafficSound} from './crazyRoadSound';
import {isSoundMuted} from './sound';
import {enterTelegramFullscreen,onTelegramLifecycle} from './telegram';
import {useRoadMusic} from './useRoadMusic';
import {lightweightEffects} from './performance';
import './computer-arcade.css';

export type ComputerAction='computerStart'|'computerFinish'|'computerAbort';
export type ArcadeCommand=(kind:ComputerAction,id:string,attempt:number,distance?:number)=>Promise<boolean>;
type Crash={distance:number;vehicle:RoadVehicle};
type LocalRun={attempt:number;road:Road;crash:Crash|null;finished:boolean};
type AvatarLook=Pick<ComponentProps<typeof PixelAvatar>,'outfit'|'wetness'|'hygiene'>;
const RoadAvatar=memo(PixelAvatar);
const attemptCost=<span className="stat-inline" role="img" aria-label={`−${computerRunEnergy} энергии`}><PixelIcon kind="energy"/>−{computerRunEnergy}</span>;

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
let roadArtTask:Promise<RoadArt>|undefined;
function prepareRoadArt(){
 return roadArtTask??=Promise.all([loadSprite(trafficSpriteUrl),loadSprite(flattenedSpriteUrl)])
  .then(([traffic,splat])=>({traffic,splat}))
  .catch(error=>{roadArtTask=undefined;throw error;});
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
 useEffect(()=>{
  if(window.matchMedia('(pointer: coarse) and (orientation: portrait) and (max-width: 599px)').matches){
   return enterTelegramFullscreen();
  }
 },[]);
 useEffect(()=>{
  let mounted=true;
  void prepareRoadArt().then(images=>{
   if(mounted)setArt(images);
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
   <div className="arcade-banner">
    <div className="arcade-banner-leaves" aria-hidden="true"/>
    <div className="arcade-garland" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
    <div className="arcade-banner-stars" aria-hidden="true"><span>✦</span><span>✧</span><span>✦</span></div>
    <div className="arcade-banner-row">
     <button type="button" className="arcade-exit" disabled={waiting||blocked}
      onClick={()=>void request(onClose,'Не удалось выйти. Попробуй ещё раз.')} aria-label="Выйти в комнату">✕</button>
     <h1 id="arcade-title">Безумная дорога</h1>
     <div className="arcade-record"><span><GameIcon name="crown"/>Рекорд</span><strong>{best}</strong></div>
     <button type="button" className="arcade-ranking-button" aria-label="Рейтинг" title="Рейтинг"
      disabled={blocked} onClick={()=>setRankingOpen(true)}>•••</button>
    </div>
   </div>
   <div className="arcade-score"><span>Полосы</span><strong>{distance}</strong></div>
  </header>
  {(!run||run.crash)&&<div className="arcade-actions">
   {!run&&<>
    <p>{roadWeeklyRule}</p>
    {session.running
     ?<button type="button" disabled={waiting||blocked} onClick={()=>void submit('computerAbort',session.attempt)}>Закрыть прошлую попытку</button>
     :<button type="button" className="gold-button" disabled={!canStart} onClick={()=>void start()}>{waiting?'Запускаем…':<>Играть · {attemptCost}</>}</button>}
   </>}
   {run?.crash&&<>
    <strong className="arcade-crash">{run.crash.vehicle.kind.name}!</strong>
    {run.finished
     ?<button type="button" className="gold-button" disabled={!canRetry} onClick={()=>void start()}>{waiting?'Запускаем…':<>Ещё раз · {attemptCost}</>}</button>
     :<button type="button" disabled={waiting||blocked} onClick={()=>void finish(run.attempt,run.crash!.distance)}>{waiting?'Сохраняем…':'Сохранить результат'}</button>}
   </>}
   {needsEnergy&&<p className="arcade-feedback">Для новой попытки нужно {computerRunEnergy} энергии.</p>}
  </div>}
  <ErrorNotice message={message||(artError?'Не удалось загрузить спрайты. Открой игру снова.':'')}/>
  {rankingOpen&&<RoadRanking playerName={playerName} load={loadRanking} onClose={()=>setRankingOpen(false)}/>}
 </main>;
}

function RoadStage({road,art,look,active,onDistance,onImpact,onCrash}:{
 road:Road;art:RoadArt|null;look:AvatarLook;active:boolean;onDistance:(distance:number)=>void;onImpact:()=>void;onCrash:(result:Crash)=>void;
}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const field=useRef<HTMLDivElement>(null);
 const forward=useRef<HTMLButtonElement>(null);
 const avatar=useRef<HTMLSpanElement>(null);
 const [hit,setHit]=useState(false);
 const report=useRef(onCrash);report.current=onCrash;
 const completed=useRef(false);
 const lastDistance=useRef(0);
 const sound=useRef({nextCheck:0,id:''});
 const crashSound=useRef(false);
 const stopCrashSound=useRef<(()=>void)|undefined>(undefined);
 useLayoutEffect(()=>()=>stopCrashSound.current?.(),[]);
 useLayoutEffect(()=>{
  const element=canvas.current;
  const viewport=field.current;
  const actor=avatar.current;
  const context=element?.getContext('2d',{alpha:false});
  if(!element||!viewport||!actor||!context)return;
  const drawRoad=createRoadRenderer(context);
  const maxDensity=lightweightEffects||window.matchMedia('(pointer: coarse)').matches?1:1.5;
  const frameInterval=1000/(lightweightEffects?30:60);
  let scaleX=1,scaleY=1;
  let lastX=NaN,lastY=NaN,hidden=false,moving=false;
  const paint=()=>{
   drawRoad(road,art);
   const {hit:impact,move}=road;
   const jump=move?4*Math.sin(Math.min(1,move.elapsed/roadHopTime)*Math.PI):0;
   const x=((impact?.x??road.x)-Math.round(road.camera))*scaleX;
   const y=((impact?.y??crossingY)-jump-roadViewTop(road))*scaleY;
   const hide=Boolean(impact&&road.time>=impact.squashAt);
   if(hide!==hidden){actor.style.visibility=hide?'hidden':'';hidden=hide;}
   if(x!==lastX||y!==lastY){
    actor.style.transform=`translate3d(${x}px,${y}px,0) translate(-50%,-51%)`;
    lastX=x;lastY=y;
   }
   if(Boolean(move)!==moving){
    moving=Boolean(move);actor.classList.toggle('arcade-avatar-moving',moving);
   }
  };
  const resize=()=>{
   const width=viewport.clientWidth,height=viewport.clientHeight;
   if(!width||!height)return;
   const scale=width/roadWidth;
   const viewWidth=roadWidth,viewHeight=Math.round(height/scale);
   const density=Math.min(maxDensity,Math.max(1,scale*window.devicePixelRatio));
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
  observer.observe(viewport);
  if(!active||completed.current)return()=>observer.disconnect();
  if(!road.hit)forward.current?.focus({preventScroll:true});
  let frame=0,previous=0,nextPaint=0,telegramActive=!document.documentElement.hasAttribute('data-page-hidden');
  let foreground=!document.hidden&&telegramActive;
  function loop(now:number){
   if(!foreground)return;
   if(now+1<nextPaint){frame=requestAnimationFrame(loop);return;}
   nextPaint=Math.max(now,(nextPaint||now)+frameInterval);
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
    if(road.hit.age>=.9&&road.time>=road.hit.passAt){
     completed.current=true;
     report.current({distance:road.distance,vehicle:road.hit.vehicle});
     return;
    }
   }else if(road.time>=sound.current.nextCheck){
    sound.current.nextCheck=road.time+.08;
    if(!isSoundMuted()){
     for(let lane=Math.max(1,road.lane-1);lane<=road.lane+1;lane++){
      const near=roadVehicles(road,lane,crossingY,crossingY)
       .find(vehicle=>Math.abs(vehicle.y-crossingY)<16&&vehicle.id!==sound.current.id);
      if(near){sound.current={id:near.id,nextCheck:road.time+.32};roadTrafficSound(near.kind);break;}
     }
    }
   }
   frame=requestAnimationFrame(loop);
  }
  function setForeground(value:boolean){
   foreground=value;previous=0;nextPaint=0;cancelAnimationFrame(frame);
   if(value&&!completed.current)frame=requestAnimationFrame(loop);
  }
  function visibility(){setForeground(!document.hidden&&telegramActive);}
  if(foreground)frame=requestAnimationFrame(loop);
  document.addEventListener('visibilitychange',visibility);
  const unsubscribe=onTelegramLifecycle(()=>{telegramActive=true;visibility();},()=>{telegramActive=false;visibility();});
  return()=>{observer.disconnect();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);unsubscribe?.();};
 },[road,art,active,onDistance,onImpact]);
 return <div className="arcade-stage" aria-hidden={!active||undefined} onKeyDown={event=>{
  if(event.key==='ArrowLeft'||event.key==='ArrowRight'){
   event.preventDefault();
   if(active&&!hit&&!event.repeat)hopRoad(road,event.key==='ArrowRight'?1:-1);
  }else if(event.repeat&&(event.key==='Enter'||event.key===' '))event.preventDefault();
 }}>
   <div className="arcade-field" ref={field}>
    <canvas ref={canvas} width={roadWidth} height={roadHeight} aria-hidden="true"/>
    <span ref={avatar} className="arcade-avatar" aria-hidden="true">
     <RoadAvatar {...look} state={hit?'pain':'happy'} viewBox="17 -6 66 110"/>
    </span>
   </div>
   <div className="arcade-input">
    <button type="button" disabled={hit||!active} aria-label="Прыгнуть назад" onClick={()=>hopRoad(road,-1)}>
     <span className="arcade-direction" aria-hidden="true">←</span>
    </button>
    <button type="button" ref={forward} disabled={hit||!active} aria-label="Прыгнуть вперёд" onClick={()=>hopRoad(road,1)}>
     <span className="arcade-direction" aria-hidden="true">→</span>
    </button>
   </div>
  </div>
}
