import {decorCatalog} from './decor';
import {TUTORIAL} from './balance';
import {advance,blocked,changeStat,COOLDOWNS,statLimit,tutorialReward,type Game} from './game';
import {playerLevel} from './economy';
import {addMoney} from './money';
export const locationIds=['room','bathroom','hallway','hall'] as const;
export type Location=typeof locationIds[number];
export const locationLabels:Record<Location,string>={room:'Комната',bathroom:'Ванная',hallway:'Прихожая',hall:'Зал'};
export function isLocation(value:unknown):value is Location{return locationIds.some(id=>id===value);}
export const activityFurniture=[
 {id:'yoga',name:'Коврик для йоги',price:1800,level:3,location:'hall',x:.218,y:.812,width:23,height:7.7,icon:'🧘'},
 {id:'dumbbells',name:'Гантели',price:3000,level:5,location:'hall',x:.78,y:.814,width:19.5,height:10.5,icon:'🏋️'},
 {id:'tray',name:'Лоток для животных',price:2800,level:8,location:'bathroom',x:.16,y:.725,icon:'🐾'},
] as const;
export const furnitureCatalog=[...activityFurniture,...decorCatalog] as const;
export type FurnitureId=typeof furnitureCatalog[number]['id'];
export type Furniture=Partial<Record<FurnitureId,{x:number;y:number}>>;
export const dogTrayWalkMs=1_100;
export const dogTrayUseMs=5_000;
const dogTrayDuration=dogTrayWalkMs+dogTrayUseMs;
export const apartmentCleanMs=60_000;
const previousApartmentCleanMs=32_000;
export const activities={
 clean:{name:'Убирает пол',location:'room',minutes:.05,energy:0,food:0,hygiene:0,mood:0,fitness:0,minEnergy:0,minFood:0},
 apartmentClean:{name:'Убирает квартиру',location:'room',minutes:apartmentCleanMs/60_000,energy:0,food:0,hygiene:0,mood:0,fitness:0,minEnergy:0,minFood:0},
 bath:{name:'Моется',location:'bathroom',minutes:null,energy:2,food:0,hygiene:0,mood:0,fitness:0,minEnergy:0,minFood:0},
 toilet:{name:'На унитазе',location:'bathroom',minutes:1,energy:0,food:0,hygiene:0,mood:4,fitness:0,minEnergy:0,minFood:0},
 ball:{name:'Играет в мяч',location:'hallway',minutes:null,energy:10,food:0,hygiene:0,mood:0,fitness:0,minEnergy:10,minFood:0},
 computer:{name:'Играет за компьютером',location:'room',minutes:null,energy:0,food:0,hygiene:0,mood:12,fitness:0,minEnergy:0,minFood:0},
 yoga:{name:'Занимается йогой',location:'hall',minutes:10,energy:8,food:5,hygiene:2,mood:8,fitness:6,minEnergy:13,minFood:15},
 dumbbells:{name:'Тренируется с гантелями',location:'hall',minutes:10,energy:18,food:12,hygiene:8,mood:3,fitness:10,minEnergy:23,minFood:30},
 tray:{name:'Собака пользуется лотком',location:'bathroom',minutes:dogTrayDuration/60_000,energy:0,food:0,hygiene:12,mood:10,fitness:0,minEnergy:0,minFood:0},
} as const;
export type ActivityKind=keyof typeof activities;
type TimedActivity=Exclude<ActivityKind,'bath'|'ball'|'yoga'|'apartmentClean'>;
type ActionSession={id:string;started:number;bonus:boolean;cleanupLocation?:Location;cleanupDogMessAt?:number};
export type RoomAction=ActionSession&(
 {kind:TimedActivity;ends:number}
 | {kind:'apartmentClean';ends:number;cleanupLocation:Location;apartmentDay:number}
 | {kind:'yoga';ends:number;yogaSeed:number}
 | {kind:'bath';ends:null}
 | {kind:'ball';ends:null;returns:number}
 | {kind:'computer';ends:null;attempt:number;running:boolean;runStartedAt?:number}
);
export type ComputerSession=Extract<RoomAction,{kind:'computer';ends:null}>;
export type ApartmentCleaning=Extract<RoomAction,{kind:'apartmentClean'}>;
export const BATH_READY_AT=680, BATH_STROKE_GAIN=1, BALL_RETURN_GAIN=1;
export const computerXP=16;
export const computerRunEnergy=5;
export const roadHopTime=.115;
const legacyComputerDuration=10*60_000;

export function validatedRoadDistance(distance:unknown,startedAt:number|undefined,finishedAt:number){
 if(typeof distance!=='number'||!Number.isSafeInteger(distance)||distance<0||
  startedAt===undefined||!Number.isFinite(startedAt)||distance*roadHopTime*1000>finishedAt-startedAt)return;
 return distance;
}

export function activityLocation(action:RoomAction):Location{
 return (action.kind==='clean'||action.kind==='apartmentClean')&&action.cleanupLocation?action.cleanupLocation:activities[action.kind].location;
}
export const gameDate=(time:number)=>new Date(time+3*3600000).toISOString().slice(0,10); // Fixed game time zone: Europe/Moscow (UTC+3).
export function activityReason(g:Game,kind:ActivityKind,location?:Location,dogMessAt?:number):string{
 if(g.health===0)return 'Петрашка в больнице';
 if(g.sleepUntil!==null)return 'Сначала разбудите Петрашку';
 if(g.roomAction||g.restUntil!==null)return 'Сначала завершите текущее занятие';
 if(g.tutorial<TUTORIAL.done&&kind!=='clean'&&!(g.tutorial===TUTORIAL.bath&&kind==='bath'))return 'Сначала выполните задание обучения';
 if(kind==='clean'&&!canClean(g,location,dogMessAt))return 'Пол уже чистый';
 if(furnitureCatalog.some(i=>i.id===kind)&&!g.furniture[kind as FurnitureId])return 'Сначала купите предмет в магазине';
 if(kind==='tray'&&!g.dog)return 'Для лотка нужна собака';
 if(kind==='ball')return blocked(g,'play');
 const a=activities[kind];
 if(g.energy<a.minEnergy)return `Нужно ${a.minEnergy} энергии (не хватает ${Math.ceil(a.minEnergy-g.energy)})`;
 if(g.food<a.minFood)return `Нужно ${a.minFood} сытости (не хватает ${Math.ceil(a.minFood-g.food)})`;
 return '';
}
function canClean(game:Game,location:Location|undefined,dogMessAt?:number){
 if(!location)return false;
 return dogMessAt===undefined?Boolean(game.floorMess[location]):
  Boolean(game.dogCare?.messes.some(mess=>mess.at===dogMessAt&&mess.location===location));
}
export function startActivity(g:Game,kind:ActivityKind,now=Date.now(),location?:Location,dogMessAt?:number):Game{
 if(kind==='apartmentClean')return g;
 const s=advance(g,now);if(activityReason(s,kind,location,dogMessAt))return s;const a=activities[kind];
 const cooldowns=kind==='ball'?{...s.cooldowns,play:s.updated+COOLDOWNS.play}:s.cooldowns;
 const session={id:`${s.updated}-${kind}`,started:s.updated,bonus:kind==='toilet'||kind==='tray'?s.updated>=s.toiletBonusAt:true};
 const roomAction:RoomAction=kind==='bath'?{...session,kind,ends:null}
  :kind==='ball'?{...session,kind,ends:null,returns:0}
  :kind==='computer'?{...session,kind,ends:null,attempt:0,running:false}
  :kind==='yoga'?{...session,kind,ends:s.updated+activities.yoga.minutes*60000,yogaSeed:Math.floor(Math.random()*2**32)}
  :{...session,kind,ends:s.updated+(kind==='tray'?dogTrayDuration:activities[kind].minutes*60000),
   ...(kind==='clean'?{cleanupLocation:location,...(dogMessAt===undefined?{}:{cleanupDogMessAt:dogMessAt})}:{})};
 return {...s,cooldowns,energy:changeStat(s,'energy',-a.energy),food:changeStat(s,'food',-a.food),hygiene:changeStat(s,'hygiene',-a.hygiene),roomAction};
}
export function parseRoomAction(raw:unknown,g:Game):RoomAction|null{
 if(!raw||typeof raw!=='object')return null;
 const action=raw as ActionSession&{kind:ActivityKind;ends:number|null;returns?:number;yogaSeed?:number;attempt?:number;running?:boolean;apartmentDay?:number};
 const {kind,id,started,ends,bonus}=action;
 if(!Object.hasOwn(activities,kind)||typeof id!=='string'||!Number.isFinite(started)||started>g.updated)return null;
 if(kind==='bath'){
  return ends===null||ends===started+120_000?{id,kind,started,ends:null,bonus}:null;
 }
 if(kind==='ball'){
  if(ends===started+15_000)return {...action,kind,ends:null,returns:0};
  const returns=action.returns;
  return ends===null&&typeof returns==='number'&&Number.isSafeInteger(returns)&&returns>=0
   ?{...action,kind,ends,returns}:null;
 }
 if(kind==='computer'){
  if(ends===started+legacyComputerDuration)return {kind,id,started,ends,bonus};
  const {attempt,running,runStartedAt}=raw as ComputerSession;
  if(ends!==null||typeof attempt!=='number'||!Number.isSafeInteger(attempt)||attempt<0)return null;
  const inRun=attempt>0&&running===true;
  return {kind,id,started,ends,bonus,attempt,running:inRun,
   ...(inRun&&typeof runStartedAt==='number'&&Number.isSafeInteger(runStartedAt)&&runStartedAt>=started&&runStartedAt<=g.updated?{runStartedAt}:{})};
 }
 if(kind==='clean'&&(!isLocation(action.cleanupLocation)||!canClean(g,action.cleanupLocation,action.cleanupDogMessAt)))return null;
 if(kind==='apartmentClean'){
  const {cleanupLocation,apartmentDay}=action;
  return isLocation(cleanupLocation)&&typeof apartmentDay==='number'&&Number.isSafeInteger(apartmentDay)&&
   (ends===started+apartmentCleanMs||ends===started+previousApartmentCleanMs)
   ?{id,kind,started,ends,bonus,cleanupLocation,apartmentDay}:null;
 }
 if(kind==='tray'&&(ends===started+60_000||ends===started+dogTrayDuration))return {id,kind,started,ends:started+dogTrayDuration,bonus};
 if(ends!==started+activities[kind].minutes*60000)return null;
 if(kind==='toilet')return {id,kind,started,ends,bonus};
 if(kind==='yoga'){
  const seed=action.yogaSeed;
  return {...action,kind,ends,yogaSeed:typeof seed==='number'&&Number.isInteger(seed)&&seed>=0&&seed<2**32?seed:started>>>0};
 }
 return {...action,kind,ends};
}
export function scrubBath(g:Game,id:string,now=Date.now()):Game{
 const s=advance(g,now),action=s.roomAction;
 if(s.health===0||action?.kind!=='bath'||action.id!==id||s.updated-action.started<BATH_READY_AT)return s;
 const hygiene=changeStat(s,'hygiene',BATH_STROKE_GAIN);
 const next={...s,hygiene,cares:s.cares+Number(hygiene>s.hygiene)};
 return s.tutorial===TUTORIAL.bath&&hygiene>=Math.min(100,statLimit(s,'hygiene'))?tutorialReward(next,TUTORIAL.bath):next;
}
export function returnBall(g:Game,id:string,now=Date.now()):Game{
 const s=advance(g,now),action=s.roomAction;
 if(s.health===0||action?.kind!=='ball'||action.id!==id)return s;
 const mood=changeStat(s,'mood',BALL_RETURN_GAIN);
 return {...s,mood,roomAction:{...action,returns:action.returns+1},cares:s.cares+Number(mood>s.mood)};
}
export function computerAttempt(g:Game,kind:'computerStart'|'computerFinish'|'computerAbort',id:string,attempt:number):Game{
 const action=g.roomAction;
 if(g.health<=0||g.sleepUntil!==null||action?.kind!=='computer'||action.ends!==null||action.id!==id)return g;
 if(!Number.isSafeInteger(attempt))return g;
 if(kind==='computerStart'){
  if(action.running||attempt!==action.attempt+1||g.energy<computerRunEnergy)return g;
  return {...g,energy:changeStat(g,'energy',-computerRunEnergy),roomAction:{...action,attempt,running:true,runStartedAt:g.updated}};
 }
 if(!action.running||action.attempt!==attempt)return g;
 const {runStartedAt:_,...session}=action;
 const next:Game={...g,roomAction:{...session,running:false}};
 if(kind==='computerAbort')return next;
 return {...next,cares:g.cares+1,mood:changeStat(g,'mood',activities.computer.mood),
  economy:{...g.economy,xp:g.economy.xp+computerXP}};
}
export function finishActivity(g:Game):Game{
 const action=g.roomAction;if(!action||action.ends===null)return g;const a=activities[action.kind];
 if(action.kind==='clean'){
  if(action.cleanupDogMessAt!==undefined&&g.dogCare)return {...g,roomAction:null,
   dogCare:{...g.dogCare,messes:g.dogCare.messes.filter(mess=>mess.at!==action.cleanupDogMessAt)}};
  const floorMess={...g.floorMess};
  if(action.cleanupLocation)delete floorMess[action.cleanupLocation];
  return {...g,roomAction:null,floorMess};
 }
 const toilet=action.kind==='toilet'||action.kind==='tray';
 const day=gameDate(action.ends),count=g.training.day===day?g.training.count:0;
 let s:Game={...g,roomAction:null,cares:g.cares+1,mood:changeStat(g,'mood',(action.bonus?a.mood:0)),toiletBonusAt:toilet&&action.bonus?action.ends+90*60000:g.toiletBonusAt};
 if(action.kind==='computer')s.economy={...g.economy,xp:g.economy.xp+computerXP};
 if(a.fitness)s={...s,fitnessXP:Math.max(g.fitnessXP,Math.min(100,g.fitnessXP+a.fitness*(count<3?1:.5))),training:{day,count:count+1}};
 return s;
}
export function buyFurniture(g:Game,id:FurnitureId):Game{
 const item=furnitureCatalog.find(i=>i.id===id);
 if(!item||g.health===0||g.tutorial<TUTORIAL.done||g.furniture[id]||g.economy.balance<item.price||playerLevel(g.economy.xp)<item.level||(id==='tray'&&!g.dog))return g;
 return {...g,economy:{...g.economy,balance:addMoney(g.economy.balance,-item.price)},furniture:{...g.furniture,[id]:{x:item.x,y:item.y}},furnitureCosts:{...g.furnitureCosts,[id]:item.price}};
}
export function parseFurniture(raw:unknown):Furniture{
 const result:Furniture={};
 if(!raw||typeof raw!=='object')return result;
 for(const item of furnitureCatalog){
  if(Object.hasOwn(raw,item.id)&&(raw as Furniture)[item.id]){
   result[item.id]={x:item.x,y:item.y};
  }
 }
 return result;
}
