import {hairCell} from './waterPaint';

// The SVG image receives pointer hits even in the transparent corners of its atlas.
const frameSize = 64;
let headAlpha: ImageData | undefined;
let loading = false;

export function prepareWaterHead(){
 if(headAlpha||loading)return;
 const image = new Image();
 loading = true;
 image.onload = ()=>{
  const texture = document.createElement('canvas');
  texture.width = frameSize*3;
  texture.height = frameSize;
  const ctx = texture.getContext('2d',{willReadFrequently:true});
  if(ctx){
   ctx.drawImage(image,0,0,texture.width,texture.height);
   headAlpha=ctx.getImageData(0,0,texture.width,texture.height);
  }
  loading=false;
 };
 image.onerror=()=>{loading=false;};
 image.src='/assets/range-emotions.webp';
}

export function waterHeadHit(element:Element,clientX:number,clientY:number){
 const sprite = element.closest<SVGSVGElement>('svg[data-head-sprite]');
 if(!sprite)return {visible:true};
 const matrix = sprite.getScreenCTM();
 if(!matrix)return {visible:false};
 const point = new DOMPoint(clientX,clientY).matrixTransform(matrix.inverse());
 const size = sprite.viewBox.baseVal.width;
 const x=point.x/size,y=point.y/size;
 if(x<0||x>=1||y<0||y>=1)return {visible:false};
 if(headAlpha){
  const column=Number(sprite.dataset.headSprite)*frameSize+Math.floor(x*frameSize);
  const row=Math.floor(y*frameSize);
  if(headAlpha.data[(row*headAlpha.width+column)*4+3]<100)return {visible:false};
 }
 const outline = sprite.querySelector<SVGGeometryElement>('[data-hair-outline]');
 const hair = outline?.isPointInFill(point)??false;
 return {visible:true,cell:hair?hairCell(x,y):undefined};
}
