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

const sprites:Record<FurnitureId,string>={
 bathSconces,
 bathShelf,
 bathVanity,
 dumbbells,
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

export function FurnitureArt({kind,fit=false}:{kind:FurnitureId;fit?:boolean}){
 return <img className="furniture-art" data-art-fit={fit||undefined} src={sprites[kind]}
  alt="" aria-hidden="true" draggable={false}/>;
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
  viewBox:'854 947 248 137',
  outline:`M857 1000L863 988L870 974L896 968L911 980L946 971L952 954L971 948L985 952L995 965L1003 994
   L991 1007L984 1009L997 1018L1038 1009L1044 997L1063 991L1081 995L1091 1010L1098 1035L1096 1053
   L1081 1062L1059 1066L1048 1055L1008 1065L1003 1077L978 1083L961 1076L953 1064L947 1041L951 1026
   L962 1021L954 1012L917 1021L911 1035L893 1041L877 1038L865 1027Z`,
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
