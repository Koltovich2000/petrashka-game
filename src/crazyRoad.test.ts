import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceRoad,crossingY,isRoadRefuge,laneCenter,newRoad,roadDifficulty,roadGapOpen,roadLane,roadSplatWidth,roadVehicles,stepRoad,traffic,type Road} from './crazyRoad';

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
  for(let i=1;i<lane.passages.length;i++){
   assert.ok((lane.passages[i]-lane.passages[i-1])*lane.speed-lane.kind.length>=26-1e-8);
  }
 }
 assert.equal(roadDifficulty(25),.25);
 assert.equal(roadDifficulty(400),1);
 const old=roadLane(road,156);
 stepRoad(road,.016);
 assert.ok(road.lanes.size<15);
 assert.deepEqual(roadLane(road,156),old);
});

test('a tap advances exactly one lane and waiting does not move the player',()=>{
 const road=newRoad(128);
 assert.equal(roadGapOpen(road,0),true);
 advanceRoad(road);
 tick(road,15);
 assert.equal(road.lane,1);
 assert.equal(road.distance,1);
 tick(road,20);
 assert.equal(road.lane,1);
 assert.equal(road.distance,1);
 advanceRoad(road);
 advanceRoad(road);
 tick(road,26);
 assert.equal(road.lane,3);
 assert.equal(road.distance,3);
});

test('collision is triggered by traffic while standing and ends steering',()=>{
 const road=newRoad(2);
 road.x=laneCenter(1);road.lane=1;road.distance=1;
 const lane=roadLane(road,1);
 road.clock=lane.passages[0]-lane.timing.phase;
 assert.ok(roadVehicles(road,1).some(vehicle=>Math.abs(vehicle.y-crossingY)<10));
 stepRoad(road,.016);
 assert.equal(road.hit?.vehicle.kind,lane.kind);
 advanceRoad(road);
 assert.equal(road.move,null);
 for(let i=0;i<60;i++)stepRoad(road,.016);
 assert.ok(road.hit!.age>.9);
});

test('the colliding vehicle passes over the fixed crash spot before the run ends',()=>{
 const road=newRoad(31);
 road.x=laneCenter(1);road.lane=1;road.distance=1;
 const lane=roadLane(road,1);
 road.clock=lane.passages[0]-lane.timing.phase-(lane.kind.length/2+4)/lane.speed;
 tick(road,1);
 const hit=road.hit;
 assert.ok(hit&&road.clock<hit.squashAt&&hit.squashAt<hit.passAt);
 for(let i=0;i<300&&road.clock<hit.passAt;i++)tick(road,1);
 assert.ok(road.clock>=hit.passAt);
 assert.equal(hit.x,laneCenter(1));
 assert.equal(hit.y,crossingY);
 assert.equal(road.x,hit.x);
 const vehicle=roadVehicles(road,1,0,300).find(vehicle=>vehicle.id===hit.vehicle.id);
 assert.ok(vehicle&&(vehicle.y-hit.y)*vehicle.direction>=lane.kind.length/2+roadSplatWidth/2);
});

test('each section can be crossed from an island through maximum difficulty at a steady tap pace',()=>{
 for(let seed=1;seed<=24;seed++){
  const road=newRoad(Math.imul(seed,0x9e3779b1));
  for(let section=0;section<30;section++){
   let frames=0;
   while(roadGapOpen(road,road.lane)&&frames++<700)tick(road,1);
   while(!roadGapOpen(road,road.lane)&&frames++<700)tick(road,1);
   assert.ok(frames<700,'a new crossing window must open within seven seconds');
   tick(road,20);
   for(let hop=0;hop<5;hop++){
    advanceRoad(road);
    tick(road,34);
    assert.equal(road.hit,null,`seed ${seed}, section ${section}, hop ${hop}`);
   }
   assert.ok(isRoadRefuge(road.lane));
   assert.equal(road.distance,(section+1)*4);
  }
 }
});
