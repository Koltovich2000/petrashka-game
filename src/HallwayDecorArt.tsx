import {useId} from 'react';
import reference from './assets/hallway-decor-reference.jpg';

const sprites={
 entryPicture:{
  viewBox:'43 20 202 227',
  outline:'M47 25L62 22L244 62V222L65 246L46 243Z',
 },
 entryPlant:{
  viewBox:'261 167 216 216',
  outline:`M354 302Q343 297 337 286Q304 286 269 261Q296 250 319 263L343 279L349 293L349 264
   Q326 254 309 244L262 217Q300 201 333 225L350 248Q348 223 326 214L277 169Q333 164 348 202
   Q365 174 418 169Q401 201 361 226L358 257Q372 202 430 207L476 217Q436 236 402 250L366 265
   L359 288Q376 255 408 263L435 269Q412 286 377 293L365 303H357Z`,
 },
 entrySofa:{
  viewBox:'5 260 476 370',
  outline:`M5 300L193 264Q239 251 257 288L331 285Q346 287 357 315H449Q480 317 480 332V436
   L468 446V461L443 471L307 573V582L287 603V616L272 629H247L236 609H25L20 621L6 628Z`,
 },
 entryKitchen:{
  viewBox:'425 0 766 431',
  outline:`M450 0H1172V64H1000L985 117H451V97H459V33H450Z
   M997 91Q999 74 1010 73H1181Q1187 74 1188 82V422L1181 429H1004L996 422Z
   M471 235L485 227H530V206H545V187H532Q529 165 548 162Q568 158 569 178V206H581V228H575V237Z
   M883 185L900 189L905 178H915Q914 170 934 172L946 177L949 184Q977 181 975 207Q973 224 955 223
   L953 232H897L891 226L895 199L881 191Z`,
 },
} as const;

type SpriteKind=keyof typeof sprites;
export type HallwayDecorKind=SpriteKind|'entryBooks';

function KitchenCabinet({prefix}:{prefix:string}){
 const tiles=prefix+'-tiles';
 const tileColor=prefix+'-tile-color';
 const lighting=prefix+'-lighting';
 const cabinetColor=prefix+'-cabinet';
 return <>
  <defs>
   <linearGradient id={tileColor} x2="0" y2="1">
    <stop stopColor="#625379"/><stop offset="1" stopColor="#353657"/>
   </linearGradient>
   <pattern id={tiles} width="48" height="38" x="457" y="112" patternUnits="userSpaceOnUse">
    <rect x="1.5" y="1" width="46" height="36" fill={`url(#${tileColor})`} stroke="#ab7779" strokeWidth="1.5"/>
   </pattern>
   <linearGradient id={lighting} x2="0" y2="1">
    <stop stopColor="#ffe7ab"/><stop offset=".15" stopColor="#ffba65" stopOpacity=".84"/>
    <stop offset=".56" stopColor="#d37050" stopOpacity=".25"/><stop offset="1" stopColor="#df807a" stopOpacity="0"/>
   </linearGradient>
   <linearGradient id={cabinetColor}>
    <stop stopColor="#703d60"/><stop offset=".45" stopColor="#a55c86"/><stop offset="1" stopColor="#945376"/>
   </linearGradient>
  </defs>
  <path d="M464 112H993V234H464Z" fill="#392545" stroke="#392238" strokeWidth="5"/>
  <path d="M464 114H992V232H464Z" fill={`url(#${tiles})`}/>
  <path d="M465 116H993V221H465Z" fill={`url(#${lighting})`}/>
  <path d="M434 243H999V416H434Z" fill="#78475f" stroke="#341d32" strokeWidth="5"/>
  <path d="M438 396H996V407H438Z" fill="#93617a"/>
  <path d="M437 252H550V391H437Z M554 252H651V391H554Z M655 252H753V391H655Z M757 252H858V391H757Z"
   fill={`url(#${cabinetColor})`} stroke="#392137" strokeWidth="4"/>
  <path d="M441 258V385 M557 258V385 M657 258V385 M759 258V385 M994 255V389" stroke="#cc84a1" fill="none" strokeWidth="3"/>
  <path d="M528 265V288 M633 265V288 M737 265V288 M841 265V288" stroke="#4c2a42" strokeWidth="11" strokeLinecap="round"/>
  <path d="M528 265V288 M633 265V288 M737 265V288 M841 265V288" stroke="#f9bb66" strokeWidth="5" strokeLinecap="round"/>
  <svg x="861" y="252" width="135" height="139" viewBox="883 252 112 139" preserveAspectRatio="none">
   <image href={reference} width="1448" height="1086" preserveAspectRatio="none"/>
  </svg>
  <path d="M860 252V391" stroke="#392137" strokeWidth="4"/>
  <path d="M448 230H982L998 240V252H432V241Z" fill="#df8a70" stroke="#392238" strokeWidth="4"/>
  <path d="M437 240H992" stroke="#ffcc9d" strokeWidth="3"/>
 </>;
}

function PlantPot(){
 return <g stroke="#362033" strokeWidth="4" strokeLinejoin="round">
  <path d="M356 276L360 312" fill="none" stroke="#68802e" strokeWidth="7"/>
  <path d="M309 321H412L400 363Q361 381 323 363Z" fill="#a4493a"/>
  <path d="M320 328H349L356 370L329 363Z" fill="#cc6f4f" stroke="none"/>
  <path d="M373 328H407L396 362L377 368Z" fill="#773040" stroke="none"/>
  <path d="M307 309Q360 295 413 308V324Q361 340 307 325Z" fill="#db8355"/>
  <path d="M315 310Q360 319 405 309" fill="none" stroke="#f5b477"/>
 </g>;
}

function HallwayBooks(){
 const books=[
  {x:24,y:22,w:13,h:40,color:'#d37577',trim:'#f4ad91'},
  {x:40,y:27,w:11,h:35,color:'#9867ae',trim:'#d994b3'},
  {x:55,y:20,w:14,h:42,color:'#c78a54',trim:'#ffbe7a'},
  {x:73,y:29,w:14,h:33,color:'#6b79b3',trim:'#9ba5cf'},
  {x:92,y:29,w:12,h:34,color:'#a26483',trim:'#e09ba6'},
 ];
 return <svg className="furniture-art" viewBox="0 0 162 88" preserveAspectRatio="none" aria-hidden="true">
  <g transform="matrix(1 .09 0 1 0 -4)" stroke="#29192d" strokeWidth="3" strokeLinejoin="round">
   {books.map(({x,y,w,h,color,trim})=><g key={x}>
    <rect x={x} y={y} width={w} height={h} rx="2" fill={color}/>
    <path d={`M${x+3} ${y+7}h${w-6}m-${w-6} ${h-15}h${w-6}`} stroke={trim} strokeWidth="2"/>
   </g>)}
   <path d="M106 27L116 23L128 59L116 63Z" fill="#ce8158"/>
   <path d="M111 29L114 28L123 55" fill="none" stroke="#ffbb7e" strokeWidth="2"/>
   <path d="M7 61H138L157 54L158 67L143 76H7Z" fill="#934745"/>
   <path d="M7 61H138L157 54L24 53Z" fill="#e18961"/>
   <path d="M11 64H137L154 58" fill="none" stroke="#ffb482" strokeWidth="2"/>
  </g>
 </svg>;
}

export function HallwayDecorArt({kind,fit=false}:{kind:HallwayDecorKind;fit?:boolean}){
 const clipId=useId();
 if(kind==='entryBooks')return <HallwayBooks/>;
 const {viewBox,outline}=sprites[kind];
 return <svg viewBox={viewBox} preserveAspectRatio={fit?'xMidYMid meet':'none'} aria-hidden="true" className="furniture-art">
  <defs><clipPath id={clipId}><path d={outline}/></clipPath></defs>
  {kind==='entryKitchen'&&<KitchenCabinet prefix={clipId}/>}
  {kind==='entryPlant'&&<PlantPot/>}
  <image href={reference} width="1448" height="1086" preserveAspectRatio="none" clipPath={`url(#${clipId})`}/>
 </svg>;
}
