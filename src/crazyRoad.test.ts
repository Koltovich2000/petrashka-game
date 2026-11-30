import test from 'node:test';
import assert from 'node:assert/strict';
import {crossingY,hopRoad,isRoadRefuge,laneCenter,newRoad,roadDifficulty,roadLane,roadSplatWidth,roadVehicles,stepRoad,traffic,type Road} from './crazyRoad';

function tick(road:Road,frames:number){
 for(let i=0;i<frames;i++)stepRoad(road,.01);
}

test('each section uses the four sprite kinds with gaps and regenerates evicted lanes deterministically',()=>{
 const road=newRoad(48327);
 const kinds=new Set<string>();
 for(let index=1;index<=600;index++){
  if(isRoadRefuge(index)){
   assert.deepEqual(roadVehicles(road,index),[]);
   assert.deepEqual(kinds,new Set(traffic.map(kind=>kind.id)));
   kinds.clear();
   continue;
  }
  const lane=roadLane(road,index);
  kinds.add(lane.kind.id);
  assert.ok(lane.passages.length>0);
  for(let i=0;i<lane.passages.length;i++){
   const next=lane.passages[i+1]??lane.passages[0]+lane.period;
   assert.ok((next-lane.passages[i])*lane.speed-lane.kind.length>=26-1e-8);
  }
  if(!isRoadRefuge(index+1)){
   const next=roadLane(road,index+1);
   assert.equal(lane.direction,-next.direction);
   assert.ok(next.openingAt>lane.openingAt);
  }
 }
 const old=roadLane(road,156);
 stepRoad(road,.016);
 assert.ok(road.lanes.size<15);
 assert.deepEqual(roadLane(road,156),old);
});

test('traffic reaches the former 60-point difficulty at 32 points, after the opening sections',()=>{
 assert.equal(roadDifficulty(0),0);
 assert.equal(roadDifficulty(8),.08);
 assert.equal(roadDifficulty(32),.60);
 assert.equal(roadDifficulty(72),1);
 assert.equal(roadDifficulty(400),1);
});

test('each tap moves in its direction without crossing the left edge or lowering the score',()=>{
 const road=newRoad(128);
 hopRoad(road,-1);
 assert.equal(road.move,null);
 hopRoad(road,1);
 tick(road,15);
 assert.equal(road.lane,1);
 assert.equal(road.distance,1);
 tick(road,20);
 assert.equal(road.lane,1);
 assert.equal(road.distance,1);
 hopRoad(road,-1);
 tick(road,15);
 assert.equal(road.lane,0);
 assert.equal(road.distance,1);
 hopRoad(road,1);
 hopRoad(road,-1);
 tick(road,26);
 assert.equal(road.lane,0);
 assert.equal(road.distance,1);
});

test('collision is triggered by traffic while standing and ends steering',()=>{
 const road=newRoad(2);
 road.x=laneCenter(1);road.lane=1;road.distance=1;
 const lane=roadLane(road,1);
 road.time=lane.passages[0]+lane.openingAt;
 assert.ok(roadVehicles(road,1).some(vehicle=>Math.abs(vehicle.y-crossingY)<10));
 stepRoad(road,.016);
 assert.equal(road.hit?.vehicle.kind,lane.kind);
 hopRoad(road,1);
 assert.equal(road.move,null);
 for(let i=0;i<60;i++)stepRoad(road,.016);
 assert.ok(road.hit!.age>.9);
});

test('the colliding vehicle passes over the fixed crash spot before the run ends',()=>{
 const road=newRoad(31);
 road.x=laneCenter(1);road.lane=1;road.distance=1;
 const lane=roadLane(road,1);
 road.time=lane.passages[0]+lane.openingAt-(lane.kind.length/2+4)/lane.speed;
 tick(road,1);
 const hit=road.hit;
 assert.ok(hit&&road.time<hit.squashAt&&hit.squashAt<hit.passAt);
 for(let i=0;i<300&&road.time<hit.passAt;i++)tick(road,1);
 assert.ok(road.time>=hit.passAt);
 assert.equal(hit.x,laneCenter(1));
 assert.equal(hit.y,crossingY);
 assert.equal(road.x,hit.x);
 const vehicle=roadVehicles(road,1,0,300).find(vehicle=>vehicle.id===hit.vehicle.id);
 assert.ok(vehicle&&(vehicle.y-hit.y)*vehicle.direction>=lane.kind.length/2+roadSplatWidth/2);
});

function advanceTo(road:Road,time:number,frame:number){
 while(road.time<time-1e-8)stepRoad(road,Math.min(frame,time-road.time));
}

function crossSection(road:Road,direction:1|-1,frame:number){
 const lane=roadLane(road,road.lane+direction);
 const cycle=Math.ceil((road.time-lane.openingAt)/lane.period);
 const openingAt=lane.openingAt+cycle*lane.period;
 const startAt=openingAt+(direction===1?.46:.05);
 const interval=direction===1?.46:.18;
 advanceTo(road,startAt,frame);
 for(let hop=0;hop<5;hop++){
  hopRoad(road,direction);
  advanceTo(road,startAt+(hop+1)*interval,frame);
  assert.equal(road.hit,null,`seed ${road.seed}, lane ${road.lane}, direction ${direction}, hop ${hop}`);
 }
 assert.ok(isRoadRefuge(road.lane));
}

test('each section has a route in both directions through maximum difficulty at 30 or 60 FPS',()=>{
 for(let seed=1;seed<=24;seed++){
  const road=newRoad(Math.imul(seed,0x9e3779b1));
  const frame=seed%2===0?1/60:1/30;
  for(let section=0;section<30;section++){
   crossSection(road,1,frame);
   assert.equal(road.distance,(section+1)*4);
  }
  for(let section=29;section>=0;section--){
   crossSection(road,-1,frame);
   assert.equal(road.lane,section*5);
   assert.equal(road.distance,120);
  }
 }
});

test('traffic already on screen keeps its speed when the player crosses a lane',()=>{
 const road=newRoad(2);
 const lane=roadLane(road,1);
 road.time=lane.openingAt+lane.passages[0]+1.3;
 const start=roadVehicles(road,1).find(vehicle=>vehicle.id==='1:0:0')!;
 road.distance=100;
 stepRoad(road,.05);
 const end=roadVehicles(road,1).find(vehicle=>vehicle.id===start.id)!;
 assert.ok(Math.abs(end.y-start.y-lane.direction*lane.speed*.05)<1e-8);
});
