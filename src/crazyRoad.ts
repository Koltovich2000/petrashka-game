import {roadHopTime} from './activities';
export {roadHopTime} from './activities';

export const laneWidth=46,roadWidth=laneWidth*6,roadHeight=236;
export const crossingY=roadHeight/2;
export const roadSplatWidth=66;
const sectionSize=5,playerRadius=7;
type Direction=1|-1;

export const traffic=[
 {id:'chicken',name:'Бегущая курица',width:32,length:39,speed:68},
 {id:'sausage',name:'Хот-дог на колёсах',width:32,length:50,speed:47},
 {id:'bin',name:'Мусорный бак на колёсах',width:32,length:42,speed:52},
 {id:'poop',name:'Какашка на колёсах',width:32,length:37,speed:61},
] as const;
export type VehicleKind=typeof traffic[number];
type Lane={kind:VehicleKind;direction:Direction;speed:number;period:number;openingAt:number;clearFor:number;passages:number[];color:number};
export type RoadVehicle={kind:VehicleKind;x:number;y:number;id:string;direction:Direction};
type Hit={vehicle:RoadVehicle;age:number;x:number;y:number;squashAt:number;passAt:number};
type Move={from:number;to:number;elapsed:number};
export type Road={
 seed:number;lanes:Map<number,Lane>;lane:number;x:number;camera:number;time:number;
 viewWidth:number;viewHeight:number;move:Move|null;queued:Direction|null;distance:number;hit:Hit|null;
};

export function roadDifficulty(distance:number){
 if(distance<=8)return distance/100;
 if(distance<=32)return .08+(distance-8)*(.52/24);
 return Math.min(1,.60+(distance-32)/100);
}
export const laneCenter=(lane:number)=>(lane+.5)*laneWidth;
export const isRoadRefuge=(lane:number)=>lane%sectionSize===0;
const roadDistance=(lane:number)=>lane-Math.floor(lane/sectionSize);
export function newRoad(seed:number):Road{
 return {seed,lanes:new Map(),lane:0,x:laneCenter(0),camera:0,time:0,
  viewWidth:roadWidth,viewHeight:roadHeight,move:null,queued:null,distance:0,hit:null};
}

function randomLane(seed:number,index:number,salt:number){
 let bits=Math.imul(index+salt,0x9e3779b1)^seed;
 bits=Math.imul(bits^(bits>>>16),0x21f0aaad);
 bits=Math.imul(bits^(bits>>>15),0x735a2d97);
 return ((bits^(bits>>>15))>>>0)/4294967296;
}

export function roadLane(road:Road,index:number):Lane{
 let lane=road.lanes.get(index);
 if(lane)return lane;
 const random=(salt:number)=>randomLane(road.seed,index,salt);
 const section=Math.floor(index/sectionSize);
 const level=roadDifficulty(roadDistance(section*sectionSize));
 const lineup=traffic.map((kind,slot)=>({kind,order:randomLane(road.seed,section*traffic.length+slot,29)}));
 lineup.sort((a,b)=>a.order-b.order);
 const slot=index%sectionSize-1;
 const kind=lineup[Math.max(0,slot)].kind;
 const speed=kind.speed*(.90+.18*random(83)+.72*level);
 const period=7.5-1.3*level+randomLane(road.seed,section,163)*.7;
 const sectionStart=section===0?-.38:randomLane(road.seed,section,197)*period;
 const stagger=.43+.07*randomLane(road.seed,section,227);
 const openingAt=sectionStart+slot*stagger+(random(101)-.5)*.14;
 const clearFor=2.95-.40*level;

 // Openings progress across the four lanes. Neighbors overlap long enough to
 // hop forward or retreat, while cars elsewhere keep moving at their own speed.
 const clearance=(kind.length/2+playerRadius+2)/speed;
 const first=clearFor+clearance;
 const headway=2*clearance+.72-.28*level;
 const room=period-clearance-first;
 const count=Math.min(1+Math.floor(room/headway),2+Math.floor(1.75*level+.70*random(47)));
 const slack=room-(count-1)*headway;
 const passages=Array.from({length:count},(_,i)=>first+i*headway+slack*(i+.2+.6*random(173+i))/count);
 const direction=(slot+(randomLane(road.seed,section,59)<.5?0:1))%2===0?1:-1;
 lane={kind,direction,speed,period,openingAt,clearFor,passages,color:Math.floor(random(137)*3)};
 road.lanes.set(index,lane);
 return lane;
}

export function visitRoadVehicles(road:Road,index:number,top:number,bottom:number,
 visit:(kind:VehicleKind,x:number,y:number,direction:Direction,cycle:number,passage:number)=>boolean|void){
 if(index<1||isRoadRefuge(index))return;
 const {kind,speed,direction,period,openingAt,passages}=roadLane(road,index);
 const localTime=road.time-openingAt,x=laneCenter(index);
 const start=(top-crossingY)*direction,end=(bottom-crossingY)*direction;
 const pad=kind.length/2+12;
 const earliest=localTime-(Math.max(start,end)+pad)/speed;
 const latest=localTime-(Math.min(start,end)-pad)/speed;
 for(let cycle=Math.floor(earliest/period);cycle<=Math.floor(latest/period);cycle++){
  for(let i=0;i<passages.length;i++){
   const at=cycle*period+passages[i];
   if(at<earliest||at>latest)continue;
   const y=crossingY+(localTime-at)*speed*direction;
   if(visit(kind,x,y,direction,cycle,i))return;
  }
 }
}

export function roadVehicles(road:Road,index:number,top=0,bottom=roadHeight):RoadVehicle[]{
 const vehicles:RoadVehicle[]=[];
 visitRoadVehicles(road,index,top,bottom,(kind,x,y,direction,cycle,passage)=>{
  vehicles.push({kind,x,y,id:index+':'+cycle+':'+passage,direction});
 });
 return vehicles;
}

export function hopRoad(road:Road,direction:Direction){
 if(road.hit)return;
 if(road.move){road.queued=direction;return;}
 const to=road.lane+direction;
 if(to>=0)road.move={from:road.lane,to,elapsed:0};
}

function hitAt(road:Road,x:number,y:number){
 const lane=Math.floor(x/laneWidth);
 let hit:RoadVehicle|undefined;
 visitRoadVehicles(road,lane,y,y,(kind,center,vehicleY,direction,cycle,passage)=>{
  if(!(Math.abs(center-x)<kind.width/2+playerRadius-2&&Math.abs(vehicleY-y)<kind.length/2+playerRadius-2))return;
  hit={kind,x:center,y:vehicleY,id:lane+':'+cycle+':'+passage,direction};
  return true;
 });
 return hit;
}

function stepTraffic(road:Road,dt:number){
 road.time+=dt;
 if(road.hit){road.hit.age+=dt;return;}
 const move=road.move;
 if(move){
  move.elapsed+=dt;
  const progress=Math.min(1,move.elapsed/roadHopTime);
  const eased=progress*progress*(3-2*progress);
  road.x=laneCenter(move.from+(move.to-move.from)*eased);
 }
 const vehicle=hitAt(road,road.x,crossingY);
 if(vehicle){
  const {speed}=roadLane(road,Math.floor(vehicle.x/laneWidth));
  const atCenter=road.time+(crossingY-vehicle.y)*vehicle.direction/speed;
  const squashAt=Math.max(road.time,atCenter);
  const passAt=Math.max(squashAt,atCenter+(vehicle.kind.length/2+roadSplatWidth/2)/speed);
  road.hit={vehicle,age:0,x:road.x,y:crossingY,squashAt,passAt};
  road.move=null;road.queued=null;
 }else if(move&&move.elapsed>=roadHopTime){
  road.lane=move.to;
  road.distance=Math.max(road.distance,roadDistance(road.lane));
  road.move=null;
  const queued=road.queued;road.queued=null;
  if(queued!==null)hopRoad(road,queued);
 }
}

export function stepRoad(road:Road,elapsed:number){
 const dt=Math.min(.1,Math.max(0,elapsed));
 const steps=Math.max(1,Math.ceil(dt*120));
 for(let i=0;i<steps;i++)stepTraffic(road,dt/steps);
 const cameraTarget=Math.max(0,road.x-road.viewWidth/2);
 road.camera+=(cameraTarget-road.camera)*(1-Math.exp(-dt*9));
 const first=Math.max(0,Math.floor(road.camera/laneWidth)-2);
 const last=Math.ceil((road.camera+road.viewWidth)/laneWidth)+2;
 for(const index of road.lanes.keys())if(index<first||index>last)road.lanes.delete(index);
}
