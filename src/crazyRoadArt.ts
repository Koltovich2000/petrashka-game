import {crossingY,isRoadRefuge,laneWidth,roadLane,roadSplatWidth,visitRoadVehicles,traffic,type Road,type VehicleKind} from './crazyRoad';

type Brush=CanvasRenderingContext2D;
export type RoadArt={traffic:HTMLImageElement;splat:HTMLImageElement};
const ink='#20192e';
const asphalt=['#2e2b3c','#302c40','#302d3e'];
const tileSize=176;
const tilePadding=2;
const animationFrames=8;
const frameWidth=40,frameHeight=58;
const spriteSheets=new WeakMap<HTMLImageElement,HTMLCanvasElement>();
const wheelHubs={
 sausage:{left:.109,right:.815,axle:.886,light:'#ef624d'},
 bin:{left:.167,right:.773,axle:.878,light:'#f9d063'},
 poop:{left:.159,right:.769,axle:.857,light:'#ffcf5d'},
} as const;

function block(c:Brush,color:string,x:number,y:number,w:number,h:number){
 c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),w,h);
}

function panel(c:Brush,color:string,x:number,y:number,w:number,h:number,shine:string){
 block(c,ink,x,y,w,h);
 block(c,color,x+2,y+2,w-4,h-4);
 block(c,shine,x+2,y+2,w-4,2);
}

function drawChickenLeg(c:Brush,x:number,phase:number,direction:1|-1){
 const stride=Math.sin(phase);
 const kneeX=x-stride*1.6;
 const footX=x+Math.cos(phase)*1.2,footY=16+stride*2.7*direction;
 c.beginPath();
 c.moveTo(x,10);c.lineTo(kneeX,13+stride);c.lineTo(footX,footY);c.lineTo(footX+2.8,footY);
 c.lineJoin='bevel';
 c.lineWidth=3.6;c.strokeStyle='#20162b';c.stroke();
 c.lineWidth=1.7;c.strokeStyle='#fabf46';c.stroke();
}

function drawWheelHub(c:Brush,x:number,y:number,angle:number,light:string){
 c.beginPath();c.ellipse(x,y,1.25,2.5,0,0,Math.PI*2);
 c.fillStyle='#362c43';c.fill();
 const spokeX=Math.cos(angle)*.75,spokeY=Math.sin(angle)*1.7;
 block(c,light,x+spokeX-.55,y+spokeY-.65,1.1,1.3);
 block(c,'#978294',x-spokeX-.4,y-spokeY-.45,.8,.9);
}

function paintVehicle(c:Brush,atlas:HTMLImageElement,kind:VehicleKind,x:number,y:number,direction:1|-1,phase:number){
 const {width,length}=kind;
 const slot=traffic.indexOf(kind);
 const sourceX=slot%2*tileSize+tilePadding,sourceY=Math.floor(slot/2)*tileSize+tilePadding;
 const sourceSize=tileSize-2*tilePadding;
 c.save();
 c.translate(x,y);
 if(direction>0)c.scale(-1,1);
 if(kind.id==='chicken'){
  drawChickenLeg(c,-5.6,phase,direction);
  drawChickenLeg(c,4.2,phase+Math.PI,direction);
  c.drawImage(atlas,sourceX,sourceY,sourceSize,sourceSize,-width/2+1.5,-length/2,width-3,length-6.5);
 }else{
  const {left,right,axle,light}=wheelHubs[kind.id];
  c.drawImage(atlas,sourceX,sourceY,sourceSize,sourceSize,-width/2,-length/2,width,length);
  const hubY=(axle-.5)*length;
  drawWheelHub(c,(left-.5)*width,hubY,phase,light);
  drawWheelHub(c,(right-.5)*width,hubY,phase,light);
 }
 c.restore();
}

function vehicleSprites(atlas:HTMLImageElement){
 const cached=spriteSheets.get(atlas);
 if(cached)return cached;
 const sheet=document.createElement('canvas');
 sheet.width=frameWidth*animationFrames;sheet.height=frameHeight*traffic.length*2;
 const context=sheet.getContext('2d');
 if(!context)return;
 traffic.forEach((kind,slot)=>{
  for(const direction of [-1,1] as const){
   const y=(slot*2+(direction===1?1:0)+.5)*frameHeight;
   for(let frame=0;frame<animationFrames;frame++){
    paintVehicle(context,atlas,kind,(frame+.5)*frameWidth,y,direction,frame*2*Math.PI/animationFrames);
   }
  }
 });
 spriteSheets.set(atlas,sheet);
 return sheet;
}

function drawVehicle(c:Brush,atlas:HTMLImageElement,sheet:HTMLCanvasElement|undefined,kind:VehicleKind,x:number,y:number,direction:1|-1){
 const phase=y/(kind.id==='chicken'?3.5:2.8);
 if(!sheet){paintVehicle(c,atlas,kind,x,y,direction,phase);return;}
 const frame=Math.floor(phase*animationFrames/(2*Math.PI))&(animationFrames-1);
 const row=traffic.indexOf(kind)*2+(direction===1?1:0);
 c.drawImage(sheet,frame*frameWidth,row*frameHeight,frameWidth,frameHeight,
  Math.round(x-frameWidth/2),Math.round(y-frameHeight/2),frameWidth,frameHeight);
}

function sidewalk(c:Brush,left:number,top:number,bottom:number){
 const height=bottom-top;
 block(c,'#62546b',left,top,laneWidth,height);
 block(c,'#352c40',left,top,3,height);
 block(c,'#8e7889',left+3,top,2,height);
 block(c,'#9d8593',left+laneWidth-5,top,3,height);
 block(c,'#211d31',left+laneWidth-2,top,2,height);
 for(let y=Math.floor(top/16)*16;y<bottom;y+=16){
  const seam=left+19+((y&16)?7:0);
  block(c,'#766779',left+5,y,laneWidth-10,1);
  block(c,'#4a3e55',seam,y+1,1,15);
  block(c,'#79687e',seam+1,y+3,3,1);
 }
 for(let y=Math.floor(top/216)*216+12;y<bottom+30;y+=216){
  const x=left+14;
  const light=c.createRadialGradient(x,y,1,x,y,32);
  light.addColorStop(0,'#ffc46a85');light.addColorStop(1,'#ffc46a00');
  c.fillStyle=light;c.fillRect(x-32,y-32,64,64);
  block(c,ink,x-3,y-10,6,22);block(c,'#827086',x-2,y-9,2,18);
  panel(c,'#ffd47b',x-6,y-13,12,9,'#fff0b1');
  block(c,ink,x-6,y+10,12,4);
  const shrubY=y+68;
  block(c,'#3f304b',left+9,shrubY-10,25,24);
  block(c,'#2b423a',left+11,shrubY-10,20,20);
  block(c,'#59704b',left+14,shrubY-13,15,18);
  block(c,'#81934f',left+15,shrubY-10,9,7);
  block(c,'#465d47',left+20,shrubY+2,13,7);
  block(c,'#98a051',left+22,shrubY-14,4,3);
  block(c,'#6a8a58',left+28,shrubY-7,4,4);
  panel(c,'#353041',left+28,y+142,12,9,'#837182');
  for(let grate=0;grate<3;grate++)block(c,'#615469',left+30+grate*3,y+146,1,3);
 }
}

function roadway(c:Brush,left:number,top:number,bottom:number,index:number,color:number){
 block(c,asphalt[color],left,top,laneWidth,bottom-top);
 for(let y=Math.floor(top/33)*33;y<bottom;y+=33){
  if(!isRoadRefuge(index-1)){
   block(c,'#211c2a8a',left+1,y+1,3,17);
   block(c,'#d9cae7a8',left,y,2,17);
  }
  const grain=left+6+((y*7+index*19)&23);
  block(c,'#4d435350',grain,y+10,3,1);
  block(c,'#211d2a69',grain+5,y+24,2,2);
 }
}

export const roadViewTop=(road:Road)=>Math.round(crossingY-road.viewHeight*.61);

function drawPavement(c:Brush,road:Road,first:number,last:number,top:number,bottom:number){
 for(let index=first;index<=last;index++){
  const left=index*laneWidth;
  if(isRoadRefuge(index))sidewalk(c,left,top,bottom);
  else roadway(c,left,top,bottom,index,roadLane(road,index).color);
 }
}

export function createRoadRenderer(c:Brush){
 const pavement=document.createElement('canvas');
 const pavementContext=pavement.getContext('2d',{alpha:false});
 let cachedFirst=0,cachedLast=-1,cachedTop=0;
 return (road:Road,art:RoadArt|null)=>{
  const {viewWidth,viewHeight}=road;
  const top=roadViewTop(road),bottom=top+viewHeight;
  const offset=Math.round(road.camera),first=Math.floor(offset/laneWidth);
  const last=Math.ceil((offset+viewWidth)/laneWidth)-1;
  c.imageSmoothingEnabled=false;
  if(pavementContext){
   if(first<cachedFirst||last>cachedLast||top!==cachedTop||pavement.height!==viewHeight){
    cachedFirst=Math.max(0,first-3);cachedLast=last+3;cachedTop=top;
    pavement.width=(cachedLast-cachedFirst+1)*laneWidth;
    pavement.height=viewHeight;
    pavementContext.setTransform(1,0,0,1,-cachedFirst*laneWidth,-top);
    drawPavement(pavementContext,road,cachedFirst,cachedLast,top,bottom);
   }
   c.drawImage(pavement,cachedFirst*laneWidth-offset,0);
  }
  c.save();c.translate(-offset,-top);
  if(!pavementContext)drawPavement(c,road,first,last,top,bottom);
  const hit=road.hit;
  if(hit&&art&&road.time>=hit.squashAt){
   const height=roadSplatWidth*art.splat.naturalHeight/art.splat.naturalWidth;
   c.drawImage(art.splat,hit.x-roadSplatWidth/2,hit.y-height/2,roadSplatWidth,height);
  }else{
   c.fillStyle='#17122179';
   c.beginPath();c.ellipse(road.x,crossingY+20,10,3,0,0,Math.PI*2);c.fill();
  }
  if(art){
   const sprites=vehicleSprites(art.traffic);
   const paintTraffic=(kind:VehicleKind,x:number,y:number,direction:1|-1)=>drawVehicle(c,art.traffic,sprites,kind,x,y,direction);
   for(let index=first;index<=last;index++)visitRoadVehicles(road,index,top,bottom,paintTraffic);
  }
  c.restore();
 };
}
