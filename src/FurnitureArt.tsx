import type {FurnitureId} from './activities';
import {HallDecorArt,hallFurnitureSilhouette} from './HallDecorArt';
import {decorCatalog} from './decor';
import {DecorArt} from './DecorArt';
export function FurnitureArt({kind,fit=false}:{kind:FurnitureId;fit?:boolean}){
 const decor=decorCatalog.find(item=>item.id===kind);
 if(decor)return <DecorArt kind={decor.art} fit={fit}/>;
 if(kind==='yoga'||kind==='dumbbells')return <HallDecorArt kind={kind} fit={fit}/>;
 return <svg viewBox="0 0 64 40" shapeRendering="crispEdges" aria-hidden="true" className="furniture-art">
  <path d="M6 12H58L61 32H3Z" fill="#9b8cba" stroke="#30223f" strokeWidth="2"/>
  <path d="M9 15H55L56 25H8Z" fill="#dbc6a3"/>
  <path d="M13 18h4m9 3h5m10-4h4m3 6h3" stroke="#9c8159" strokeWidth="2"/>
  <path d="M4 27H60V34H4Z" fill="#756b99"/>
 </svg>;
}

export function FurnitureOutline({kind}:{kind:'tray'|'yoga'|'dumbbells'}){
 const {viewBox,outline}=kind==='tray'
  ?{viewBox:'0 0 64 40',outline:'M6 12H58L61 32L60 34H4L3 32Z'}
  :hallFurnitureSilhouette(kind);
 return <svg className="room-object-outline" viewBox={viewBox}
  preserveAspectRatio={kind==='tray'?'xMidYMid meet':'none'} aria-hidden="true">
  <path d={outline} fillRule="evenodd" vectorEffect="non-scaling-stroke"/>
 </svg>;
}
