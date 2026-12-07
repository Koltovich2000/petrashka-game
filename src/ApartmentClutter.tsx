import {memo,useLayoutEffect,useState,type CSSProperties,type RefObject} from 'react';
import {allSweepZones,apartmentRoaches,clearedBySweep} from './apartment';
import {locationIds,type Location} from './activities';
import sock from './assets/apartment/sock.png';
import chips from './assets/apartment/chips.png';
import soda from './assets/apartment/soda.png';
import roach from './assets/apartment/roach.png';
import {placeFloorClutter,type FloorClutterGeometry} from './floorClutterLayout';
import type {GroundRect} from './dogNavigation';
import './apartment.css';

const dustCount=[0,3,7,8,9,10,11,12];
const dust=[
 [14,39,42],[80,68,34],[58,26,38],[10,79,31],[34,49,46],[89,43,30],
 [73,20,37],[57,76,45],[28,22,32],[86,88,41],[42,85,32],[72,53,39],
] as const;
const debris=[
 [3,sock,18,64,33,-28],[3,sock,78,39,27,17],
 [4,chips,30,34,41,20],[4,soda,85,72,33,-27],[4,chips,60,78,34,-23],
 [5,soda,14,24,29,34],[6,sock,64,34,32,8],[6,chips,92,32,34,42],
 [7,sock,34,81,32,33],[7,soda,72,62,38,38],[7,chips,13,87,34,-36],[7,soda,47,45,34,-12],
] as const;
const roachSpots=[[13,50],[83,59],[35,80],[69,32],[21,26],[88,20],[76,85],[43,23]] as const;
const roachTravel=17;

type Squash=(index:number,day:number)=>Promise<boolean>;
function Roach({x,y,index,day,travel,squashed,onSquash}:{x:number;y:number;index:number;day:number;travel:number;squashed:boolean;onSquash?:Squash}){
 const [pressing,setPressing]=useState(false);
 const [finished,setFinished]=useState(false);
 async function press(){
  if(pressing||squashed||!onSquash)return;
  setPressing(true);
  if(!await onSquash(index,day)){setPressing(false);setFinished(false);}
 }
 if(squashed&&(!pressing||finished))return null;
 return <button type="button" className="apartment-roach" aria-label={`Раздавить таракана ${index+1}`} disabled={pressing||!onSquash}
  style={{left:`${x}%`,top:`${y}%`,'--roach-x':`${x<50?travel:-travel}px`,'--roach-angle':`${x<50?76:-104}deg`,
   '--roach-duration':`${2.8+index*.24}s`,'--roach-delay':`${-index*.71}s`} as CSSProperties}
  data-squashing={pressing||undefined} onClick={()=>void press()}>
  <img src={roach} alt="" draggable={false} onAnimationEnd={()=>setFinished(true)}/>
 </button>;
}

export function useFloorClutterGeometry(stage:RefObject<HTMLElement|null>,active:boolean,location:Location,furnitureKey:string){
 const [layout,setLayout]=useState<{location:Location;geometry:FloorClutterGeometry}>();
 useLayoutEffect(()=>{
  const scene=stage.current;
  if(!active||!scene)return;
  const navigation=scene.querySelector('.locations');
  const avatar=scene.querySelector<HTMLElement>('.actor-position');
  const furniture=Array.from(scene.querySelectorAll('[data-dog-obstacle],.object-bed,.object-computer,.object-bath,.object-toilet,.object-door'),
   node=>node.querySelector('.furniture-art')??node);
  const floorProps=Array.from(scene.querySelectorAll('.placed-furniture,.secret-pig'),
   node=>node.querySelector('.furniture-art')??node);
  let signature='';
  function measure(){
   const rect=scene!.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   const bottom=(navigation?.getBoundingClientRect().top??rect.bottom)-rect.top;
   const boxes=(nodes:Element[])=>nodes.flatMap(node=>{
    const box=node.getBoundingClientRect();
    return box.width&&box.height?[{left:(box.left-rect.left)/rect.width,right:(box.right-rect.left)/rect.width,
     top:(box.top-rect.top)/rect.height,bottom:(box.bottom-rect.top)/rect.height}]:[];
   });
   // Use the standing layout box so walking and dragging never move the litter.
   const actorWidth=avatar?.offsetWidth??0,actorHeight=avatar?.offsetHeight??0;
   const character=avatar&&actorWidth&&actorHeight?{
    left:(avatar.offsetLeft-actorWidth*.28)/rect.width,right:(avatar.offsetLeft+actorWidth*.28)/rect.width,
    top:(avatar.offsetTop+actorHeight*.04)/rect.height,bottom:(avatar.offsetTop+actorHeight*.98)/rect.height,
   }:undefined;
   const next={width:rect.width,height:rect.height,bottom,obstacles:boxes(furniture),floorItems:boxes(floorProps),avatar:character};
   const key=JSON.stringify(next);
   if(signature!==key){signature=key;setLayout({location,geometry:next});}
  }
  measure();
  const observer=new ResizeObserver(measure);
  observer.observe(scene);
  if(navigation)observer.observe(navigation);
  if(avatar)observer.observe(avatar);
  for(const node of [...furniture,...floorProps])observer.observe(node);
  return()=>observer.disconnect();
 },[stage,active,location,furnitureKey]);
 return layout?.location===location?layout.geometry:undefined;
}

export const ApartmentClutter=memo(function ApartmentClutter({location,level,day,mask,cleared,geometry,onSquash}:{
 location:Location;level:number;day:number;mask:number;cleared:number;geometry?:FloorClutterGeometry;onSquash?:Squash;
}){
 if(!level||cleared===allSweepZones||!geometry)return null;
 const locationIndex=locationIds.indexOf(location);
 const reserved=geometry.avatar?[geometry.avatar]:[];
 const occupied:GroundRect[]=[];
 const position=(x:number,y:number,halfWidth:number,halfHeight:number)=>{
  const xPercent=locationIndex%2===0?x:100-x,depth=y+(locationIndex>=2?5:0);
  const point=placeFloorClutter(location,geometry,xPercent,depth,halfWidth,halfHeight,[...reserved,...occupied])
   ??placeFloorClutter(location,geometry,xPercent,depth,halfWidth,halfHeight,reserved);
  if(point){
   const dx=halfWidth*.65/geometry.width,dy=halfHeight*.65/geometry.height;
   occupied.push({left:point.x/100-dx,right:point.x/100+dx,top:point.y/100-dy,bottom:point.y/100+dy});
  }
  return point;
 };
 const visible=(point:{x:number;y:number}|undefined)=>point&&!clearedBySweep(point.x,cleared)?point:undefined;
 return <div className="apartment-clutter" data-dirt={level}>
  {dust.slice(0,dustCount[level]).map(([x,y,size],i)=>{
   const point=visible(position(x,y,size/2+2,9+size*.1));
   return point&&<i key={i} className="apartment-dust" aria-hidden="true" style={{left:`${point.x}%`,top:`${point.y}%`,width:size}}/>;
  })}
  {debris.map(([stage,art,x,y,size,angle],i)=>{
   if(stage>level)return null;
   const halfSize=Math.min(size,geometry.width*.12)/2;
   const radians=Math.abs(angle)*Math.PI/180;
   const cos=Math.cos(radians),sin=Math.sin(radians);
   // The sprite is flatter on the floor, then rotated around its center.
   const point=visible(position(x,y,halfSize*(cos+.8*sin),halfSize*(sin+.8*cos)));
   return point&&<img key={i} className="apartment-debris" src={art} alt="" draggable={false}
    style={{left:`${point.x}%`,top:`${point.y}%`,width:size,rotate:`${angle}deg`}}/>;
  })}
  {roachSpots.slice(0,apartmentRoaches[level]).map(([x,y],index)=>{
   const roaming=position(x,y,17+roachTravel,22);
   const point=visible(roaming??position(x,y,16,16));
   return point&&<Roach key={`${location}:${day}:${index}`} x={point.x} y={point.y} index={index} day={day} travel={roaming?roachTravel:0}
    squashed={Boolean(mask&(1<<index))} onSquash={onSquash}/>;
  })}
 </div>;
});
