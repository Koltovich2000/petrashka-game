import {useContext,useId,useState,type ReactNode} from 'react';
import {WaterPaintContext,type WaterStain} from './WaterPaintContext';
import {hairPaintGrid,surfacePaintLife} from './waterPaint';
import type {AvatarLayer} from './PixelAvatar';

export function HairPaintArt({x=0,y=0,width,height,outline,children}:{x?:number;y?:number;width:number;height:number;outline?:string;children:ReactNode}){
 const {hair}=useContext(WaterPaintContext);
 const clip=useId(),filter=useId(),silhouette=useId();
 const cells=Object.keys(hair).map(Number);
 if(!cells.length)return null;
 const w=width/hairPaintGrid,h=height/hairPaintGrid;
 return <g pointerEvents="none" data-water-hair="">
  <defs>
   <clipPath id={clip}>
    {cells.map(cell=>{
     const cx=x+(cell%hairPaintGrid+.5)*w,cy=y+(Math.floor(cell/hairPaintGrid)+.5)*h;
     return <path key={cell} transform={`translate(${cx} ${cy}) scale(${w} ${h})`}
      d="M-.58-.38H-.28V-.65H.22V-.46H.52V-.16H.68V.25H.37V.52H.16V.83H-.07V.55H-.35V.36H-.62V-.01H-.74V-.23H-.58Z"/>;
    })}
   </clipPath>
   {outline&&<clipPath id={silhouette}><path d={outline}/></clipPath>}
   <filter id={filter} colorInterpolationFilters="sRGB">
    <feColorMatrix values=".15 .15 .08 0 .025  .30 .54 .13 0 .10  .06 .11 .03 0 .023  0 0 0 1 0"/>
   </filter>
  </defs>
  <g clipPath={outline?`url(#${silhouette})`:undefined}>
   <g clipPath={`url(#${clip})`}><g filter={`url(#${filter})`}>{children}</g></g>
  </g>
 </g>;
}

const contours:Partial<Record<AvatarLayer,string>>={
 torso:'M32 49 42 46H58L68 49V75H32Z',
 'right-arm':'M30 50H38V62H37V71H29V62Z',
 'left-arm':'M62 50H70L71 62V71H63V62H62Z',
 'right-forearm':'M29 70H37V79H33V82H27V76H29Z',
 'left-forearm':'M63 70H71V76H73V82H67V79H63Z',
 'right-leg':'M35 70H49V85H35Z',
 'left-leg':'M51 70H65V85H51Z',
 'right-shin':'M35 83H49V96H48V101H27V97H32V92H33V88H35Z',
 'left-shin':'M51 83H65V88H67V92H68V97H73V101H52V96H51Z',
};

export function SurfacePaintArt({layer}:{layer:AvatarLayer}){
 const {stains}=useContext(WaterPaintContext);
 const clip=useId();
 const marks=stains.filter(stain=>stain.layer===layer);
 if(!marks.length)return null;
 const contour=contours[layer];
 return <g pointerEvents="none" stroke="none" data-water-stains={layer}>
  {contour&&<defs><clipPath id={clip}><path d={contour}/></clipPath></defs>}
  <g clipPath={contour?`url(#${clip})`:undefined}>
   {marks.map(mark=><SurfacePaintMark key={mark.key+':'+mark.expiresAt} mark={mark}/>)}
  </g>
 </g>;
}

function SurfacePaintMark({mark}:{mark:WaterStain}){
 const [delay]=useState(()=>Math.min(0,mark.expiresAt-Date.now()-surfacePaintLife));
 return <g transform={`translate(${mark.x} ${mark.y})`} className="water-stain" style={{animationDelay:`${delay}ms`}}>
  <path d="M-3.9-1H-2.8V-2.6H-.9V-3.2H1.4V-2.2H3V-1H4.2V1.1H2.7V2.5H1.3V5.6H.3V3.6H-.9V2.1H-3V1H-3.9Z" fill="#39ae32"/>
  <path d="M-2.2-.6H-1.1V-1.8H1V-.7H2.7V.4H.7V1.2H-1.4V.4H-2.2Z" fill="#c6ff66"/>
 </g>;
}
