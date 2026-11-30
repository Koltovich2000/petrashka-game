export const laneWidth=46,roadWidth=laneWidth*6,roadHeight=236;
export const crossingY=roadHeight/2;
export const roadHopTime=.115;
export const roadSplatWidth=66;
const sectionSize=5,playerRadius=7;

export const traffic=[
 {id:'chicken',name:'Бегущая курица',width:32,length:39,speed:68},
 {id:'sausage',name:'Хот-дог на колёсах',width:32,length:50,speed:47},
 {id:'bin',name:'Мусорный бак на колёсах',width:32,length:42,speed:52},
 {id:'poop',name:'Какашка на колёсах',width:32,length:37,speed:61},
] as const;
export type VehicleKind=typeof traffic[number];
type SectionTiming={period:number;phase:number;clearFor:number};
type Lane={kind:VehicleKind;direction:1|-1;speed:number;timing:SectionTiming;passages:number[];color:number};
export type RoadVehicle={kind:VehicleKind;x:number;y:number;id:string;direction:1|-1};
type Hit={vehicle:RoadVehicle;age:number;x:number;y:number;squashAt:number;passAt:number};
type Move={from:number;to:number;elapsed:number};
export type Road={
 seed:number;lanes:Map<number,Lane>;lane:number;x:number;camera:number;time:number;clock:number;
 viewWidth:number;viewHeight:number;move:Move|null;queued:boolean;distance:number;hit:Hit|null;
};

export const roadDifficulty=(distance:number)=>Math.min(1,distance/100);
export const laneCenter=(lane:number)=>(lane+.5)*laneWidth;
export const isRoadRefuge=(lane:number)=>lane%sectionSize===0;
const roadDistance=(lane:number)=>lane-Math.floor(lane/sectionSize);
export function newRoad(seed:number):Road{
 return {seed,lanes:new Map(),lane:0,x:laneCenter(0),camera:0,time:0,clock:0,
  viewWidth:roadWidth,viewHeight:roadHeight,move:null,queued:false,distance:0,hit:null};
}

function randomLane(seed:number,index:number,salt:number){
 let bits=Math.imul(index+salt,0x9e3779b1)^seed;
 bits=Math.imul(bits^(bits>>>16),0x21f0aaad);
 bits=Math.imul(bits^(bits>>>15),0x735a2d97);
 return ((bits^(bits>>>15))>>>0)/4294967296;
}

function sectionTiming(seed:number,index:number):SectionTiming{
 const section=Math.floor(index/sectionSize);
 const level=roadDifficulty(roadDistance(section*sectionSize));
 // Four lanes and the step onto the next island fit in this window, even at maximum speed.
 const clearFor=3.5+1.3*level;
 const period=clearFor+3.5+3*level;
 return {period,clearFor,phase:section===0?.2:randomLane(seed,section,197)*period};
}

export function roadGapOpen(road:Road,index:number){
 const {period,phase,clearFor}=sectionTiming(road.seed,index);
 return (road.clock+phase)%period<clearFor;
}

export function roadLane(road:Road,index:number):Lane{
 let lane=road.lanes.get(index);
 if(lane)return lane;
 const random=(salt:number)=>randomLane(road.seed,index,salt);
 const level=roadDifficulty(roadDistance(index)),section=Math.floor(index/sectionSize);
 const lineup=traffic.map((kind,slot)=>({kind,order:randomLane(road.seed,section*traffic.length+slot,29)}));
 lineup.sort((a,b)=>a.order-b.order);
 const kind=lineup[Math.max(0,index%sectionSize-1)].kind;
 const speed=kind.speed*(.85+.36*random(83));
 const timing=sectionTiming(road.seed,index);
 // Schedule each vehicle's center far enough from the shared gap to leave its entire hitbox clear.
 const clearance=(kind.length/2+playerRadius)/speed;
 const first=timing.clearFor+clearance;
 const headway=(kind.length+26)/speed;
 const room=timing.period-clearance-first;
 const count=Math.min(1+Math.floor(room/headway),1+Math.floor(3*level+1.45*random(47)));
 const slack=room-(count-1)*headway;
 const passages=Array.from({length:count},(_,i)=>first+i*headway+slack*(i+random(173+i))/count);
 lane={kind,direction:random(59)<.5?1:-1,speed,timing,passages,color:Math.floor(random(137)*3)};
 road.lanes.set(index,lane);
 return lane;
}

export function roadVehicles(road:Road,index:number,top=0,bottom=roadHeight):RoadVehicle[]{
 if(index<1||isRoadRefuge(index))return [];
 const {kind,speed,direction,timing:{period,phase},passages}=roadLane(road,index);
 const localTime=road.clock+phase;
 const start=(top-crossingY)*direction,end=(bottom-crossingY)*direction;
 const pad=kind.length/2+12;
 const earliest=localTime-(Math.max(start,end)+pad)/speed;
 const latest=localTime-(Math.min(start,end)-pad)/speed;
 const vehicles:RoadVehicle[]=[];
 for(let cycle=Math.floor(earliest/period);cycle<=Math.floor(latest/period);cycle++){
  for(let i=0;i<passages.length;i++){
   const at=cycle*period+passages[i];
   if(at<earliest||at>latest)continue;
   const y=crossingY+(localTime-at)*speed*direction;
   vehicles.push({kind,x:laneCenter(index),y,id:index+':'+cycle+':'+i,direction});
  }
 }
 return vehicles;
}

export function advanceRoad(road:Road){
 if(road.hit)return;
 if(road.move){road.queued=true;return;}
 road.move={from:road.lane,to:road.lane+1,elapsed:0};
}

function hitAt(road:Road,x:number,y:number){
 const index=Math.floor(x/laneWidth);
 for(let lane=Math.max(1,index-1);lane<=index+1;lane++){
  if(Math.abs(laneCenter(lane)-x)>=laneWidth/2)continue;
  for(const vehicle of roadVehicles(road,lane,y,y)){
   if(Math.abs(vehicle.x-x)<vehicle.kind.width/2+playerRadius&&Math.abs(vehicle.y-y)<vehicle.kind.length/2+playerRadius)return vehicle;
  }
 }
}

export function stepRoad(road:Road,elapsed:number){
 const dt=Math.min(.032,Math.max(0,elapsed));
 road.time+=dt;
 road.clock+=dt*(1+1.55*roadDifficulty(road.distance));
 const hit=road.hit;
 if(hit){
  hit.age+=dt;
 }else{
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
   const atCenter=road.clock+(crossingY-vehicle.y)*vehicle.direction/speed;
   const squashAt=Math.max(road.clock,atCenter);
   const passAt=Math.max(squashAt,atCenter+(vehicle.kind.length/2+roadSplatWidth/2)/speed);
   road.hit={vehicle,age:0,x:road.x,y:crossingY,squashAt,passAt};
   road.move=null;road.queued=false;
  }else if(move&&move.elapsed>=roadHopTime){
   road.lane=move.to;
   road.distance=roadDistance(road.lane);
   road.move=null;
   const queued=road.queued;road.queued=false;
   if(queued)advanceRoad(road);
  }
 }
 const cameraTarget=Math.max(0,road.x-road.viewWidth/2);
 road.camera+=(cameraTarget-road.camera)*(1-Math.exp(-dt*9));
 const first=Math.max(0,Math.floor(road.camera/laneWidth)-2);
 const last=Math.ceil((road.camera+road.viewWidth)/laneWidth)+2;
 for(const index of road.lanes.keys())if(index<first||index>last)road.lanes.delete(index);
}
