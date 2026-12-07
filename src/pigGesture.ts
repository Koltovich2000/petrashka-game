export type BellyBounds={left:number;top:number;width:number;height:number};
export type PigGesture={
 bounds:BellyBounds;
 startX:number;
 startY:number;
 travel:number;
 outward?:{x:number;y:number;peak:number};
};

function insideBelly(x:number,y:number,bounds:BellyBounds,padX=0,padY=0){
 return x>=bounds.left-padX&&x<=bounds.left+bounds.width+padX&&
  y>=bounds.top-padY&&y<=bounds.top+bounds.height+padY;
}

export function startPigGesture(x:number,y:number,bounds:BellyBounds):PigGesture|null{
 if(bounds.width<=0||bounds.height<=0||!insideBelly(x,y,bounds))return null;
 const travel=Math.min(18,Math.max(8,Math.min(bounds.width,bounds.height)*.24));
 return {bounds,startX:x,startY:y,travel};
}

export function advancePigGesture(gesture:PigGesture,x:number,y:number):'invalid'|'moving'|'complete'{
 const {bounds,travel,outward}=gesture;
 if(!insideBelly(x,y,bounds,Math.max(12,bounds.width*.2),Math.max(12,bounds.height*.25)))return 'invalid';
 const dx=x-gesture.startX,dy=y-gesture.startY;
 if(!outward){
  const distance=Math.hypot(dx,dy);
  if(distance>=travel)gesture.outward={x:dx/distance,y:dy/distance,peak:distance};
  return 'moving';
 }
 const along=dx*outward.x+dy*outward.y;
 const across=Math.abs(dx*outward.y-dy*outward.x);
 outward.peak=Math.max(along,outward.peak);
 if(outward.peak-along<travel||along>travel*.5||across>travel*1.5)return 'moving';
 gesture.startX=x;
 gesture.startY=y;
 gesture.outward=undefined;
 return 'complete';
}
