import {useId} from 'react';
import reference from './assets/bath-decor-reference.jpg';
import {bathDecorBounds,bathDecorReference} from './decor';

type BathDecorKind=keyof typeof bathDecorBounds;

// Trace the silhouettes in the reference so the sprite draws only the purchased
// objects. The bathroom background, plant and character stay outside the masks.
const silhouettes:Record<BathDecorKind,string>={
 vanity:`M493 153 Q500 133 529 126 H774 Q802 131 812 152 V348 Q805 371 775 377 H528 Q502 374 493 352 Z
 M420 466 L451 450 H476 V424 Q476 415 487 413 V403 H480 V394 Q497 389 516 395 V402 H505 V412 Q522 413 525 422 V450 H532 L536 438 L549 432 H642 V395 Q642 387 649 386 H667 Q674 386 675 395 V398 H679 V410 L672 415 V432 H753 L765 440 L770 451 H816 L850 465 V489 H840 V626 H430 V491 H420 Z`,
 towels:`M45 256 Q46 239 65 238 H123 Q152 242 180 250 Q202 255 204 270 L201 276 Q215 285 208 300 L244 305 V329 L13 325 V296 H48 Q39 286 48 273 L55 270 Q46 266 45 256 Z`,
 sconces:`M418 171 Q435 165 453 171 V184 L462 187 V274 H454 V295 H418 V275 H409 V187 L418 184 Z
 M853 171 Q870 165 888 171 V184 L898 187 V275 H889 V295 H853 V275 H844 V187 L853 184 Z`,
};

export function BathDecorArt({kind,fit=false}:{kind:BathDecorKind;fit?:boolean}){
 const clipId=useId();
 const glassId=useId();
 const {left,top,width,height}=bathDecorBounds[kind];
 return <svg viewBox={`${left} ${top} ${width} ${height}`} preserveAspectRatio={fit?'xMidYMid meet':'none'}
  aria-hidden="true" className="furniture-art" data-decor-art={kind}>
  <defs>
   <clipPath id={clipId}><path d={silhouettes[kind]}/></clipPath>
   {kind==='sconces'&&<linearGradient id={glassId}>
    <stop stopColor="#8b5c52"/><stop offset=".38" stopColor="#d1b7ae"/><stop offset="1" stopColor="#987967"/>
   </linearGradient>}
  </defs>
  <image href={reference} width={bathDecorReference.width} height={bathDecorReference.height}
   preserveAspectRatio="none" clipPath={`url(#${clipId})`}/>
  {kind==='sconces'&&<path className="bath-sconces-day-glass" fill={`url(#${glassId})`}
   d="M415 195H456V262H415Z M850 195H892V262H850Z"/>}
 </svg>;
}
