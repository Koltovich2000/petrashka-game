import {useId} from 'react';

const marks={
 clock:'M12 6V12L16 14',
 cancel:'M8 8L16 16M16 8L8 16',
 finish:'M7 12L10.5 15.5L17 8.5',
 stand:'M12 16V8M8 11L12 7L16 11',
};

export function ActivityIcon({name}:{name:keyof typeof marks}){
 const shade=useId();
 return <svg className="game-icon activity-icon" viewBox="0 0 24 24" aria-hidden="true">
  <defs><linearGradient id={shade} x2="0" y2="1"><stop stopColor="#e9b9ff"/><stop offset="1" stopColor="#9651d3"/></linearGradient></defs>
  <circle cx="12" cy="12" r="10.4" fill={`url(#${shade})`} stroke="#321348" strokeWidth="1.6"/>
  <path d="M5.5 9Q7 5.2 11 4.7" fill="none" stroke="#fff0ff" strokeWidth="1.3" strokeLinecap="round"/>
  <path d={marks[name]} fill="none" stroke="#482461" strokeWidth="3.1" strokeLinecap="round" strokeLinejoin="round"/>
  <path d={marks[name]} fill="none" stroke={name==='clock'?'#ffebff':'#fff1a7'} strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/>
 </svg>;
}
