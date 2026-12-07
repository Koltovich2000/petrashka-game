import {useId} from 'react';
import type {FurnitureId} from './activities';
import bathSconces from './assets/furniture/bathSconces.webp';
import bathShelf from './assets/furniture/bathShelf.webp';
import bathVanity from './assets/furniture/bathVanity.webp';
import dumbbells from './assets/furniture/dumbbells.webp';
import entryKitchen from './assets/furniture/entryKitchen.webp';
import entryPlant from './assets/furniture/entryPlant.webp';
import entryPrint from './assets/furniture/entryPrint.webp';
import entryShelf from './assets/furniture/entryShelf.webp';
import entrySofa from './assets/furniture/entrySofa.webp';
import hallBookcase from './assets/furniture/hallBookcase.webp';
import hallCurtains from './assets/furniture/hallCurtains.webp';
import hallLamp from './assets/furniture/hallLamp.webp';
import hallPlant from './assets/furniture/hallPlant.webp';
import hallSofa from './assets/furniture/hallSofa.webp';
import hallSpeaker from './assets/furniture/hallSpeaker.webp';
import roomPlant from './assets/furniture/roomPlant.webp';
import roomRug from './assets/furniture/roomRug.webp';
import tray from './assets/furniture/tray.webp';
import yoga from './assets/furniture/yoga.webp';

const sprites:Record<Exclude<FurnitureId,'dumbbells'>,string>={
 bathSconces,
 bathShelf,
 bathVanity,
 entryKitchen,
 entryPlant,
 entryPrint,
 entryShelf,
 entrySofa,
 hallBookcase,
 hallCurtains,
 hallLamp,
 hallPlant,
 hallSofa,
 hallSpeaker,
 roomPlant,
 roomRug,
 tray,
 yoga,
};

const dumbbellsBounds='0 0 480 265';
const dumbbellsContour=`M8 104Q10 89 18 82Q19 63 34 53Q51 46 69 44Q94 41 110 74
 L183 55Q182 31 194 18Q210 7 228 6Q249 4 261 24Q277 48 283 77Q289 95 277 106L258 119
 Q274 125 283 147L364 127Q362 106 375 95Q390 85 406 86Q427 83 441 98
 Q464 123 469 171L468 192Q466 211 451 217Q433 226 416 224Q390 225 377 186
 L295 206Q292 235 278 247Q260 258 239 260Q217 258 205 246Q186 225 183 197
 Q176 162 188 151L202 136Q200 121 191 109L117 129Q116 154 108 166Q96 178 75 179
 Q49 183 36 173Q17 165 12 145Q6 125 8 104Z`;

export function FurnitureArt({kind,fit=false}:{kind:FurnitureId;fit?:boolean}){
 if(kind==='dumbbells')return <DumbbellsFurnitureArt fit={fit}/>;
 return <img className="furniture-art" data-art-fit={fit||undefined} src={sprites[kind]}
  alt="" aria-hidden="true" draggable={false}/>;
}

function DumbbellsFurnitureArt({fit}:{fit:boolean}){
 const contour=useId();
 return <svg className="furniture-art" data-art-fit={fit||undefined} viewBox={dumbbellsBounds}
  preserveAspectRatio={fit?'xMidYMid meet':'none'} aria-hidden="true">
  <defs><clipPath id={contour}><path d={dumbbellsContour}/></clipPath></defs>
  <image href={dumbbells} width="480" height="265" clipPath={`url(#${contour})`}/>
 </svg>;
}

// Keep only the simple vector contours that are drawn when an item is targeted.
const outlines={
 hallSpeaker:{
  viewBox:'1130 583 121 259',
  outline:'M1133 594L1143 588H1229L1247 592V831L1226 838L1141 832L1133 826Z',
 },
 tray:{
  viewBox:'0 0 64 40',
  outline:'M6 12H58L61 32L60 34H4L3 32Z',
 },
 yoga:{
  viewBox:'128 976 290 98',
  outline:'M132 1017Q139 982 165 978H388Q410 980 416 1014V1034Q410 1069 388 1072L155 1068Q136 1064 131 1044Z',
 },
 dumbbells:{
  viewBox:dumbbellsBounds,
  outline:dumbbellsContour,
 },
};

export function FurnitureOutline({kind}:{kind:keyof typeof outlines}){
 const {viewBox,outline}=outlines[kind];
 return <svg className="room-object-outline" viewBox={viewBox}
  preserveAspectRatio={kind==='tray'?'xMidYMid meet':'none'} aria-hidden="true">
  <path d={outline} fillRule="evenodd" vectorEffect="non-scaling-stroke"/>
 </svg>;
}

export function SpeakerLights(){
 return <svg className="speaker-lights" viewBox="1130 583 121 259" preserveAspectRatio="none" aria-hidden="true">
  <ellipse className="speaker-woofer" cx="1186" cy="675" rx="16" ry="19" fill="#be86ff" opacity=".34" style={{transformOrigin:'1186px 675px'}}/>
  <ellipse className="speaker-woofer" cx="1185" cy="753" rx="16" ry="19" fill="#be86ff" opacity=".34" style={{transformOrigin:'1185px 753px'}}/>
  <path fill="#8ef9cc" d="M1197 614h6v4h-6z"/>
 </svg>;
}
