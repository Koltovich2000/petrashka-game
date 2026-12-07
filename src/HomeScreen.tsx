import {activityReason,type FurnitureId,type Location} from './activities';
import {useEffect,useId,useRef,useState,type CSSProperties,type ReactNode,type RefObject} from 'react';
import {blocked,statLimit,feeling,gameDay,foodReason,hygieneMessage,type Action,type Game,type Stat} from './game';
import {BALANCE,TUTORIAL,type FoodId} from './balance';
import {beds} from './property';
import {FoodTray} from './FoodTray';
import {Room,type RoomActivityHandler} from './Room';
import type {FloorCoinCollector} from './RoomFloorCoin';
import type {SpeakerControls} from './useSpeaker';
import {PastelIcon} from './PastelIcon';
import ballArt from './assets/choices/ball.png';
import computerArt from './assets/choices/computer.png';
import {dogHungerLimit,dogSatiety,dogShelterAfter} from './dogSchedule';
import {formatDuration,remainingTime} from './duration';
import {sectionGuide,TutorialSpotlight} from './TutorialGuide';
import {PixelIcon} from './PixelIcon';
import type {Outfit} from './wardrobe';
import {apartmentCleanPrice,apartmentDirt,apartmentHealthLoss,apartmentNeedsCleaning} from './apartment';
import {ApartmentCleaningOffer} from './ApartmentSweep';
import {dailyDay} from './dailyTasks';
import {rubles} from './money';

const labels={dirty:'Хочу тёплый душ и пену!',happy:'Как же хорошо, что ты здесь!',normal:'Побудешь со мной немного?',sleep:'Тсс… Петрашке снятся облака',sick:'Мне бы немного лекарства…',hungry:'Кажется, пора перекусить!',tired:'Можно я немного посплю?',sad:'Обнимашки всё исправят',faint:'Петрашка в больнице'};
export const stats:{key:Stat;label:string;icon:string;color:string}[]=[
 {key:'health',label:'Здоровье',icon:'♥',color:'#ed526b'},
 {key:'food',label:'Сытость',icon:'🍔',color:'#ffbe4d'},
 {key:'mood',label:'Настроение',icon:'☺',color:'#9bd65a'},
 {key:'energy',label:'Энергия',icon:'ϟ',color:'#ce69ef'},
 {key:'hygiene',label:'Гигиена',icon:'🫧',color:'#61c9ee'},
];
const formatAmount=new Intl.NumberFormat('ru-RU');
const interval=`каждые ${formatDuration(BALANCE.tick)}`;
const foodEnergyLoss=`−${formatAmount.format(BALANCE.foodEnergyDecay)} пункта ${interval} без сна.`;
const moodHygieneLoss=`−${formatAmount.format(BALANCE.moodHygieneDecay)} пункта ${interval} без сна.`;
function statExplanation(key:Stat,game:Game){
 switch(key){
  case 'health':return `−${BALANCE.damagePerHour} пункта в час, если сытость или энергия держится на нуле дольше ${formatDuration(BALANCE.exhaustionGrace)}.`;
  case 'food':return foodEnergyLoss;
  case 'energy':return `${foodEnergyLoss} Во сне +${beds[game.bed].energy} в час.`;
  case 'hygiene':return moodHygieneLoss;
  case 'mood':return `${moodHygieneLoss} При гигиене 0% −${formatAmount.format(BALANCE.moodHygieneDecay+BALANCE.dirtyMoodDecay)} за тот же интервал.`;
 }
}
const actions=[
 ['feed','Покормить'],['play','Поиграть'],
] as const;
export type CareMode=typeof actions[number][0];
const playOptions=[{id:'ball',name:'Мячик',art:ballArt},{id:'computer',name:'Компьютер',art:computerArt}] as const;
function careGuide(game:Game,location:Location,feeding:boolean){
 if(game.tutorial===TUTORIAL.sandwich||game.tutorial===TUTORIAL.noodles){
  if(!feeding)return {target:'[data-guide-feed]',text:'Нажми «Покормить»'};
  const dish=game.tutorial===TUTORIAL.sandwich?'бутерброд':'лапшу';
  return {target:'.scene-feeding .scene-food-grid button',destination:'.feed-mouth-target',text:`Перетащи ${dish} ко рту Петрашки`};
 }
 if(game.tutorial===TUTORIAL.bath){
  if(game.roomAction?.kind==='bath')return {
   target:'.bath-sponge',destination:'.bath-head-bob > svg',scrub:true,
   text:`Мой Петрашку мочалкой туда и обратно. Гигиена ${Math.floor(game.hygiene)} / ${Math.min(100,statLimit(game,'hygiene'))}%`,
  };
  if(location!=='bathroom')return {target:'[data-guide-location="bathroom"]',text:'Открой «Ванную»'};
  return {target:'.object-bath',text:'Нажми на ванну'};
 }
 if(game.roomAction?.kind==='bath')return {target:'.bath-finish',text:'Готово! Нажми «Закончить»'};
 if(location!=='room')return {target:'[data-guide-location="room"]',text:'Вернись в «Комнату»'};
 return {target:'.object-bed',text:'Нажми на кровать, чтобы уложить Петрашку спать'};
}

interface Props {
 onActivity:RoomActivityHandler;onCancelActivity:()=>Promise<boolean>;
 onWashStroke:(id:string)=>void;onBallReturn:(id:string)=>void;onFeedDog:()=>void;
 onCollectCoin:FloorCoinCollector;
 onPigStroke:()=>Promise<boolean>;
 onSquashRoach:(index:number,day:number)=>Promise<boolean>;
 onCleanApartment:(day:number)=>Promise<boolean>;
 onTasks:()=>void; speaker:SpeakerControls; onComputerReady:(id:string)=>void; adminControls?:ReactNode;
 location:Location;onLocationChange:(location:Location)=>void; active:boolean; paused:boolean; wallTime:number; game:Game; outfit:Outfit; effect:string; gain:string; eatenFood:FoodId|null;
 ceilingLights:Partial<Record<Location,boolean>>;onCeilingLightChange:(location:Location,on:boolean)=>void;
 motionBusy:boolean; interact:(action:Action,food?:FoodId)=>void; setMotionBusy:(busy:boolean)=>void; onWake:()=>void;
 guideRoot?:RefObject<HTMLDivElement|null>;
 tourPreview?:{section:'clean'|'computer';onOpen:()=>void};
}

export function HomeScreen({location,onLocationChange,ceilingLights,onCeilingLightChange,active,paused,wallTime,game,outfit,effect,gain,eatenFood,motionBusy,interact,setMotionBusy,onWake,onActivity,onCancelActivity,onWashStroke,onBallReturn,onFeedDog,onCollectCoin,onPigStroke,onSquashRoach,onCleanApartment,onTasks,speaker,onComputerReady,guideRoot,tourPreview,adminControls}:Props){
 const [mode,setMode]=useState<CareMode|null>(null);
 const [cleanOffer,setCleanOffer]=useState(false);
 const [openStat,setOpenStat]=useState<Stat|'dog'|null>(null);
 const statDeck=useRef<HTMLElement>(null);
 const statHintId=useId();
 const [recovering,setRecovering]=useState<Set<Stat>>(()=>new Set());
 const previousGame=useRef(game);
 const recoveryTimers=useRef(new Map<Stat,number>());
 useEffect(()=>{
  const previous=previousGame.current;
  previousGame.current=game;
  if(!active)return;
  const gains=stats.filter(({key})=>game[key]>previous[key]);
  if(!gains.length)return;
  setRecovering(current=>new Set([...current,...gains.map(({key})=>key)]));
  for(const {key} of gains){
   window.clearTimeout(recoveryTimers.current.get(key));
   const timer=window.setTimeout(()=>{
    recoveryTimers.current.delete(key);
    setRecovering(current=>{
     const next=new Set(current);
     next.delete(key);
     return next;
    });
   },1400);
   recoveryTimers.current.set(key,timer);
  }
 },[active,game]);
 useEffect(()=>{
  const timers=recoveryTimers.current;
  return()=>{timers.forEach(timer=>window.clearTimeout(timer));timers.clear();};
 },[]);
 const state=feeling(game);
 const sleeping=game.sleepUntil!==null;
 const dirtDay=dailyDay(wallTime);
 const dirtLevel=apartmentDirt(game.apartment,dirtDay);
 const dirtHealthLoss=apartmentHealthLoss[dirtLevel];
 const sweeping=game.roomAction?.kind==='apartmentClean';
 const cleaningBusy=motionBusy||sleeping||Boolean(game.roomAction)||game.restUntil!==null;
 const cleaningReason=paused?'Игра на паузе':cleaningBusy?'Сначала завершите текущее занятие':
  !apartmentNeedsCleaning(game,dirtDay)?'В квартире чисто.':game.economy.balance<apartmentCleanPrice?`Не хватает ${rubles(apartmentCleanPrice-game.economy.balance)}.`:'';
 const dogFood=game.dogFood??0;
 const dogCare=game.dog?game.dogCare:null;
 const dogFoodLevel=dogCare?dogSatiety(dogCare,game.updated):null;
 const computerLesson=tourPreview?.section==='computer';
 const cleaningLesson=tourPreview?.section==='clean';
 useEffect(()=>{
  if(!active||state==='faint'||(!computerLesson&&(sleeping||game.roomAction)))setMode(null);
 },[active,sleeping,state,game.roomAction,computerLesson]);
 useEffect(()=>{setOpenStat(null);},[active,location]);
 useEffect(()=>{
  if(!openStat)return;
  const dismissOutside=(event:PointerEvent)=>{
   if(event.target instanceof Node&&!statDeck.current?.contains(event.target))setOpenStat(null);
  };
  const dismissOnEscape=(event:KeyboardEvent)=>{if(event.key==='Escape')setOpenStat(null);};
  document.addEventListener('pointerdown',dismissOutside,true);
  document.addEventListener('keydown',dismissOnEscape);
  return()=>{
   document.removeEventListener('pointerdown',dismissOutside,true);
   document.removeEventListener('keydown',dismissOnEscape);
  };
 },[openStat]);
 const particles=({heal:['✚','✦','✚'],wash:['🫧','🫧','💧'],play:['⚽','✦','★'],pet:['♥','♥','✦']} as Record<string,string[]>)[effect]??[];
 const execute=(action:Action)=>{
  if(action==='feed'||action==='play'||blocked(game,action))return;
  interact(action);
  setMode(null);
 };
 let speech=labels[state];
 let speechAction:{label:string;run:()=>void}|undefined;
 if(game.tutorial===0)speech='Ну всё, я в Москве. Денег ноль. И жрать хочется. Надо что-то придумать.';
 else if(game.tutorial===TUTORIAL.noodles)speech='Теперь хватит на лапшу. Надо поесть.';
 else if(game.floorMess[location])speech='Надо убрать какашки с пола.';
 else if(state==='hungry'&&!blocked(game,'feed')){
  if(mode!=='feed')speechAction={label:'Открыть еду',run:()=>setMode('feed')};
 }else if(state==='tired'&&!blocked(game,'sleep')){
  speechAction={label:'Уложить Петрашку спать',run:()=>execute('sleep')};
 }else{
  speech=hygieneMessage(game.hygiene)||speech;
  if(state==='dirty'&&!activityReason(game,'bath'))speechAction={
   label:'Начать мыться',
   run:()=>{setMode(null);onActivity('bath');},
  };
 }
 function feedAtMouth(id:FoodId){
  if(mode!=='feed'||motionBusy||foodReason(game,id))return;
  interact('feed',id);
  setMode(null);
 }
 const playReason=playOptions.map(({id})=>activityReason(game,id));
 const playTray=mode==='play'&&(computerLesson||!game.roomAction)&&<div className="scene-food scene-play" role="group" aria-label="Выбор игры">
  <div className="scene-food-grid">
   {playOptions.map(({id,name,art},index)=>{
    const reason=computerLesson?'':playReason[index];
    return <button key={id} type="button" data-guide-computer={id==='computer'||undefined}
     disabled={computerLesson?paused||id!=='computer':motionBusy||Boolean(reason)} title={reason||name}
     onClick={()=>{
      setMode(null);
      if(computerLesson)tourPreview.onOpen();
      else onActivity(id);
     }}>
     <span className="food-picture" aria-hidden="true"><img src={art} alt="" draggable={false}/></span><strong>{name}</strong>
     {reason&&<span className="play-reason">{reason}</span>}
    </button>;
   })}
  </div>
 </div>;
 const taskReward=Boolean(game.dailyRewards?.length);
 const statDetails=stats.find(({key})=>key===openStat);
 const displayedStats=dogFoodLevel===null?stats:[...stats,{key:'dog' as const,label:'Сытость собаки',color:'#ffc06d'}];
 const tasksControl=<button type="button" className="player-tasks" aria-label={taskReward?'Ежедневные задания, есть награда':'Ежедневные задания'}
  onClick={()=>{setOpenStat(null);onTasks();}}>
  <PastelIcon name="tasks"/>
  {taskReward&&<span className="task-reward-mark" aria-hidden="true">✓</span>}
 </button>;
 return <div className="home-layout">
  <section ref={statDeck} className="stat-deck" aria-label="Показатели" data-dog={dogFoodLevel!==null||undefined}>
   {displayedStats.map(({key,label,color})=>{
    const value=key==='dog'?dogFoodLevel??0:game[key];
    const open=openStat===key;
    return <button key={key} type="button" className="stat-card" aria-label={`${label} ${Math.floor(value)}%`} aria-expanded={open}
     aria-controls={open?statHintId:undefined} aria-describedby={open?statHintId:undefined}
     data-recovering={(key!=='dog'&&recovering.has(key))||undefined} style={{'--stat-color':color} as CSSProperties}
     onClick={()=>setOpenStat(current=>current===key?null:key)}>
     <PixelIcon kind={key}/><strong aria-hidden="true">{Math.floor(value)}%</strong>
     <progress aria-hidden="true" value={value} max={key==='dog'?100:statLimit(game,key)}/>
    </button>;
   })}
   {statDetails&&<div className="stat-hint" id={statHintId} role="status">
    <strong>{statDetails.label}</strong><span>{statExplanation(statDetails.key,game)}
     {statDetails.key==='health'&&dirtHealthLoss>0&&` Грязь в квартире отнимает ещё ${dirtHealthLoss} п. за сутки бодрствования.`}
    </span>
   </div>}
   {openStat==='dog'&&dogCare&&dogFoodLevel!==null&&<div className="stat-hint dog-care-panel" id={statHintId} role="group" aria-label="Уход за собакой">
    <div><strong>{dogCare.name?<><bdi>{dogCare.name}</bdi> · сытость</>:'Сытость собаки'} {dogFoodLevel}%</strong>
     {dogFoodLevel<=50&&<small className="dog-care-warning" data-hungry={dogFoodLevel===0||undefined}>
      {dogFoodLevel===0?'Покорми собаку. До приюта ':'Пора приготовить корм. До голода '}
      <span role="timer">{remainingTime(dogCare.lastFedAt+(dogFoodLevel===0?dogShelterAfter:dogHungerLimit),game.updated)}</span>
     </small>}
    </div>
    <button type="button" disabled={!dogFood||dogFoodLevel===100} onClick={onFeedDog}>
     {dogFood?`Дать корм · ${dogFood} порц.`:'Корм в магазине'}
    </button>
   </div>}
  </section>
  <Room onComputerReady={onComputerReady} speaker={speaker} tasksControl={tasksControl} playTray={playTray} location={location} onLocationChange={onLocationChange} onCollectCoin={onCollectCoin}
   onSquashRoach={onSquashRoach} onPigStroke={onPigStroke} paused={paused} ceilingLights={ceilingLights} onCeilingLightChange={onCeilingLightChange}
   onEnterRoom={()=>{setMode(null);onLocationChange('room');}} foodTray={mode==='feed'&&!blocked(game,'feed')?<FoodTray game={game} onFeed={feedAtMouth}/>:null} game={game} onActivity={onActivity} onCancelActivity={onCancelActivity} onWashStroke={onWashStroke} onBallReturn={onBallReturn} hygiene={game.hygiene} onWake={onWake} active={active} wallTime={wallTime} outfit={outfit} state={state} status={labels[state]} speech={speech} speechAction={speechAction} effect={effect} gain={gain} eatenFood={eatenFood} particles={particles} sleeping={sleeping} day={gameDay(game)} onBusy={setMotionBusy} careMode={mode} onCare={execute} canSleep={!blocked(game,'sleep')} canPet={!blocked(game,'pet')}/>
  {!game.dog&&game.dogCare?.diedAt!=null&&<p className="dog-care-panel" role="status">Собака умерла от голода. В магазине можно приютить нового питомца.</p>}
  <section className="quick-care" aria-label="Действия">
   <div className="quick-actions">
    {actions.map(([key,label])=>{
     const previewPlay=key==='play'&&computerLesson;
     const reason=key==='play'?(!previewPlay&&playReason[0]===playReason[1]?playReason[0]:''):blocked(game,key);
     return <button key={key} data-action={key} data-guide-feed={key==='feed'||undefined}
      aria-pressed={mode===key} disabled={previewPlay?paused:motionBusy||Boolean(reason)}
      title={reason||label} onClick={()=>setMode(mode===key?null:key)}>
      <PastelIcon name={key}/><strong>{label}</strong>{reason&&<small>{reason}</small>}
     </button>;
    })}
    {!sleeping&&game.tutorial===TUTORIAL.done&&
     <button type="button" className="sleep-start" data-action="sleep" disabled={Boolean(blocked(game,'sleep'))}
      title={sweeping?'Петрашка убирает квартиру':game.roomAction?'Прервать занятие и лечь спать':'Уложить Петрашку спать'} onClick={()=>execute('sleep')}>
      <PastelIcon name="sleep"/><strong>Спать</strong>{game.roomAction&&!sweeping&&<small>Прервёт занятие</small>}
     </button>}
    {game.tutorial===TUTORIAL.done&&<button type="button" data-action="clean" disabled={paused||(!cleaningLesson&&cleaningBusy)}
     aria-label={sweeping?'Уборка в процессе':'Уборка'} onClick={()=>{
      setMode(null);
      if(cleaningLesson)tourPreview.onOpen();
      else setCleanOffer(true);
     }}>
     <PastelIcon name="clean"/><strong>{sweeping?'Убирается':'Уборка'}</strong>
    </button>}
   </div>
   {adminControls&&<div className="quick-admin">{adminControls}</div>}
  </section>
  {active&&cleanOffer&&<ApartmentCleaningOffer level={dirtLevel} healthLoss={dirtHealthLoss} reason={cleaningReason}
   onClose={()=>setCleanOffer(false)} onStart={()=>onCleanApartment(dirtDay)}/>}
  {guideRoot&&active&&<TutorialSpotlight root={guideRoot} step={tourPreview
   ?sectionGuide(tourPreview.section,mode==='play')
   :careGuide(game,location,mode==='feed'&&!blocked(game,'feed'))}/>}
 </div>;
}
