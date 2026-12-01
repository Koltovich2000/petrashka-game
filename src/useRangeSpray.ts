import {playWaterShot} from './rangeWaterSound';
import {useEffect,useRef,useState,type RefObject} from 'react';
import {isSoundMuted} from './sound';
import {onTelegramLifecycle} from './telegram';
import {rangeFloor} from './rangeContacts';

export type SprayImpact = {follow:()=>{x:number;y:number}|undefined;paint:()=>void};
type Point = {x:number;y:number};
type Drop = Point & {vx:number;vy:number;size:number;life:number;impactDelay?:number};
type Runoff = {follow:SprayImpact['follow'];age:number};

const gravity = 700;
const colors = ['#38b840','#82ee3b','#caff74'];
const neutralPointer = -1;
const touchAimOffset = 34;

export function useRangeSpray(stage:RefObject<HTMLDivElement|null>, hit:(x:number,y:number)=>SprayImpact|undefined, onEnd:()=>void, blocked:boolean){
 const [active,setActive]=useState(false);
 const sound=useRef<(()=>void)|undefined>(undefined);
 const shot=useRef<{duration:number;elapsed:()=>number}|null>(null);
 const canvas = useRef<HTMLCanvasElement>(null);
 const gun = useRef<HTMLDivElement>(null);
 const input = useRef<(Point & {id:number;side:number;touch:boolean})|null>(null);
 const lastPaint = useRef(-Infinity);
 const frame = useRef(0);
 const previousFrame = useRef(0);
 const shotTimer = useRef(0);
 const drops = useRef<Drop[]>([]);
 const runoff = useRef<Runoff[]>([]);
 const callbacks = useRef({hit,onEnd,blocked});
 callbacks.current = {hit,onEnd,blocked};

 function stop(id?:number){
  const current = input.current;
  if(!current || (id!==undefined&&current.id!==id))return;
  input.current = null;
  sound.current?.();
  sound.current=undefined;
  shot.current=null;
  setActive(false);
  if(gun.current)gun.current.hidden = true;
  if(current.id!==neutralPointer&&stage.current?.hasPointerCapture(current.id))stage.current.releasePointerCapture(current.id);
  callbacks.current.onEnd();
 }

 function stopAll(){
  stop();
  cancelAnimationFrame(frame.current);
  frame.current = 0;
  previousFrame.current = 0;
  drops.current = [];
  runoff.current = [];
  const surface = canvas.current;
  surface?.getContext('2d')?.clearRect(0,0,surface.width,surface.height);
 }

 useEffect(()=>{
  const onHidden=()=>{if(document.hidden)stopAll();};
  const soundChanged=()=>{if(isSoundMuted())stopAll();};
  window.addEventListener('petrashka-sound-change',soundChanged);
  window.addEventListener('blur',stopAll);
  document.addEventListener('visibilitychange',onHidden);
  const unsubscribe=onTelegramLifecycle(()=>{},stopAll);
  return ()=>{
   stopAll();
   window.removeEventListener('petrashka-sound-change',soundChanged);
   window.removeEventListener('blur',stopAll);
   document.removeEventListener('visibilitychange',onHidden);
   unsubscribe?.();
  };
 },[]);
 useEffect(()=>{if(blocked)stopAll();},[blocked]);

 function tick(now:number){
  frame.current = 0;
  const arena = stage.current, surface = canvas.current;
  const ctx = surface?.getContext('2d');
  if(!arena||!surface||!ctx||callbacks.current.blocked){stopAll();return;}
  const width = arena.clientWidth,height = arena.clientHeight;
  if(!width||!height){stopAll();return;}
  const scale = Math.min(window.devicePixelRatio || 1,2);
  const pixelsX = Math.round(width*scale),pixelsY = Math.round(height*scale);
  if(surface.width!==pixelsX||surface.height!==pixelsY){surface.width=pixelsX;surface.height=pixelsY;}
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,width,height);

  const dt = previousFrame.current ? Math.min(.04,(now-previousFrame.current)/1_000) : .016;
  previousFrame.current = now;
  const rect = arena.getBoundingClientRect();
  const left = rect.left + arena.clientLeft, top = rect.top + arena.clientTop;
  let aim = input.current;
  const remaining=shot.current?shot.current.duration-shot.current.elapsed():0;
  if(aim&&shot.current&&remaining<=0){
   stop();
   drops.current=drops.current.filter(drop=>drop.impactDelay===undefined);
   aim=null;
  }
  const pressure=Math.min(1,Math.max(0,remaining/2));
  if(aim&&shot.current){
   const y=aim.y-top;
   const target = {x:aim.x-left,y:aim.touch?Math.max(0,y-touchAimOffset):y};
   const from = {x:width*(aim.side<0?.84:.16),y:rangeFloor(height)-12};
   const flight = Math.max(.07,Math.hypot(target.x-from.x,target.y-from.y)/850);
   // Lower pressure makes the jet shorter and lets gravity pull it down.
   const velocityScale=.18+.82*pressure;
   const vx = (target.x-from.x)/flight,vy = (target.y-from.y)/flight - gravity*flight/2;
   const angle = Math.atan2(vy,vx);
   if(gun.current){
    gun.current.hidden = false;
    gun.current.style.transform = `translate(${from.x}px,${from.y}px) rotate(${angle}rad) scaleY(${vx<0?-1:1})`;
   }
   shotTimer.current -= dt;
   while(shotTimer.current<=0){
    shotTimer.current += .014/Math.max(.12,pressure);
    drops.current.push({...from,vx:vx*velocityScale+(Math.random()-.5)*32,vy:vy*velocityScale+(Math.random()-.5)*45,size:(2+Math.random()*2.4)*Math.max(.2,pressure),life:1.0,impactDelay:Math.max(0,flight-.011)});
   }
  }

  const floor = rangeFloor(height);
  const newDrops: Drop[] = [];
  function splash(x:number,y:number,velocity:number){
   for(let index=0;index<3;index++){
    newDrops.push({x,y,vx:-velocity*.06+(Math.random()-.5)*145,vy:-20-Math.random()*105,size:2+Math.random()*2,life:.55});
   }
  }
  runoff.current = runoff.current.filter(flow=>{
   const point = flow.follow();
   if(!point)return false;
   flow.age+=dt;
   const length = Math.min(18,flow.age*29);
   ctx.fillStyle = '#51d63e';
   ctx.fillRect(Math.round(point.x),Math.round(point.y),2,length);
   if(flow.age<.56)return true;
   newDrops.push({x:point.x,y:point.y+length,vx:(Math.random()-.5)*30,vy:78,size:3.5,life:.72});
   return false;
  });
  drops.current = drops.current.filter((drop,index)=>{
   drop.life-=dt;
   if(drop.life<=0)return false;
   const previousX=drop.x,previousY=drop.y;
   drop.x+=drop.vx*dt;
   drop.y+=(drop.vy+gravity*dt*.5)*dt;
   drop.vy+=gravity*dt;
   const spraying = drop.impactDelay!==undefined;
   if(drop.impactDelay!==undefined){
    const delay=drop.impactDelay;
    drop.impactDelay-=dt;
    // The nozzle is in front of the avatar. The stream reaches the avatar's
    // plane at the aim point, so aiming high does not strike the shirt first.

    const steps = Math.ceil(Math.hypot(drop.x-previousX,drop.y-previousY)/7);
    for(let step=1;step<=steps;step++){
     const fraction=step/steps;
     if(fraction*dt<delay)continue;
     const x=previousX+(drop.x-previousX)*fraction,y=previousY+(drop.y-previousY)*fraction;
     const impact = callbacks.current.hit(left+x,top+y);
     if(!impact)continue;
     if(now-lastPaint.current>=85){
      lastPaint.current=now;
      impact.paint();
      splash(x,y,drop.vx);
      runoff.current.push({follow:impact.follow,age:0});
     }
     return false;
    }
   }
   if(drop.y>=floor&&drop.vy>0&&drop.x>=0&&drop.x<=width){
    if(spraying)splash(drop.x,floor,drop.vx);
    return false;
   }
   if(drop.x<0||drop.x>width||drop.y< -20||drop.y>height)return false;
   ctx.fillStyle = colors[index%colors.length];
   if(spraying){
    ctx.lineWidth=drop.size*.82;
    ctx.strokeStyle=ctx.fillStyle;
    ctx.beginPath();
    ctx.moveTo(drop.x-drop.vx*.011,drop.y-drop.vy*.011);
    ctx.lineTo(drop.x,drop.y);
    ctx.stroke();
   }
   ctx.fillRect(Math.round(drop.x),Math.round(drop.y),drop.size,drop.size);
   return true;
  });
  drops.current.push(...newDrops);
  if(input.current||drops.current.length||runoff.current.length)frame.current=requestAnimationFrame(tick);
  else{
   ctx.clearRect(0,0,width,height);
   previousFrame.current=0;
   callbacks.current.onEnd(); // Drops already in the air can paint after release.
  }
 }

 function start(id:number,x:number,y:number,pointerType?:string){
  const arena=stage.current;
  if(!arena||input.current||blocked||document.hidden)return false;
  const rect=arena.getBoundingClientRect();
  input.current={id,x,y,side:x<rect.left+rect.width*.76?-1:1,touch:pointerType==='touch'};
  shotTimer.current=0;
  sound.current=playWaterShot((duration,elapsed)=>{
   if(!input.current)return;
   shot.current={duration,elapsed};
   setActive(true);
  });
  if(!frame.current)frame.current=requestAnimationFrame(tick);
  return true;
 }

 function move(id:number,x:number,y:number){
  if(input.current?.id===id){input.current.x=x;input.current.y=y;}
 }

 function startKeyboard(x:number,y:number){start(neutralPointer,x,y);}
 function stopKeyboard(){stop(neutralPointer);}
 return {canvas,gun,active,start,move,stop,startKeyboard,stopKeyboard};
}
