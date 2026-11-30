import {crossingY,isRoadRefuge,laneWidth,roadLane,roadSplatWidth,roadVehicles,traffic,type Road,type RoadVehicle} from './crazyRoad';

type Brush=CanvasRenderingContext2D;
export type RoadArt={traffic:HTMLImageElement;splat:HTMLImageElement};
const ink='#20192e';
const asphalt=['#2e2b3c','#302c40','#302d3e'];
const tileSize=176;
const tilePadding=2;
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

function drawVehicle(c:Brush,atlas:HTMLImageElement,vehicle:RoadVehicle){
 const {kind,x,y,direction}=vehicle;
 const {width,length}=kind;
 const slot=traffic.indexOf(kind);
 const sourceX=slot%2*tileSize+tilePadding,sourceY=Math.floor(slot/2)*tileSize+tilePadding;
 const sourceSize=tileSize-2*tilePadding;
 c.save();
 c.translate(x,y);
 if(direction>0)c.scale(-1,1);
 if(kind.id==='chicken'){
  const phase=y/3.5;
  drawChickenLeg(c,-5.6,phase,direction);
  drawChickenLeg(c,4.2,phase+Math.PI,direction);
  c.drawImage(atlas,sourceX,sourceY,sourceSize,sourceSize,-width/2+1.5,-length/2,width-3,length-6.5);
 }else{
  const {left,right,axle,light}=wheelHubs[kind.id];
  c.drawImage(atlas,sourceX,sourceY,sourceSize,sourceSize,-width/2,-length/2,width,length);
  const angle=y/2.8,hubY=(axle-.5)*length;
  drawWheelHub(c,(left-.5)*width,hubY,angle,light);
  drawWheelHub(c,(right-.5)*width,hubY,angle,light);
 }
 c.restore();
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

export function drawRoad(c:Brush,road:Road,art:RoadArt|null){
 const {viewWidth,viewHeight}=road;
 const top=roadViewTop(road),bottom=top+viewHeight;
 const offset=Math.round(road.camera),first=Math.floor(offset/laneWidth);
 const last=Math.ceil((offset+viewWidth)/laneWidth)-1;
 c.save();c.translate(-offset,-top);
 for(let index=first;index<=last;index++){
  const left=index*laneWidth;
  if(isRoadRefuge(index))sidewalk(c,left,top,bottom);
  else roadway(c,left,top,bottom,index,roadLane(road,index).color);
 }
 const hit=road.hit;
 if(hit&&art&&road.clock>=hit.squashAt){
  const height=roadSplatWidth*art.splat.naturalHeight/art.splat.naturalWidth;
  c.drawImage(art.splat,hit.x-roadSplatWidth/2,hit.y-height/2,roadSplatWidth,height);
 }else{
  c.fillStyle='#17122179';
  c.beginPath();c.ellipse(road.x,crossingY+20,10,3,0,0,Math.PI*2);c.fill();
 }
 if(art){
  for(let index=first;index<=last;index++){
   for(const vehicle of roadVehicles(road,index,top,bottom))drawVehicle(c,art.traffic,vehicle);
  }
 }
 c.restore();
}
