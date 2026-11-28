import {useRef,useState} from 'react';
import {rubles} from './economy';
import type {Game} from './game';
import {hospitalQuote,hospitalRules,type Hospital} from './hospital';
import {PixelAvatar} from './PixelAvatar';
import {defaultOutfit} from './wardrobe';
import {hospitalAdController,type HospitalAds} from './hospitalAds';
import {closeTelegramApp} from './telegram';
import './hospital.css';

function HospitalScene(){
 return <svg viewBox="0 52 640 235" role="img" aria-label="Петрашка на больничной койке. Рядом врач и монитор сердцебиения" className="hospital-art">
  <path fill="#252f50" d="M0 0H640V326H0z"/><path fill="#17223a" d="M0 246H640V326H0z"/>
  <path fill="#34466a" d="M0 42H640V50H0zM0 179H640V186H0zM0 238H640V246H0z"/>
  <path fill="#a2b8ed" opacity=".13" d="M280 84H358L426 266H205Z"/>
  <path fill="#252f50" stroke="#141c32" strokeWidth="5" d="M316 52H324V67H341Q355 67 362 83H279Q285 67 299 67H316Z"/>
  <path d="M285 83H356" stroke="#e0ebff" strokeWidth="6" strokeLinecap="round"/>
  <path fill="#768baf" stroke="#121e35" strokeWidth="6" d="M42 69H183V151H42z"/>
  <path fill="#c3d9eb" d="M52 79H173V140H52z"/><path stroke="#6d86ae" strokeWidth="6" d="M112 79V140M52 111H173"/>
  <path fill="#101827" stroke="#7294b9" strokeWidth="5" d="M417 71H553V137H417z"/>
  <path fill="#5a7797" d="M480 140H490V202H480zM456 202H514V211H456z"/>
  <path fill="#394b6d" stroke="#141c32" strokeWidth="5" d="M443 211H530V282H443Z"/>
  <path stroke="#879fca" strokeWidth="5" d="M453 227H520M453 248H520"/>
  <path className="hospital-pulse" fill="none" stroke="#8dffbb" strokeWidth="3" d="M427 107H455L463 98L470 115L480 82L491 122L499 107H543"/>
  <g stroke="#20243f" strokeWidth="5" strokeLinejoin="round">
   <path fill="#d5e0ee" d="M349 202L365 171H406L425 199L419 245H357z"/>
   <path fill="#e6ae88" d="M367 144H402V170L393 184H373L364 170z"/>
   <path fill="#eef6ff" d="M360 144V130L369 117H398L408 130V147H360z"/>
   <path fill="#5dc7bd" d="M369 163H399V176L389 182H374z"/>
   <path stroke="#cf596a" d="M384 123V140M376 131H392"/>
   <path stroke="#84a5c5" d="M381 194L389 236M397 192L389 214"/>
   <path fill="#7b91b0" d="M62 227H75V283H62zM387 227H400V283H387z"/>
   <path fill="#b2cae4" d="M71 214L118 177H339L396 217V250H71z"/>
   <path fill="#eff5ff" d="M80 212L117 182H205L164 223H80z"/>
  </g>
  <svg x="111" y="137" width="85" height="85" viewBox="0 0 85 85" className="hospital-head">
   <PixelAvatar outfit={defaultOutfit} state="sleep" viewBox="21 -3 58 58"/>
  </svg>
  <path fill="#86b4d7" stroke="#20314c" strokeWidth="5" d="M159 217L197 184H340L397 219V249H157z"/>
  <path fill="none" stroke="#b9d8ed" strokeWidth="5" d="M174 219H386M195 188L161 219"/>
 </svg>;
}

function HospitalIcon({name}:{name:'hospital'|'cross'|'bed'|'coins'|'wallet'|'video'}){
 return <svg viewBox="0 0 32 32" aria-hidden="true" className={'hospital-icon hospital-icon-'+name}>
  {name==='hospital'&&<>
   <path d="M2 29V14H9V7H13V3H19V7H23V14H30V29Z" fill="#769ace" stroke="#252d56" strokeWidth="2"/>
   <path d="M5 18h3m16 0h3M5 24h3m16 0h3M14 28v-6h4v6" fill="none" stroke="#d3edff" strokeWidth="3"/>
   <path d="M16 7v11m-5-5.5h10" stroke="#fa8e9a" strokeWidth="3"/>
  </>}
  {name==='cross'&&<path d="M12 3h8v9h9v8h-9v9h-8v-9H3v-8h9z" fill="#fa818e" stroke="#392b49" strokeWidth="2"/>}
  {name==='bed'&&<>
   <path d="M4 25V9m24 16V16M4 23h24" stroke="#c5dbff" strokeWidth="3" strokeLinecap="round"/>
   <path d="M6 13q0-3 4-3t4 3v4H6z" fill="#edf3ff"/>
   <path d="M13 15h13v6H6v-4h7z" fill="#81b7e9"/>
  </>}
  {name==='coins'&&<g fill="#ffc463" stroke="#47321f" strokeWidth="1.8">
   <path d="M12 8h15v11c0 5-15 5-15 0z"/><ellipse cx="19.5" cy="8" rx="7.5" ry="4"/>
   <path d="M12 13c0 5 15 5 15 0M4 19h16v6c0 5-16 5-16 0z"/><ellipse cx="12" cy="19" rx="8" ry="4"/>
  </g>}
  {name==='wallet'&&<>
   <rect x="3" y="7" width="25" height="20" rx="4" fill="#86b4da" stroke="#c9e6ff" strokeWidth="2"/>
   <path d="M20 14h9v8h-9a4 4 0 0 1 0-8z" fill="#485678"/><circle cx="21" cy="18" r="1.5" fill="#f3f4ff"/>
  </>}
  {name==='video'&&<>
   <rect x="3" y="7" width="26" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="2"/>
   <path d="m13 11 8 5-8 5zM7 10h2v3H7zm0 8h2v3H7zm16-8h2v3h-2zm0 8h2v3h-2z" fill="currentColor"/>
  </>}
 </svg>;
}

function durationLabel(ms:number){
 const minutes=Math.max(0,Math.floor(ms/60_000));
 const days=Math.floor(minutes/1440);
 const hours=Math.floor(minutes/60)%24;
 return [days>0&&days+' д.',hours>0&&hours+' ч.',minutes%60+' мин.'].filter(Boolean).join(' ');
}

export function HospitalScreen({game,hospital,error,paymentPending,ads,onPayDebt,onStartAd,onCancelAd,onSync}:{
 game:Game;hospital:Hospital;error:string;paymentPending:boolean;
 ads?:HospitalAds;
 onPayDebt:(startedAt:number,cost:number,balance:number)=>Promise<boolean>;
 onStartAd:(startedAt:number)=>Promise<string|undefined>;
 onCancelAd:(attempt:string)=>Promise<void>;
 onSync:()=>Promise<unknown>;
}){
 const inProgress=useRef(false);
 const [busy,setBusy]=useState(false);
 const [collapsed,setCollapsed]=useState(false);
 const [message,setMessage]=useState('');
 const quote=hospitalQuote(game,hospital);
 const remaining=Math.max(0,hospitalRules.ads-(ads?.watched??0));

 async function payDebt(){
  if(inProgress.current||paymentPending)return;
  inProgress.current=true;setBusy(true);setMessage('');
  try{
   if(!await onPayDebt(hospital.startedAt,hospital.cost,game.economy.balance))setMessage('Проверь расчёт и нажми ещё раз.');
  }finally{
   inProgress.current=false;setBusy(false);
  }
 }

 async function watchAd(){
  if(inProgress.current||paymentPending||!ads||ads.pending)return;
  inProgress.current=true;setBusy(true);setMessage('');
  let attempt:string|undefined;
  try{
   const controller=await hospitalAdController(ads.blockId);
   attempt=await onStartAd(hospital.startedAt);
   if(!attempt){
    setMessage('Не удалось начать просмотр. Попробуй ещё раз.');
    return;
   }
   const result=await controller.show();
   if(!result.done||result.error){
    await onCancelAd(attempt);
    setMessage('Просмотр не завершён. Попробуй ещё раз.');
   }else await onSync();
  }catch{
   if(attempt)await onCancelAd(attempt);
   setMessage('Реклама сейчас недоступна. Попробуй позже.');
  }finally{
   inProgress.current=false;setBusy(false);
  }
 }

 return <main className="app hospital-screen" aria-label="Больница">
  <div className="hospital-toolbar">
   <HospitalIcon name="hospital"/>
   <button type="button" className="hospital-close" disabled={busy} onClick={()=>{
    if(collapsed)setCollapsed(false);
    else if(!closeTelegramApp())setCollapsed(true);
   }}>{collapsed?'Открыть выписку':<><span aria-hidden="true">×</span> Закрыть</>}</button>
  </div>
  <HospitalScene/>
  {!collapsed&&<section className="hospital-card" aria-labelledby="hospital-title">
   <div className="hospital-card-emblem"><HospitalIcon name="cross"/></div>
   <div className="hospital-card-heading">
    <h1 id="hospital-title">Выписка Петрашки</h1>
    <p>Первый час — {rubles(hospitalRules.rate)} сразу.<br/>Далее по {rubles(hospitalRules.rate)} каждый час.</p>
   </div>
   <dl className="hospital-totals">
    <div><HospitalIcon name="bed"/><div><dt>В больнице</dt><dd>{durationLabel(game.updated-hospital.startedAt)}</dd></div></div>
    <div><HospitalIcon name="coins"/><div><dt>Долг к оплате</dt><dd className="medical-cost">{rubles(quote.due)}</dd></div></div>
   </dl>
   <dl className="hospital-wallet">
    <div><HospitalIcon name="wallet"/><dt>Баланс сейчас</dt><dd>{rubles(game.economy.balance)}</dd></div>
   </dl>
   {quote.due>0&&<details className="hospital-details">
    <summary>Что спишется при выписке</summary>
    <dl>
     {hospital.cost!==quote.due&&<div><dt>Стоимость лечения</dt><dd>{rubles(hospital.cost)}</dd></div>}
     <div><dt>Спишется с баланса</dt><dd>{rubles(quote.cash)}</dd></div>
     <div><dt>Баланс после оплаты</dt><dd>{rubles(quote.balanceAfter)}</dd></div>
    </dl>
   {quote.sales.length>0&&<section aria-labelledby="hospital-sales-title">
    <h3 id="hospital-sales-title">Вещи, которые продадутся при оплате долга</h3>
    <ul className="hospital-sales">{quote.sales.map(item=><li key={item.kind==='clothing'?item.category+item.index:item.id}>
     {item.name} · {rubles(item.price)}
    </li>)}</ul>
   </section>}
   {quote.writtenOff>0&&<p>При оплате долга остаток в {rubles(quote.writtenOff)} спишется после выписки.</p>}
   </details>}
   {(hospital.balanceSpent>0||hospital.sales.length>0)&&<p>
    Ранее списано {rubles(hospital.balanceSpent)}{hospital.sales.length>0&&' и продано: '+hospital.sales.map(item=>item.name).join(', ')}.
    Выписка без потерь вернёт эти деньги и вещи.
   </p>}
   {paymentPending&&<p role="status">Ждём подтверждение предыдущей оплаты от Telegram.</p>}
   {ads?.pending&&!busy&&!paymentPending&&<p role="status">Ждём подтверждение просмотра. Если оно не придёт, попробуй ещё раз, когда кнопка станет доступна.</p>}
   {message&&!paymentPending&&!ads?.pending&&<p role="status">{message}</p>}
   {error&&<p role="alert">{error}</p>}
   <div className="hospital-actions">
    <button type="button" className="hospital-next" disabled={busy||paymentPending} onClick={()=>void payDebt()}><HospitalIcon name="coins"/>Оплатить долг</button>
    <button type="button" className="hospital-ad" disabled={busy||paymentPending||!ads||ads.pending}
     aria-label={`Смотреть рекламу. Осталось просмотров: ${remaining}`} aria-describedby="hospital-ad-help"
     onClick={()=>void watchAd()}><HospitalIcon name="video"/>{remaining}</button>
   </div>
   <p className="hospital-ad-help" id="hospital-ad-help" role="status">
    {ads?`Выписка без потерь за рекламу · ${ads.watched}/${hospitalRules.ads} просмотрено`:'Реклама сейчас недоступна. Можно выписаться за игровые рубли.'}
   </p>
  </section>}
 </main>;
}
