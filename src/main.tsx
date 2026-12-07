import {initializeMenuSound} from './menuSound';
import {useAudioSettings} from './audioSettings';
import {DogShelterNotice} from './DogShelterNotice';
import {ErrorNotice} from './ErrorNotice';
import {serverNow} from './gameClock';
import {WaterPaintContext} from './WaterPaintContext';
import {useWaterPaint} from './useWaterPaint';
import {RenameDialog} from './RenameDialog';
import {TadsBanner} from './TadsBanner';
import {lightweightEffects} from './performance';
import {NotificationSettings} from './NotificationSettings';
import {beds} from './property';
import {activityReason,activities,computerXP,isLocation,type ActivityKind,type Location} from './activities';
import {TUTORIAL,type FoodId} from './balance';
import {PlayerBar} from './PlayerBar';
import {DailyNotebook,WorldNotice} from './GameEvents';
import {sectionGuide,TourDialog,TutorialSpotlight} from './TutorialGuide';
import {isTourSection,type TourSection} from './tutorial';
import {hairWetness} from './hair';
import {BottomNav,gameTabs as tabs,type GameTab} from './BottomNav';
import {Intro} from './Intro';
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import {blocked, hygieneStage, hygieneMessage, parseSave, LAST_INTRO_SCENE, type Action } from './game';
import { authenticateTelegram, initTelegram, inTelegram, haptic, onTelegramLifecycle, type TelegramProfile } from './telegram';
import './style.css';
import './redesign.css';
import './pastel-theme.css';
import { getSoundContext, sound, initializeSoundLifecycle, setSoundAppActive } from './sound';
import {playRoomSound} from './roomSoundEffects';
import { catalog,starterCloset,type Category } from './wardrobe';
import { HomeScreen,stats } from './HomeScreen';
import {rubles,playerLevel} from './economy';
import {useGameState} from './useGameState';
import {useBackgroundMusic} from './useBackgroundMusic';
import {useSpeaker} from './useSpeaker';
import type {ArcadeCommand} from './ComputerArcade';
import type {RoadRankingLoader} from './RoadRanking';
import {defaultCharacterName,parseCharacterName} from './characterName';
import {floorCoinReward} from './floorCoin';
import {FloorCoinFlight,type FloorCoinFlightPath} from './RoomFloorCoin';
import {addMoney} from './money';
import {ownsPig,pigRestUntil,type JobId} from './work';
import {giftSpotlightPrefix} from './world';
const Shop=lazy(()=>import('./Shop').then(m=>({default:m.Shop})));
const Wardrobe=lazy(()=>import('./WardrobeScreen').then(m=>({default:m.Wardrobe})));
const RangeScreen=lazy(()=>import('./RangeScreen').then(m=>({default:m.RangeScreen})));
const GiftsScreen=lazy(()=>import('./GiftsScreen').then(m=>({default:m.GiftsScreen})));
const WorkScreen=lazy(()=>import('./WorkScreen').then(m=>({default:m.WorkScreen})));
const AdminPanel=lazy(()=>import('./AdminPanel').then(m=>({default:m.AdminPanel})));
const AdminDashboard=lazy(()=>import('./AdminDashboard').then(m=>({default:m.AdminDashboard})));
const SoundSettings=lazy(()=>import('./SoundSettings').then(m=>({default:m.SoundSettings})));
const HospitalScreen=lazy(()=>import('./HospitalScreen').then(m=>({default:m.HospitalScreen})));
const loadComputerArcade=()=>import('./ComputerArcade');
const ComputerArcade=lazy(()=>loadComputerArcade().then(m=>({default:m.ComputerArcade})));
document.documentElement.dataset.effects=lightweightEffects?'light':'full';
function App({profile}: {profile?:TelegramProfile}){
 const {settings:audioSettings,change:changeVolume,save:saveVolume}=useAudioSettings(profile?.id);
 const playerId=profile?.id;
 const gameToken=profile?.gameToken;
 const loadRoadRanking:RoadRankingLoader=useCallback(async(page,period,signal)=>{
  const response=await fetch('/api/game',{
   method:'POST',signal,headers:{'Content-Type':'application/json',Authorization:`Bearer ${gameToken}`},
   body:JSON.stringify({location:'room',command:{kind:'roadRanking',period,page}}),
  });
  if(!response.ok)throw new Error('Road ranking unavailable');
  return response.json();
 },[gameToken]);
 const localAdmin=import.meta.env.DEV&&!inTelegram;
 const suffix=playerId?`:telegram:${playerId}`:'';
 const locationKey='petrashka:location'+suffix;
 const [location,setLocation]=useState<Location>(()=>{
  try{const saved=localStorage.getItem(locationKey);return isLocation(saved)?saved:'room';}
  catch{return 'room';}
 });
 const locationRef=useRef(location);
 const [ceilingLights,setCeilingLights]=useState<Partial<Record<Location,boolean>>>({});
 function changeLocation(next:Location){
  setActivityError(null);
  setPigNotice(0);
  locationRef.current=next;
  setLocation(next);
  try{localStorage.setItem(locationKey,next);}catch{/* The current scene is still available. */}
 }

 const [screen,setScreen]=useState<typeof tabs[number]['id']>('room');
 const [arcadeSessionId,setArcadeSessionId]=useState<string|null>(null);
 const [visited,setVisited]=useState<ReadonlySet<string>>(()=>new Set(['room']));
 useEffect(()=>{setVisited(previous=>previous.has(screen)?previous:new Set([...previous,screen]));},[screen]);
 const [renameOpen,setRenameOpen]=useState(false);
 const [notebook,setNotebook]=useState(false);
 const [adminOpen,setAdminOpen]=useState(false);
 const [pollOpen,setPollOpen]=useState(false);
 const [help,setHelp]=useState(false);
 const [surrenderNoticeLastFedAt,setSurrenderNoticeLastFedAt]=useState<number|null>(null);
 const {game,current:ref,ready,error,commit,send,key,world,renameAds,hospitalPaymentPending,hospitalAds,notifications,needsCharacterName,nameError,clearNameError}=useGameState(profile,locationRef);
 const roomAction=game.roomAction;
 const apartmentCleaning=roomAction?.kind==='apartmentClean';
 const computerSession=roomAction?.kind==='computer'&&roomAction.ends===null?roomAction:null;
 const arcadeSession=computerSession?.id===arcadeSessionId&&!help&&!notebook&&!adminOpen&&!renameOpen?computerSession:null;
 const waterPaint=useWaterPaint(game.hairPaint,send);
 const speaker=useSpeaker(ready&&Boolean(game.furniture.hallSpeaker)&&game.health>0&&!arcadeSession);
 useBackgroundMusic(ready&&game.sleepUntil===null&&!arcadeSession,speaker.playing);
 const shell=useRef<HTMLDivElement>(null);
 const [tourDialog,setTourDialog]=useState<TourSection|null>(null);
 const [tourBusy,setTourBusy]=useState(false);
 const [tourError,setTourError]=useState('');
 const tourSection=isTourSection(game.tourSection)?game.tourSection:undefined;
 const homeTour=tourSection==='clean'||tourSection==='computer'?tourSection:undefined;
 const inCareTutorial=game.introCompleted&&game.tutorial<TUTORIAL.done;
 const onboarding=inCareTutorial||Boolean(tourSection);
 const guideActive=onboarding&&!world?.paused&&!adminOpen;
 const openTourDialog=guideActive&&tourDialog===tourSection?tourSection:undefined;
 const closet=game.closet??starterCloset();
 const level=playerLevel(game.economy.xp);
 const wetness=hairWetness(game);
 const [motionBusy,setMotionBusy]=useState(false);
 const [activityNotice,setActivityNotice]=useState<{x:number;y:number;text:string;id:number}|null>(null);
 const [activityError,setActivityError]=useState<{text:string;id:number}|null>(null);
 const [pigNotice,setPigNotice]=useState(0);
 const noticeId=useRef(0);
 const activityBusy=Boolean(game.roomAction||game.restUntil!==null||game.sleepUntil!==null);
 function showActivityNotice(text:string,event:MouseEvent,target=event.currentTarget){
  const box=target.getBoundingClientRect();
  const x=event.detail?event.clientX:box.left+box.width/2;
  const y=event.detail?event.clientY:box.top+box.height/2;
  const margin=Math.min(145,window.innerWidth/2);
  setActivityNotice({x:Math.min(window.innerWidth-margin,Math.max(margin,x)),y:Math.max(8,y),text,id:++noticeId.current});
 }
 function noticeOnClick(event:MouseEvent<HTMLDivElement>){
  const current=ref.current;
  if(current.health===0||homeTour)return;
  const target=event.target as Element;
  if(help||screen==='range'||screen==='gifts'||screen==='work'||target.closest('.player-bar,.world-events,.event-dialog,.bottom-nav,.locations,.range-tab,.cancel-activity,.sleep-start,.sleep-controls,.object-bed,.object-ceiling-lamp,.sound-toggle,.stat-deck,.player-tasks,.dev-tools,.dev-tools-toggle,.bath-sponge,.scene-pass-ball,.room-dog,.night-dog,.dog-care-panel,.room-speaker,.room-coin,.apartment-roach,.secret-pig-belly,.error-notice'))return;
  const kind=current.roomAction?.kind;
  if(kind==='ball')return;
  if(kind==='bath'){event.preventDefault();event.stopPropagation();return;}
  const text=kind==='toilet'?'Ваш персонаж в туалете':kind==='tray'?'Ваш персонаж проверяет лоток':
   kind?'Ваш персонаж '+activities[kind].name.toLowerCase():current.restUntil!==null?'Ваш персонаж отдыхает':
   current.sleepUntil!==null?'Ваш персонаж спит':'';
  if(!text)return;
  if(kind==='toilet'){event.preventDefault();event.stopPropagation();}
  const y=event.detail?event.clientY:target.getBoundingClientRect().top+target.getBoundingClientRect().height/2;
  const locationNav=target.closest('.photo-room')?.querySelector('.locations')?.getBoundingClientRect();
  if(locationNav&&y>=locationNav.top-48)return;
  showActivityNotice(text,event,target);
 }
 const [eatenFood,setEatenFood]=useState<FoodId|null>(null);
 const [gain,setGain]=useState(''); const [effect,setEffect]=useState(''); const [toast,setToast]=useState(''); const effectTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const walletRef=useRef<HTMLDivElement>(null);
 const giftsButtonRef=useRef<HTMLButtonElement>(null);
 const collectingCoin=useRef(false);
 const [coinPickup,setCoinPickup]=useState<{id:number;flight?:FloorCoinFlightPath}>();
 const finishCoinPickup=useCallback(()=>{
  if(!collectingCoin.current)return;
  collectingCoin.current=false;
  setCoinPickup(undefined);
  haptic();
  setToast(`Монетка найдена! +${rubles(floorCoinReward)}`);
 },[]);
 useEffect(()=>{
  if(!coinPickup?.flight)return;
  const timer=window.setTimeout(finishCoinPickup,900);
  return()=>window.clearTimeout(timer);
 },[coinPickup?.flight,finishCoinPickup]);
 const walletBalance=coinPickup&&game.floorCoinClaim===coinPickup.id
  ?Math.max(0,addMoney(game.economy.balance,-floorCoinReward)):game.economy.balance;
 async function collectCoin(id:number,from:FloorCoinFlightPath['from']){
  if(collectingCoin.current)return;
  collectingCoin.current=true;
  setCoinPickup({id});
  playRoomSound('floor-coin');
  let credited=false;
  try{
   const update=await send({kind:'collectFloorCoin',id});
   credited=update?.state.floorCoinClaim===id&&update.before.floorCoinClaim!==id;
   if(!credited)return;
   const wallet=walletRef.current?.getBoundingClientRect();
   if(!wallet||document.hidden){finishCoinPickup();return;}
   setCoinPickup({id,flight:{from,to:{x:wallet.x+wallet.width/2,y:wallet.y+wallet.height/2}}});
  }finally{
   if(!credited){
    collectingCoin.current=false;
    setCoinPickup(undefined);
   }
  }
 }
 async function startApartmentCleaning(day:number){
  const update=await send({kind:'cleanApartment',day});
  if(update?.state.roomAction?.kind!=='apartmentClean')return false;
  setActivityNotice(null);haptic();return true;
 }
 async function squashApartmentRoach(index:number,day:number){
  const room=locationRef.current;
  const update=await send({kind:'squashApartmentRoach',day,index});
  const roaches=update?.state.apartment?.roaches;
  return roaches?.day===day&&Boolean((roaches.masks[room]??0)&(1<<index));
 }
 useEffect(()=>{
  let telegramInactive=false;
  async function tick(){
   if(document.hidden||telegramInactive)return;
   const update=await send({kind:'sync'});
   if(!update)return;
   const {before:prev,state:next}=update;
   if(next.hospital)return;
   if(prev.roomAction&&!next.roomAction){
    const kind=prev.roomAction.kind;
    setToast(kind==='clean'||kind==='apartmentClean'?'Уборка завершена.':kind==='computer'
     ?'Игра завершена · +'+computerXP+' XP'
     :'Завершено: '+activities[kind].name.toLowerCase());
   }
   else if(!prev.accidentActive&&next.accidentActive)setToast('Ой… На полу какашки!');
   else if(hygieneStage(prev.hygiene)!==hygieneStage(next.hygiene))setToast(hygieneMessage(next.hygiene));
  }
  const visibility=()=>{if(!document.hidden)void tick();};
  const unsubscribe=onTelegramLifecycle(
   ()=>{telegramInactive=false;void tick();},
   ()=>{telegramInactive=true;},
  );
  void tick();
  const timer=window.setInterval(tick,profile?3000:1000);
  document.addEventListener('visibilitychange',visibility);
  window.addEventListener('pageshow',visibility);
  const sync=(e:StorageEvent)=>{if(!profile&&e.key===key&&e.newValue){
   // A storage listener displays the other tab's state without writing it back.
   commit(parseSave(e.newValue,serverNow(),true),false);
  }};
  window.addEventListener('storage',sync);
  return()=>{
   clearInterval(timer);clearTimeout(effectTimer.current);unsubscribe?.();
   document.removeEventListener('visibilitychange',visibility);
   window.removeEventListener('pageshow',visibility);
   window.removeEventListener('storage',sync);
  };
 },[key]);
 useEffect(()=>{if(!toast)return;const t=setTimeout(()=>setToast(''),3200);return()=>clearTimeout(t);},[toast]);
 useEffect(()=>{if(!activityError)return;const t=setTimeout(()=>setActivityError(null),4000);return()=>clearTimeout(t);},[activityError]);

 async function interact(action:Action,foodId?:FoodId){
  if(blocked(ref.current,action))return;
  getSoundContext();
  const dish=foodId??(ref.current.tutorial===TUTORIAL.noodles?'noodles':'free');
  const update=await send({kind:'care',action,food:dish});
  if(!update||update.state.cares===update.before.cares)return;
  const {before,state}=update;
  setEatenFood(action==='feed'?dish:null);
  if(action==='sleep'){
   setActivityNotice(null);
   changeLocation('room');
  }
  haptic();
  if(action==='feed')playRoomSound('eating');
  else sound(action);
  setEffect(action);
  const changes=stats.filter(stat=>state[stat.key]!==before[stat.key]).map(stat=>`${stat.icon} ${state[stat.key]>before[stat.key]?'+':''}${state[stat.key]-before[stat.key]}%`);
  setGain(action==='sleep'?`☾ Сон: +${beds[state.bed].energy} энергии в час`:changes.join(' · ')||(action==='pet'?'':'Уже на максимуме'));
  clearTimeout(effectTimer.current);effectTimer.current=setTimeout(()=>{setEffect('');setGain('');setEatenFood(null);},2400);
  setToast({feed:'Петрашка поел! 🍔',pet:'Петрашка чувствует твою любовь! 💜',sleep:'Сладких снов, Петрашка! 🌙',heal:'Петрашке стало лучше! 💚',wash:'Чистый и свежий! 🫧',play:'Вот это поиграли! ⚽'}[action]);
 }
 async function roomActivity(kind:ActivityKind,dogMessAt?:number){
  const reason=activityReason(ref.current,kind,locationRef.current,dogMessAt);
  if(reason){
   setActivityError({text:reason,id:++noticeId.current});
   return;
  }
  setActivityError(null);
  getSoundContext();
  if(kind==='computer')void loadComputerArcade().catch(()=>{});
  const update=await send({kind:'activity',activity:kind,dogMessAt});
  if(!update||update.state.roomAction?.kind!==kind||update.state.roomAction?.id===update.before.roomAction?.id)return;
  haptic();
  if(kind==='tray'||kind==='computer'){setToast('');return;}
  if(kind!=='toilet')sound(kind==='bath'||kind==='clean'?'wash':'play');
  setToast(kind==='bath'||kind==='yoga'||kind==='dumbbells'?'':activities[kind].name+'…');
 }
 const arcadeCommand:ArcadeCommand=async(kind,id,attempt,distance)=>{
  const update=await send(kind==='computerFinish'?{kind,id,attempt,distance}:{kind,id,attempt});
  const session=update?.state.roomAction;
  return session?.kind==='computer'&&session.ends===null&&session.id===id
   &&session.attempt===attempt&&session.running===(kind==='computerStart');
 };
 async function washStroke(id:string){
  const update=await send({kind:'wash',id});
  if(update&&update.state.tutorial!==update.before.tutorial){haptic();sound('wash');}
 }
 async function ballReturned(id:string){
  const update=await send({kind:'ball',id});
  const ball=update?.state.roomAction;
  if(ball?.kind==='ball'&&ball.id===id)haptic();
 }
 async function cancelCurrentActivity(){
  const update=await send({kind:'cancel'});
  if(!update||update.state.roomAction||update.state.restUntil!==null)return false;
  if(!update.before.roomAction&&update.before.restUntil===null)return true;
  if(update.before.roomAction?.kind==='computer')setArcadeSessionId(null);
  setActivityNotice(null);
  setToast(update.before.roomAction?.kind==='computer'?'Петрашка встал из-за компьютера':
   update.before.roomAction?.ends===null?'Занятие завершено':'Занятие отменено');
  return true;
 }
 async function selectClothing(category:Category,index:number){
  const update=await send({kind:'clothing',category,index});
  if(update&&update.state.economy.balance<update.before.economy.balance)setToast('Куплено: '+catalog[category][index].name);
 }
 async function surrenderPet(){
  const update=await send({kind:'surrenderDog'});
  const care=update?.state.dogCare;
  if(!care?.sheltered)return false;
  if(update?.before.dog&&care.hungerShelterAt===undefined)setSurrenderNoticeLastFedAt(care.lastFedAt);
  return true;
 }
 async function finishIntro(characterName:string){
  const update=await send({kind:'intro',characterName});
  if(!update?.state.introCompleted)return;
  if(!update.before.introCompleted)setToast('Первый день в Москве');
  window.scrollTo(0,0);
 }
 const hospitalized=Boolean(game.hospital);
 const wasHospitalized=useRef(false);
 useEffect(()=>{
  if(wasHospitalized.current&&!hospitalized){
   changeLocation('room');setScreen('room');setHelp(false);setMotionBusy(false);setEatenFood(null);setEffect('');setGain('');setToast('');
  }
  wasHospitalized.current=hospitalized;
 },[hospitalized]);
 async function changeNotifications(enabled:boolean){
  return Boolean(await send({kind:'notifications',enabled}));
 }
 async function payHospitalDebt(startedAt:number,cost:number,balance:number){
  const result=await send({kind:'discharge',startedAt,cost,balance});
  return Boolean(result&&!result.state.hospital);
 }
 function showTourDialog(section:TourSection){
  if(!guideActive||tourSection!==section)return;
  setTourError('');setTourDialog(section);
 }
 function openTab(tab:GameTab){
  if(computerSession||apartmentCleaning||onboarding&&(world?.paused||inCareTutorial||tab!==tourSection))return;
  if(tab!==screen){setActivityNotice(null);setActivityError(null);setPigNotice(0);}
  setScreen(tab);
  if(tab!=='work')showTourDialog(tab);
 }
 function openNotebook(){
  if(onboarding&&(world?.paused||tourSection!=='tasks'))return;
  setNotebook(true);
  showTourDialog('tasks');
 }
 async function continueTour(){
  if(!openTourDialog||tourBusy)return;
  setTourBusy(true);setTourError('');
  try{
   const update=await send({kind:'tourNext',section:openTourDialog});
   if(!update||update.state.tourSection===openTourDialog){
    setTourError('Не удалось сохранить шаг. Нажми ещё раз.');
    return;
   }
   if(update.state.tourSection==='tasks')setScreen('room');
   setTourDialog(null);
  }finally{setTourBusy(false);}
 }
 if(!ready)return <div className="pastel-entry pastel-ui modern"><main className="app">
  {!error&&<p role="status">Загружаем твоё сохранение…</p>}
  <ErrorNotice message={error} onRetry={()=>void send({kind:'sync'})}/>
 </main></div>;
 const isGiftSpotlight=world?.message?.id.startsWith(giftSpotlightPrefix);
 const canShowGiftSpotlight=Boolean(isGiftSpotlight&&game.introCompleted&&!needsCharacterName&&!game.hospital&&
  !onboarding&&!world?.paused&&!computerSession&&!apartmentCleaning&&!renameOpen&&!adminOpen&&!help&&!notebook);
 const blockingMessage=Boolean(world?.message&&(!isGiftSpotlight||canShowGiftSpotlight));
 const announcements=world&&playerId&&<WorldNotice world={world} playerId={playerId} onPollOpenChange={setPollOpen}
  giftsSpotlight={canShowGiftSpotlight?{target:giftsButtonRef,onOpen:()=>openTab('gifts')}:undefined}
  suspended={renameOpen||adminOpen||(!world.paused&&onboarding)} onReadMessage={async id=>Boolean(await send({kind:'readMessage',id}))} onVote={async(pollId,choice)=>Boolean(await send({kind:'vote',pollId,choice}))}/>;
 const dashboard=profile?.isAdmin&&<Suspense fallback={null}><AdminDashboard token={profile.gameToken} onOpenChange={setAdminOpen}/></Suspense>;
 const tabDisabled=(tab:GameTab)=>Boolean(computerSession||apartmentCleaning||game.hospital||!game.introCompleted||needsCharacterName)||onboarding&&Boolean(world?.paused||tab!==tourSection);
 const navigation=<BottomNav current={screen} disabled={tabDisabled} onSelect={openTab}/>;
 async function strokePig(){
  if(pigRestUntil(ref.current.work)>serverNow()){
   setPigNotice(notice=>notice+1);
   return false;
  }
  const result=await send({kind:'pigStroke'});
  if(result&&pigRestUntil(result.state.work)>serverNow()&&pigRestUntil(result.before.work)!==pigRestUntil(result.state.work))
   setPigNotice(notice=>notice+1);
  return Boolean(result&&result.state.work?.pigStrokes!==result.before.work?.pigStrokes&&!result.state.work?.pigStrokePending);
 }
 if(!game.introCompleted||needsCharacterName)return <div className="pastel-entry pastel-ui modern">{announcements}
  <div inert={world?.paused&&!needsCharacterName}>
   <Intro index={needsCharacterName?LAST_INTRO_SCENE:game.introScene??0}
    onNext={()=>void send({kind:'introNext',scene:game.introScene??0})} onFinish={finishIntro} error={error}
    requireName={Boolean(profile)} renaming={needsCharacterName} nameError={nameError} onNameChange={clearNameError}/>
  </div>
  {dashboard&&<div className="modern admin-entry">{dashboard}</div>}
  {navigation}
 </div>;
 if(game.hospital)return <WaterPaintContext.Provider value={waterPaint.value}><div className="pastel-entry pastel-ui modern">{announcements}<div inert={world?.paused}>
  <Suspense fallback={<main className="app"><p role="status">Загружаем больницу…</p></main>}><HospitalScreen game={game} hospital={game.hospital} error={error}
  paymentPending={hospitalPaymentPending} ads={hospitalAds} onPayDebt={payHospitalDebt}
  onStartAd={async startedAt=>(await send({kind:'hospitalAdStart',startedAt}))?.hospitalAdAttempt}
  onCancelAd={async attempt=>{await send({kind:'hospitalAdCancel',attempt});}}
  onSync={()=>send({kind:'sync'})}/></Suspense></div>{dashboard&&<div className="modern admin-entry">{dashboard}</div>}{navigation}</div></WaterPaintContext.Provider>;
 const adminControls=dashboard||(localAdmin&&<Suspense fallback={null}>
  <AdminPanel game={game} local={localAdmin} error={error}
   onSet={async values=>{
    const update=await send({kind:'admin',values});
    if(update)setToast('Настройки сохранены');
    return Boolean(update);
   }}
   onChange={update=>{if(localAdmin)commit(update(ref.current));}}/>
 </Suspense>);
 return <WaterPaintContext.Provider value={waterPaint.value}><div ref={shell}
  className={arcadeSession?'arcade-shell pastel-ui':`game-shell modern pastel-ui${activityBusy?' activity-busy':''}`}
  data-active-screen={screen}
  data-guided={!arcadeSession&&guideActive&&!openTourDialog||undefined} onClickCapture={arcadeSession?undefined:noticeOnClick}>
 {coinPickup?.flight&&<FloorCoinFlight path={coinPickup.flight} onArrival={finishCoinPickup}/>}
 <ErrorNotice message={error} fallback/>
 {pigNotice>0&&(screen==='work'||screen==='room'&&location==='room')&&pigRestUntil(game.work)>serverNow()&&
  <ErrorNotice key={`pig-${pigNotice}`} message="Свинка устала. Попробуй позже."/>}
 {!arcadeSession&&<>
 <ErrorNotice key={activityError?.id} message={activityError?.text}/>
 {screen==='room'&&location==='hall'&&<ErrorNotice message={speaker.error}/>}
 {activityNotice&&<div key={activityNotice.id} className="activity-notice" role="status"
  data-below={activityNotice.y<100} style={{left:activityNotice.x,top:activityNotice.y}}
  onAnimationEnd={()=>setActivityNotice(notice=>notice?.id===activityNotice.id?null:notice)}>{activityNotice.text}</div>}
 {screen!=='room'&&adminControls}
 <DogShelterNotice game={game} playerKey={playerId??'local'} surrenderNoticeLastFedAt={surrenderNoticeLastFedAt} onDismissSurrender={()=>setSurrenderNoticeLastFedAt(null)}
  suspended={Boolean(world?.paused||pollOpen||blockingMessage||adminOpen||renameOpen||help||onboarding)}/>
 </>}
 <div className={arcadeSession?'arcade-announcements':'game-header'}>
  {!arcadeSession&&<PlayerBar name={parseCharacterName(game.characterName)??defaultCharacterName} level={level} xp={game.economy.xp} balance={walletBalance} walletRef={walletRef} wetness={wetness} onHelp={()=>setHelp(true)} onGifts={()=>openTab('gifts')} giftsDisabled={tabDisabled('gifts')} giftsActive={screen==='gifts'} giftsButtonRef={giftsButtonRef}/>}
  {announcements}
 </div>
 {arcadeSession?<Suspense fallback={<p role="status">Загружаем игру…</p>}><ComputerArcade key={arcadeSession.id} session={arcadeSession} playerId={playerId}
  energy={game.energy} look={{outfit:closet.outfit,wetness,hygiene:game.hygiene}} blocked={Boolean(world?.paused||pollOpen||blockingMessage)}
  playerName={parseCharacterName(game.characterName)??defaultCharacterName} loadRanking={gameToken?loadRoadRanking:undefined}
  onCommand={arcadeCommand} onClose={cancelCurrentActivity}/></Suspense>:<>
 {renameOpen&&<RenameDialog name={parseCharacterName(game.characterName)??defaultCharacterName} ads={renameAds} error={nameError}
  onClose={()=>setRenameOpen(false)} onChange={clearNameError}
  onRename={async name=>{const result=await send({kind:'rename',name});return Boolean(result&&result.state.characterName===name);}}
  onStart={async()=>(await send({kind:'renameAdStart'}))?.renameAdAttempt}
  onCancel={async attempt=>{await send({kind:'renameAdCancel',attempt});}} onSync={()=>send({kind:'sync'})}/>}
 {notebook&&(!onboarding||guideActive)&&<DailyNotebook game={game} serverNow={world?.now} onClose={()=>setNotebook(false)}
  onClaim={async reward=>{
   const result=await send({kind:'dailyClaim',...reward});
   return Boolean(result&&!result.state.dailyRewards?.some(item=>item.day===reward.day&&item.id===reward.id));
  }}/>}
 {openTourDialog&&<TourDialog section={openTourDialog} busy={tourBusy} error={tourError} onContinue={()=>void continueTour()}/>}
 <div className="game-pages" inert={world?.paused}>{tabs.map(tab=><main key={tab.id} hidden={screen!==tab.id} className="app game-page" data-screen={tab.id}><Suspense fallback={<p role="status">Загружаем…</p>}>
  {tab.id==='room'&&<>
   <HomeScreen onComputerReady={setArcadeSessionId} speaker={speaker} onTasks={openNotebook} location={location} onLocationChange={changeLocation} onCollectCoin={collectCoin}
    onSquashRoach={squashApartmentRoach} onCleanApartment={startApartmentCleaning} onPigStroke={strokePig} paused={Boolean(world?.paused)}
    ceilingLights={ceilingLights} onCeilingLightChange={(room,on)=>setCeilingLights(lights=>({...lights,[room]:on}))}
    active={screen==='room'} wallTime={serverNow()} game={game} outfit={closet.outfit} effect={effect} gain={gain} eatenFood={eatenFood} motionBusy={motionBusy} interact={interact} setMotionBusy={setMotionBusy} onWake={()=>void send({kind:'wake'})} onActivity={roomActivity} onCancelActivity={cancelCurrentActivity} onWashStroke={washStroke} onBallReturn={ballReturned} onFeedDog={()=>void send({kind:'feedDog'})}
    guideRoot={guideActive&&!openTourDialog&&(inCareTutorial||homeTour)?shell:undefined}
    tourPreview={homeTour?{section:homeTour,onOpen:()=>showTourDialog(homeTour)}:undefined} adminControls={screen==='room'?adminControls:undefined}/>
  </>}
  {tab.id==='wardrobe'&&(screen==='wardrobe'||visited.has('wardrobe'))&&<Wardrobe closet={closet} balance={game.economy.balance} level={level} wetness={wetness} onSelect={selectClothing}/>}
  {tab.id==='shop'&&(screen==='shop'||visited.has('shop'))&&<Shop game={game} onAdoptDog={async dogName=>{
   getSoundContext();
   return Boolean((await send({kind:'adopt',dogName}))?.state.dog);
  }} onSurrenderDog={surrenderPet}
   onReclaimDog={async()=>Boolean((await send({kind:'reclaimDog'}))?.state.dog)}
   onBuyDogFood={()=>void send({kind:'buyDogFood'})} onBuy={async id=>Boolean((await send({kind:'buyFurniture',id}))?.state.furniture[id])}/>}
  {tab.id==='range'&&screen==='range'&&<RangeScreen outfit={closet.outfit} wetness={wetness} onHairPaint={waterPaint.paintHair} onSurfacePaint={waterPaint.paintSurface} onSprayEnd={waterPaint.flush} sprayBlocked={Boolean(world?.paused||blockingMessage||adminOpen||renameOpen||help)}/>}
  {tab.id==='gifts'&&(screen==='gifts'||visited.has('gifts'))&&<GiftsScreen active={screen==='gifts'}/>}
  {tab.id==='work'&&screen==='work'&&<WorkScreen game={game} level={level} active={screen==='work'&&Boolean(!world?.paused)&&!onboarding}
   onPigStroke={strokePig} onBuyPig={async()=>ownsPig((await send({kind:'buyPig'}))?.state.work)}
   onJob={async(id:JobId)=>{const result=await send({kind:'workJob',id});return Boolean(result&&result.state.work?.[id==='courier'?'courierDay':'gardenerDay']!==result.before.work?.[id==='courier'?'courierDay':'gardenerDay']);}}/>}
 </Suspense></main>)}</div>
 <TadsBanner enabled={Boolean(profile)&&!onboarding}/>
 {guideActive&&tourSection&&!homeTour&&!openTourDialog&&<TutorialSpotlight root={shell} step={sectionGuide(tourSection)}/>}
 <div className={'toast '+(toast&&!error?'visible':'')} role="status">{error?'':toast}</div>
 {profile&&notifications?.configured&&!notifications.prompted&&!onboarding&&!world?.paused&&!help&&<div className="overlay"><section className="modal" role="dialog" aria-modal="true" aria-label="Разрешить уведомления"><NotificationSettings status={notifications} onChange={changeNotifications} offer/></section></div>}
 {help&&<Suspense fallback={<div className="overlay"><section className="modal"><p role="status">Загружаем настройки…</p></section></div>}>
 <SoundSettings settings={audioSettings} gameToken={gameToken} location={location}
  onChange={(channel,value)=>{getSoundContext();changeVolume(channel,value);}}
  onSave={()=>{saveVolume();setHelp(false);}} onClose={()=>setHelp(false)}
  onRename={!onboarding?()=>{setHelp(false);clearNameError();setRenameOpen(true);}:undefined}
  notifications={profile&&notifications&&<NotificationSettings status={notifications} onChange={changeNotifications}/>}/></Suspense>}
 {navigation}
 </>}</div></WaterPaintContext.Provider>;
}
function TelegramEntry(){
 const [profile,setProfile]=useState<TelegramProfile>();
 const [error,setError]=useState('');
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  initTelegram();
  const visibility=()=>{document.documentElement.toggleAttribute('data-page-hidden',document.hidden);};
  visibility();document.addEventListener('visibilitychange',visibility);
  const unsubscribe=onTelegramLifecycle(
   ()=>document.documentElement.removeAttribute('data-page-hidden'),
   ()=>document.documentElement.setAttribute('data-page-hidden',''),
  );
  return()=>{document.removeEventListener('visibilitychange',visibility);unsubscribe?.();};
 },[]);
 useEffect(()=>{
  const controller=new AbortController();
  authenticateTelegram(controller.signal).then(user=>{
   if(!controller.signal.aborted)setProfile(user);
  }).catch((reason:Error)=>{
   if(!controller.signal.aborted)setError(reason.message);
  });
  return()=>controller.abort();
 },[attempt]);
 if(profile)return <App key={profile.id} profile={profile}/>;
 return <main className="app intro-illustrated telegram-entry">
  <section className="modal">
   <h2>Вход через Telegram</h2>
   {!error&&<p role="status">Подтверждаем ваш профиль…</p>}
   <ErrorNotice message={error} onRetry={()=>{setError('');setAttempt(attempt+1);}}/>
  </section>
 </main>;
}

initializeSoundLifecycle();
initializeMenuSound();
onTelegramLifecycle(()=>setSoundAppActive(true),()=>setSoundAppActive(false));

createRoot(document.getElementById('root')!).render(inTelegram?<TelegramEntry/>:<App/>);
