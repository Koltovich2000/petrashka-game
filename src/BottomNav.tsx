import {PastelIcon} from './PastelIcon';

export const gameTabs=[
 {id:'wardrobe',label:'Гардероб'},
 {id:'range',label:'Полигон'},
 {id:'room',label:'Главная'},
 {id:'work',label:'Работа'},
 {id:'shop',label:'Магазин'},
 {id:'gifts',label:'Подарки'},
] as const;
export type GameTab=typeof gameTabs[number]['id'];

export function BottomNav({current,disabled,onSelect}:{current:GameTab;disabled:(tab:GameTab)=>boolean;onSelect:(tab:GameTab)=>void}){
 return <nav className="bottom-nav" aria-label="Разделы игры"><div>
  {gameTabs.filter(tab=>tab.id!=='gifts').map(tab=><button key={tab.id} type="button" data-guide-tab={tab.id}
   className={tab.id==='range'?'range-tab':undefined}
   disabled={disabled(tab.id)} aria-current={current===tab.id?'page':undefined} onClick={()=>onSelect(tab.id)}>
   <PastelIcon name={tab.id}/><span>{tab.label}</span>
  </button>)}
 </div></nav>;
}
