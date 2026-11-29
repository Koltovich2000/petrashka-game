import type {DecorArtName} from './decor';
import {BathDecorArt} from './BathDecorArt';
import {HallwayDecorArt,type HallwayDecorKind} from './HallwayDecorArt';

import {HallDecorArt,isHallDecor,type HallDecorKind} from './HallDecorArt';

type VectorDecor=Exclude<DecorArtName,'vanity'|'towels'|'sconces'|HallwayDecorKind|HallDecorKind>;
const sizes:Record<VectorDecor,string>={plant:'0 0 46 64',rug:'0 0 100 35'};

export function DecorArt({kind,fit=false}:{kind:DecorArtName;fit?:boolean}){
 if(isHallDecor(kind))return <HallDecorArt kind={kind} fit={fit}/>;
 if(kind==='vanity'||kind==='towels'||kind==='sconces')return <BathDecorArt kind={kind} fit={fit}/>;
 if(kind==='entryPicture'||kind==='entryBooks'||kind==='entryKitchen'||kind==='entryPlant'||kind==='entrySofa'){
  return <HallwayDecorArt kind={kind} fit={fit}/>;
 }
 return <svg viewBox={sizes[kind]} shapeRendering="crispEdges" aria-hidden="true" className="furniture-art"
  data-decor-art={kind}>
  <g stroke="#2b1d35" strokeWidth="2" strokeLinejoin="miter">
   {kind==='plant'&&<>
    <path d="M22 51V17M22 26L11 14M23 32L35 17M21 39L10 32M23 43L35 36" stroke="#326344" strokeWidth="3" fill="none"/>
    <path d="M22 25L16 18 17 10 24 3 28 7 28 16ZM16 28L7 25 3 18 4 12 12 13 18 18ZM27 32L28 21 34 14 43 14 42 21 34 28ZM18 42L7 41 2 34 4 29 12 31 16 35ZM27 43L31 35 40 31 45 34 42 40 36 44Z" fill="#74a542"/>
    <path d="M9 17l5 4m9-14v9m12 4l5-3m-31 16l5 5m21 0l6-3" stroke="#b6ce64" fill="none"/>
    <path d="M9 45H37L34 58 30 62H16L12 58Z" fill="#ac685d"/>
    <path d="M9 45H37V50H9Z" fill="#edaa87"/>
    <path d="M16 53H20V59H17Z" fill="#dd9077" stroke="none"/>
   </>}
   {kind==='rug'&&<>
    <path d="M13 3H87L98 30 93 33H7L2 30Z" fill="#63449a"/>
    <path d="M16 7H84L91 27H9Z" fill="#9d6ccd"/>
    <path d="M23 11H77L81 23H19Z" fill="#7549b1"/>
    <path d="M46 12H54L60 17 53 22H47L40 17Z" fill="#e1a3d8"/>
   </>}
  </g>
 </svg>;
}
