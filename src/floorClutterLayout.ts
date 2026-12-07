import type {Location} from './activities';
import {roomGround,type GroundRect} from './dogNavigation';

export type FloorClutterGeometry={width:number;height:number;bottom:number;obstacles:GroundRect[];floorItems?:GroundRect[];avatar?:GroundRect};

// Side walls and door edges occupy more of the picture than the contact area used by the dog.
const sideWalls:Partial<Record<Location,GroundRect[]>>={
 bathroom:[{left:0,right:.11,top:.60,bottom:.70}],
 hallway:[{left:0,right:.19,top:.565,bottom:.70},{left:.84,right:1,top:.565,bottom:.72}],
};

export function placeFloorClutter(location:Location,geometry:FloorClutterGeometry,xPercent:number,depthPercent:number,halfWidth:number,halfHeight:number,reserved:GroundRect[]=[]){
 const {width,height,bottom,obstacles}=geometry;
 const {back,fixtures}=roomGround[location];
 const margin=3;
 const radiusX=halfWidth+margin,radiusY=halfHeight+margin;
 const left=radiusX,right=width-radiusX;
 const lastY=bottom-radiusY;
 if(left>right||back*height+radiusY>lastY)return;
 const preferredX=Math.min(right,Math.max(left,width*xPercent/100));
 const blocked=[...fixtures,...(sideWalls[location]??[]),...obstacles];
 const floorItems=[...(geometry.floorItems??[]),...reserved];
 const overlapsColumn=(box:GroundRect,x:number)=>x+radiusX>box.left*width&&x-radiusX<box.right*width;
 const poseAt=(x:number)=>{
  let firstY=back*height+radiusY;
  for(const obstacle of blocked){
   if(overlapsColumn(obstacle,x))firstY=Math.max(firstY,obstacle.bottom*height+radiusY);
  }
  if(firstY>lastY)return;
  let free:[number,number][]=[[firstY,lastY]];
  for(const item of floorItems){
   if(!overlapsColumn(item,x))continue;
   const top=item.top*height-radiusY,bottom=item.bottom*height+radiusY;
   free=free.flatMap(([start,end]):[number,number][]=>{
    if(bottom<=start||top>=end)return [[start,end]];
    const intervals:[number,number][]=[];
    if(top>start)intervals.push([start,top]);
    if(bottom<end)intervals.push([bottom,end]);
    return intervals;
   });
   if(!free.length)return;
  }
  // Spread positions across all visible depth in the column, including gaps above low furniture.
  let depth=free.reduce((total,[start,end])=>total+end-start,0)*Math.min(100,Math.max(0,depthPercent))/100;
  for(const [start,end] of free){
   if(depth<=end-start)return {x:x/width*100,y:(start+depth)/height*100};
   depth-=end-start;
  }
  return {x:x/width*100,y:free.at(-1)![1]/height*100};
 };
 const original=poseAt(preferredX);
 if(original)return original;
 // If a narrow room has no floor left in this column, look for the closest open one.
 for(let offset=4;offset<width+4;offset+=4){
  const leftX=preferredX-offset,rightX=preferredX+offset;
  const point=(leftX>=left?poseAt(leftX):undefined)??(rightX<=right?poseAt(rightX):undefined);
  if(point)return point;
 }
}
