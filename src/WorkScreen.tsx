import {useEffect,useState} from 'react';
import {ErrorNotice} from './ErrorNotice';
import {serverNow} from './gameClock';
import {rubles} from './money';
import type {Game} from './game';
import {SecretPig} from './SecretPig';
import {canBuyPig,canStrokePig,jobs,moscowWorkDay,nextWorkDay,ownsPig,pigPrice,pigRestUntil,type JobId} from './work';
import './work.css';

function countdown(ms:number){
 const seconds=Math.max(0,Math.ceil(ms/1000));
 const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),rest=seconds%60;
 return hours?`${hours} ч ${String(minutes).padStart(2,'0')} мин`:`${String(minutes).padStart(2,'0')}:${String(rest).padStart(2,'0')}`;
}

export function WorkScreen({game,level,active,onJob,onBuyPig,onPigStroke}:{
 game:Game;level:number;active:boolean;onJob:(id:JobId)=>Promise<boolean>;
 onBuyPig:()=>Promise<boolean>;onPigStroke:()=>Promise<boolean>;
}){
 const [now,setNow]=useState(serverNow());
 const [feedback,setFeedback]=useState('');
 const [jobError,setJobError]=useState('');
 const [busyJob,setBusyJob]=useState<JobId>();
 const [pigPurchase,setPigPurchase]=useState<'idle'|'pending'|'failed'>('idle');
 useEffect(()=>{
  if(!active)return;
  const timer=window.setInterval(()=>setNow(serverNow()),1000);
  setNow(serverNow());
  return()=>window.clearInterval(timer);
 },[active]);
 const canAct=active&&game.health>0&&!game.hospital&&!game.roomAction&&game.sleepUntil===null&&game.restUntil===null;
 const pigOwned=ownsPig(game.work);
 async function purchasePig(){
  if(!active||!canBuyPig(game)||pigPurchase==='pending')return;
  setPigPurchase('pending');
  try{setPigPurchase(await onBuyPig()?'idle':'failed');}
  catch{setPigPurchase('failed');}
 }
 async function claim(id:JobId){
  if(busyJob)return;
  setBusyJob(id);setFeedback('');setJobError('');
  try{
   if(await onJob(id))setFeedback(`Смена завершена: +${rubles(jobs[id].pay)}!`);
   else setJobError('Не удалось завершить смену.');
  }catch{setJobError('Не удалось завершить смену.');}
  finally{setBusyJob(undefined);}
 }
 return <section className="work-screen" aria-labelledby="work-title">
  <header className="work-heading"><div><span className="work-kicker">ЗАРАБОТОК</span><h1 id="work-title">Работа</h1></div></header>
  <div className="work-card pig-card">
   <h2>Тайный свин</h2>
   <p>Проведи по пузику свина. За два поглаживания 1 рубль.</p>
   <SecretPig enabled={active&&canStrokePig(game)} restUntil={pigRestUntil(game.work)} onStroke={pigOwned?onPigStroke:undefined}/>
   <button type="button" className="pig-buy-button" disabled={!active||!canBuyPig(game)||pigPurchase==='pending'} onClick={()=>void purchasePig()}>
    {pigOwned?'✓ Куплено':pigPurchase==='pending'?'Покупаем…':`Купить · ${rubles(pigPrice)}`}
   </button>
   {!pigOwned&&game.economy.balance<pigPrice&&<p>Не хватает {rubles(pigPrice-game.economy.balance)}.</p>}
  </div>
  <h2 className="work-more-title">Другие профессии</h2>
  <div className="work-jobs">{(Object.keys(jobs) as JobId[]).map(id=>{
   const job=jobs[id],claimed=game.work?.[id==='courier'?'courierDay':'gardenerDay']===moscowWorkDay(now);
   return <article className="work-card work-job" key={id}>
    <span className="work-job-icon" aria-hidden="true">{job.icon}</span><div><h3>{job.name}</h3><p>{job.description}</p><small>{level<4?'Откроется на 4 уровне':claimed?`Новая смена через ${countdown(nextWorkDay(now)-now)}`:'Одна смена в день'}</small></div>
    <button type="button" disabled={level<4||claimed||!canAct||Boolean(busyJob)} onClick={()=>void claim(id)}>{level<4?'🔒 4 уровень':claimed?'Выполнено':`Заработать ${rubles(job.pay)}`}</button>
   </article>;
  })}</div>
  {feedback&&<p className="work-feedback" role="status">{feedback}</p>}
  <ErrorNotice message={jobError||(!pigOwned&&pigPurchase==='failed'?'Не удалось купить свина. Попробуй ещё раз.':'')}/>
 </section>;
}
