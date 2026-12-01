import { useId } from 'react';

function DogIcon(){
 return <svg viewBox="-2 -2 31 31" className="pixel-icon" shapeRendering="crispEdges" aria-hidden="true">
  <path d="M5 5H10V3H18V5H23V8H26V18H23V20H21V23H18V25H10V23H7V20H5V18H2V8H5Z" fill="#c87948" stroke="#1b1024" strokeWidth="2"/>
  <path d="M9 6H19V9H21V19H18V23H10V20H7V10H9Z" fill="#f1ae70"/>
  <path d="M6 8H8V17H4V10H6ZM22 7H24V17H21V9H22Z" fill="#97532f"/>
  <path d="M10 15H18V21H10Z" fill="#ffddad"/>
  <path d="M9 11H11V14H9ZM17 11H19V14H17ZM12 16H16V19H12ZM13 19H15V21H13Z" fill="#301b2a"/>
 </svg>;
}
const shapes:Record<string,string>={money:'M1 8H4V4H25V8H27V23H1Z',health:'M2 6H5V3H11V6H15V3H21V6H24V14H21V17H18V20H15V23H11V20H8V17H5V14H2Z',food:'M2 10H4V6H8V3H18V6H22V10H24V14H22V17H24V22H2V17H4V14H2Z',mood:'M7 2H19V5H22V8H25V19H22V22H19V25H7V22H4V19H1V8H4V5H7Z',energy:'M14 1H24L16 10H23L6 25 10 15H2Z',hygiene:'M9 3H15V6H18V9H21V18H18V21H6V18H3V9H6V6H9Z M22 1H26V5H22Z'};
const colors:Record<string,string>={money:'#54dc81',health:'#ff455f',food:'#f7a72c',mood:'#ffda40',energy:'#ffdf3a',hygiene:'#31d6ef'};
export function PixelIcon({kind,value=100}:{kind:string;value?:number}){const id=useId();if(kind==='dog')return <DogIcon/>;const shape=shapes[kind]??shapes.mood;return <svg viewBox="-2 -2 31 31" className="pixel-icon" shapeRendering="crispEdges" aria-hidden="true"><defs><clipPath id={id}><rect x="-2" y={27-29*Math.max(0,Math.min(100,value))/100} width="31" height="29"/></clipPath></defs><path d={shape} fill="#302039" stroke="#140d21" strokeWidth="3"/><g clipPath={`url(#${id})`}><path d={shape} fill={colors[kind]??'#c799ff'}/>{kind==='money'&&<><path d="M3 9H25M4 20H24" stroke="#17613b" strokeWidth="2"/><path d="M12 10H17V18H11V13H17" stroke="#e5ffbc" strokeWidth="2" fill="none"/></>}{kind==='food'&&<><path d="M3 14H23" stroke="#54d145" strokeWidth="4"/><path d="M3 18H23" stroke="#94482e" strokeWidth="3"/><path d="M8 7H10M15 6H17" stroke="#fff3b4" strokeWidth="2"/></>}{kind==='mood'&&<path d="M8 8V14M18 8V14M9 18H17" stroke="#342223" strokeWidth="2"/>}<path d="M7 6H10" stroke="#fff7d5" strokeWidth="2"/></g><path d={shape} fill="none" stroke="#140d21" strokeWidth="2"/></svg>}
