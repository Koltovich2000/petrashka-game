import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import type {RoadRankingPeriod} from './roadWeek';

type RankEntry={name:string;place:number;distance:number;self:boolean};
type RankingPage={entries:RankEntry[];own:RankEntry|null;page:number;pages:number;now?:number;resetsAt?:number};
export type RoadRankingLoader=(page:number,period:RoadRankingPeriod,signal:AbortSignal)=>Promise<RankingPage>;
const periods={all:'Общий рейтинг',week:'Недельный рейтинг'} as const;

const scoreFormat=new Intl.NumberFormat('ru-RU');

function RankingRowDetails({entry,playerName}:{entry?:RankEntry|null;playerName:string}){
 return <>
  <strong>{entry?.place??'—'}</strong>
  <span className="arcade-ranking-name">
   <bdi>{entry?.name??playerName}</bdi>
   {(entry?.self??true)&&<small>Ты</small>}
  </span>
  <strong className="arcade-ranking-points">
   {entry?<>{scoreFormat.format(entry.distance)} <small>очк.</small></>:'—'}
  </strong>
 </>;
}

export function RoadRanking({playerName,load,onClose}:{playerName:string;load?:RoadRankingLoader;onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null);
 const title=useId();
 const [period,setPeriod]=useState<RoadRankingPeriod>('all');
 const [page,setPage]=useState(1);
 const [revision,retry]=useState(0);
 const [result,setResult]=useState<RankingPage|null>(null);
 const [pending,setPending]=useState(Boolean(load));
 const [failed,setFailed]=useState(false);
 useLayoutEffect(()=>{
  const node=dialog.current;
  node?.showModal();
  return()=>node?.close();
 },[]);
 useEffect(()=>{
  if(!load)return;
  const controller=new AbortController();
  let active=true;
  setPending(true);setFailed(false);
  const timeout=window.setTimeout(()=>controller.abort(),10000);
  void load(page,period,controller.signal).then(data=>{
   if(active)setResult(data);
  },()=>{if(active)setFailed(true);}).finally(()=>{
   window.clearTimeout(timeout);
   if(active)setPending(false);
  });
  return()=>{active=false;window.clearTimeout(timeout);controller.abort();};
 },[page,period,revision,load]);
 useEffect(()=>{
  if(result?.now===undefined||result.resetsAt===undefined)return;
  const reset=window.setTimeout(()=>{
   setResult(null);setPage(1);retry(previous=>previous+1);
  },Math.max(1,result.resetsAt-result.now));
  return()=>window.clearTimeout(reset);
 },[result]);
 const own=result?.own;
 const entries=result?.entries??[];
 const outsidePage=!entries.some(row=>row.self);
 const currentPage=result?.page??1,pages=result?.pages??1;
 return <dialog ref={dialog} className="arcade-ranking-dialog" aria-labelledby={title}
  onCancel={event=>event.preventDefault()}>
  <header>
   <h2 id={title}>Рейтинг</h2>
   <button type="button" className="arcade-ranking-close" aria-label="Закрыть рейтинг" onClick={onClose}>✕</button>
  </header>
  <div className="arcade-ranking-tabs" role="group" aria-label="Период рейтинга">
   {(Object.keys(periods) as RoadRankingPeriod[]).map(value=><button type="button" key={value}
    aria-pressed={value===period} onClick={()=>{
     if(value===period)return;
     setPeriod(value);setPage(1);setResult(null);setFailed(false);setPending(Boolean(load));
    }}>{periods[value]}</button>)}
  </div>
  {pending&&<p role="status">Загружаем рейтинг…</p>}
  {failed&&<div className="arcade-ranking-status"><p role="status">Не удалось загрузить рейтинг.</p>
   <button type="button" onClick={()=>retry(previous=>previous+1)}>Повторить</button></div>}
  {!load&&<p>Рейтинг доступен в Telegram.</p>}
  {!pending&&!failed&&result?.entries.length===0&&<p>Завершённых заездов пока нет.</p>}
  {entries.length>0&&<ol className="arcade-ranking-list" aria-label="Места игроков">
   {entries.map(row=><li key={row.place} className="arcade-ranking-row" data-self={row.self||undefined}>
    <RankingRowDetails entry={row} playerName={playerName}/>
   </li>)}
  </ol>}
  {pages>1&&<nav className="arcade-ranking-pages" aria-label="Страницы рейтинга">
   <button type="button" aria-label="Предыдущая страница рейтинга" disabled={pending||currentPage<=1} onClick={()=>setPage(currentPage-1)}>‹</button>
   <span>{currentPage} / {pages}</span>
   <button type="button" aria-label="Следующая страница рейтинга" disabled={pending||currentPage>=pages} onClick={()=>setPage(currentPage+1)}>›</button>
  </nav>}
  {outsidePage&&<div className="arcade-ranking-row arcade-ranking-own" data-self aria-label="Твоё место">
   <RankingRowDetails entry={own} playerName={playerName}/>
  </div>}
 </dialog>;
}
