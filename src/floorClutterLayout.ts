import type {Location} from './activities';
import {roomGround,type GroundRect} from './dogNavigation';

export type FloorClutterGeometry={width:number;height:number;bottom:number;obstacles:GroundRect[]};

// Side walls and door edges occupy more of the picture than the contact area used by the dog.
const sideWalls:Partial<Record<Location,GroundRect[]>>={
 bathroom:[{left:0,right:.11,top:.60,bottom:.70}],
 hallway:[{left:0,right:.19,top:.565,bottom:.70},{left:.84,right:1,top:.565,bottom:.72}],
};

export function placeFloorClutter(location:Location,geometry:FloorClutterGeometry,xPercent:number,depthPercent:number,halfWidth:number,halfHeight:number){
 const {width,height,bottom,obstacles}=geometry;
 const {back,fixtures}=roomGround[location];
 const margin=3;
 const radiusX=halfWidth+margin,radiusY=halfHeight+margin;
 const left=radiusX,right=width-radiusX;
 const lastY=bottom-radiusY;
 if(left>right||back*height+radiusY>lastY)return;
 const preferredX=Math.min(right,Math.max(left,width*xPercent/100));
 const blocked=[...fixtures,...(sideWalls[location]??[]),...obstacles];
 const poseAt=(x:number)=>{
  let firstY=back*height+radiusY;
  for(const obstacle of blocked){
   if(x+radiusX>obstacle.left*width&&x-radiusX<obstacle.right*width){
    firstY=Math.max(firstY,obstacle.bottom*height+radiusY);
   }
  }
  if(firstY>lastY)return;
  return {x:x/width*100,y:(firstY+(lastY-firstY)*depthPercent/100)/height*100};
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
