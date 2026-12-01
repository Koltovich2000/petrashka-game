import {useId} from 'react';
import type {FurnitureId} from './activities';
import {FurnitureArt} from './FurnitureArt';
import hallway from './assets/shop/hallway.jpg';
import kitchen from './assets/shop/kitchen.jpg';
import lighting from './assets/shop/lighting.jpg';
import fitness from './assets/shop/fitness.jpg';
import bathroom from './assets/shop/bathroom.jpg';
import roomPlant from './assets/shop/room-plant.jpg';
import roomRug from './assets/shop/room-rug.jpg';

const roomPictures:Partial<Record<FurnitureId,string>>={roomPlant,roomRug};

const sheets={
 hallway:{url:hallway,width:1165,height:1350},
 kitchen:{url:kitchen,width:1174,height:1340},
 lighting:{url:lighting,width:1166,height:1349},
 fitness:{url:fitness,width:1086,height:1448},
 bathroom:{url:bathroom,width:1171,height:1343},
};
type Preview={
 sheet:keyof typeof sheets;
 bounds:[left:number,top:number,width:number,height:number];
};

// The preview frames contain only the illustration and its glow.
const previews:Partial<Record<FurnitureId,Preview>>={
 entryPlant:{sheet:'hallway',bounds:[254,51,627,369]},
 entrySofa:{sheet:'hallway',bounds:[113,710,935,375]},
 entryShelf:{sheet:'kitchen',bounds:[138,30,898,362]},
 entryKitchen:{sheet:'kitchen',bounds:[127,660,922,426]},
 bathSconces:{sheet:'lighting',bounds:[212,53,748,321]},
 entryPrint:{sheet:'lighting',bounds:[174,723,835,356]},
 yoga:{sheet:'fitness',bounds:[96,96,895,303]},
 dumbbells:{sheet:'fitness',bounds:[215,763,662,332]},
 bathVanity:{sheet:'bathroom',bounds:[164,39,841,426]},
 bathShelf:{sheet:'bathroom',bounds:[165,724,841,354]},
};

export function ShopFurnitureArt({kind}:{kind:FurnitureId}){
 const id=useId();
 const roomPicture=roomPictures[kind];
 if(roomPicture)return <div className="shop-furniture-preview">
  <img className="shop-room-picture" src={roomPicture} alt="" width={913} height={kind==='roomPlant'?277:276} decoding="async" draggable={false}/>
 </div>;
 const preview=previews[kind];
 if(!preview)return <div className="shop-furniture-preview shop-furniture-floor"><FurnitureArt kind={kind} fit/></div>;
 const {url,width,height}=sheets[preview.sheet];
 const [x,y,w,h]=preview.bounds;
 const horizontal=id+'-horizontal',vertical=id+'-vertical',crop=id+'-crop';
 return <div className="shop-furniture-preview">
  <svg viewBox={preview.bounds.join(' ')} preserveAspectRatio="xMidYMid meet" className="shop-furniture-picture" aria-hidden="true">
   <defs>
    <clipPath id={crop}><rect x={x} y={y} width={w} height={h}/></clipPath>
    <linearGradient id={horizontal}>
     <stop stopColor="black"/><stop offset=".09" stopColor="white"/>
     <stop offset=".91" stopColor="white"/><stop offset="1" stopColor="black"/>
    </linearGradient>
    <linearGradient id={vertical} x2="0" y2="1">
     <stop stopColor="black"/><stop offset=".045" stopColor="white"/>
     <stop offset=".955" stopColor="white"/><stop offset="1" stopColor="black"/>
    </linearGradient>
    <mask id={id} maskUnits="userSpaceOnUse" x={x} y={y} width={w} height={h}>
     <rect x={x} y={y} width={w} height={h} fill={`url(#${horizontal})`}/>
     <rect x={x} y={y} width={w} height={h} fill={`url(#${vertical})`} style={{mixBlendMode:'multiply'}}/>
    </mask>
   </defs>
   <g clipPath={`url(#${crop})`}>
    <image href={url} width={width} height={height} mask={`url(#${id})`}/>
   </g>
  </svg>
 </div>;
}
