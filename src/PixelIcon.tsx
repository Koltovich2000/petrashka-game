import {useId,type ReactNode} from 'react';
import energy from './assets/activity/energy.png';

type IconArt={outline:string;light:string;shade:string;details:ReactNode};
const icons:Record<string,IconArt>={
 health:{
  outline:'M2 9C2 4 8 2 12 6L14 8L16 6C20 2 26 4 26 9C26 14 21 18 14 24C7 18 2 14 2 9Z',
  light:'#ff8da2',shade:'#ed3c70',
  details:<>
   <path d="M5 10C5 7 8 6 10 7" fill="none" stroke="#ffe0dd" strokeWidth="2" strokeLinecap="round"/>
   <path d="M5 14Q10 19 14 21Q19 17 22 13" fill="none" stroke="#f95c88" strokeWidth="1.4" strokeLinecap="round"/>
  </>,
 },
 food:{
  outline:'M3 11C3 6 8 3 14 3S25 6 25 11L24 13Q27 14 25 17L24 18Q26 20 24 22Q22 25 14 25Q6 25 4 22Q2 20 4 18L3 17Q1 14 4 13Z',
  light:'#ffe094',shade:'#ee8d32',
  details:<>
   <path d="M3 13H25L24 16L20 17L16 15L12 17L8 16L4 17Z" fill="#6ccc47"/>
   <path d="M4 17H24V20H4Z" fill="#8f4791"/>
   <path d="M7 8L9 7M13 6H14M18 7L20 8" stroke="#fff4cc" strokeWidth="1.5" strokeLinecap="round"/>
   <path d="M7 22Q14 24 21 22" fill="none" stroke="#ffba58" strokeWidth="1.3" strokeLinecap="round"/>
  </>,
 },
 mood:{
  outline:'M14 2A12 12 0 1 1 14 26A12 12 0 0 1 14 2Z',
  light:'#ffec8c',shade:'#ffbd2b',
  details:<>
   <path d="M6 9Q8 5 13 5" fill="none" stroke="#fff7cf" strokeWidth="1.8" strokeLinecap="round"/>
   <ellipse cx="9.5" cy="12.5" rx="1.4" ry="1.9" fill="#3c2053"/>
   <ellipse cx="18.5" cy="12.5" rx="1.4" ry="1.9" fill="#3c2053"/>
   <path d="M9 17Q14 22 19 17" fill="none" stroke="#3c2053" strokeWidth="1.8" strokeLinecap="round"/>
  </>,
 },
 hygiene:{
  outline:'M14 2C17 8 24 12 24 18C24 23 20 26 14 26S4 23 4 18C4 12 11 8 14 2Z',
  light:'#a9f3fd',shade:'#39b9f4',
  details:<>
   <path d="M11 9C9 12 7 15 7 18" fill="none" stroke="#f4fbff" strokeWidth="1.8" strokeLinecap="round"/>
   <path d="M10 22Q15 25 20 21" fill="none" stroke="#81e8fd" strokeWidth="1.6" strokeLinecap="round"/>
  </>,
 },
 dog:{
  outline:'M6 7Q9 3 14 3Q19 3 22 7Q25 7 26 11L26 17Q25 20 22 19Q20 25 14 25Q8 25 6 19Q3 20 2 17V11Q3 7 6 7Z',
  light:'#ffd6a2',shade:'#ee9b56',
  details:<>
   <path d="M6 8Q3 9 3 13V16Q4 19 6 17L8 9ZM22 8Q25 9 25 13V16Q24 19 22 17L20 9Z" fill="#99533c"/>
   <path d="M7 17Q8 13 14 15Q20 13 21 17Q21 23 14 23Q7 23 7 17Z" fill="#ffe5bf"/>
   <path d="M9 11V12M19 11V12" stroke="#321940" strokeWidth="2.2" strokeLinecap="round"/>
   <path d="M11 16Q14 14 17 16Q16 19 14 19Q12 19 11 16Z" fill="#432345"/>
   <path d="M12 21Q14 22 16 21" fill="none" stroke="#91446b" strokeWidth="1.3" strokeLinecap="round"/>
   <path d="M10 7Q13 5 16 6" fill="none" stroke="#ffe9cc" strokeWidth="1.5" strokeLinecap="round"/>
  </>,
 },
 money:{
  outline:'M2 8H5V4H23V8H26V23H2Z',
  light:'#a3f1ae',shade:'#4ccb82',
  details:<>
   <path d="M4 9H24M4 20H24" stroke="#27754e" strokeWidth="1.7"/>
   <path d="M12 10H17V18H11V13H17" stroke="#e5ffbc" strokeWidth="1.8" fill="none"/>
  </>,
 },
};

export function PixelIcon({kind,value=100}:{kind:string;value?:number}){
 const id=useId();
 const fill=Math.max(0,Math.min(100,value));
 const clipTop=28-28*fill/100;
 const art=icons[kind]??icons.mood;
 if(kind==='energy')return <svg viewBox="-1 -1 30 30" className="pixel-icon" aria-hidden="true">
  {fill<100&&<>
   <defs><clipPath id={id}><rect y={clipTop} width="28" height="28"/></clipPath></defs>
   <image href={energy} x="2" width="24" height="28" style={{filter:'grayscale(1) brightness(.46)'}}/>
  </>}
  <image href={energy} x="2" width="24" height="28" clipPath={fill<100?`url(#${id})`:undefined}/>
 </svg>;
 return <svg viewBox="-1 -1 30 30" className="pixel-icon" aria-hidden="true">
  <defs>
   <linearGradient id={id} x2="0" y2="1"><stop stopColor={art.light}/><stop offset="1" stopColor={art.shade}/></linearGradient>
   {fill<100&&<clipPath id={id+'-fill'}><rect y={clipTop} width="28" height="28"/></clipPath>}
  </defs>
  {fill<100&&<path d={art.outline} fill="#37284b"/>}
  <g clipPath={fill<100?`url(#${id}-fill)`:undefined}>
   <path d={art.outline} fill={`url(#${id})`}/>
   {art.details}
  </g>
  <path d={art.outline} fill="none" stroke="#301746" strokeWidth="2" strokeLinejoin="round"/>
 </svg>;
}
