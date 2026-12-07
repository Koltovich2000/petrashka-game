import {addHairPaint} from './waterPaint';
import {activityReason,buyFurniture,computerAttempt,furnitureCatalog,activities,isLocation,parseFurniture,returnBall,scrubBath,startActivity,validatedRoadDistance,type ActivityKind,type FurnitureId,type Location} from './activities';
import {FOOD,TUTORIAL,type FoodId} from './balance';
import {applyClothing} from './economy';
import {act,adoptDog,surrenderDog,reclaimDog,buyDogFood,feedDog,advance,beginTutorial,LAST_INTRO_SCENE,setAdminStat,cancelActivity,changeStat,feed,recordFloorMess,wake,type Action,type Game} from './game';
import {dischargeHospital} from './hospital';
import {categoryKeys,type Category} from './wardrobe';
import {defaultCharacterName,parseCharacterName} from './characterName';
import {
 claimDailyReward,dailyDay,dailyStart,dailyEnd,updateDaily,recordDailyAction,recordDailyActivity,recordDailyBallReturn,
 recordDailyEvent,recordDailyFinish,recordDailyMeal,recordDailyPet,recordDailyStats,recordDailyWake,replaceUnavailableDailyTasks,type TaskId,
} from './dailyTasks';
import {gameTime,realGameTime,type PausePeriod} from './world';
import {statKeys,type AdminValues} from './adminTypes';
import {isTourSection,tourSections,type TourSection} from './tutorial';
import {availableFloorCoin,floorCoinReward} from './floorCoin';
import {startApartmentCleaning,squashApartmentRoach,trackApartment} from './apartment';
import {buyPig,performJob,strokePig,type JobId} from './work';
import {addMoney,isMoneyAmount} from './money';
export type {AdminValues} from './adminTypes';

export type GameCommand=
 {kind:'sync'|'cancel'|'wake'|'buyDogFood'|'feedDog'|'surrenderDog'|'reclaimDog'}
 |{kind:'intro';characterName?:string}
 |{kind:'adopt';dogName:string}
 |{kind:'introNext';scene:number}
 |{kind:'tourNext';section:TourSection}
 |{kind:'rangeHairPaint';cells:number[]}
 |{kind:'rename';name:string}
 |{kind:'renameAdStart'}
 |{kind:'renameAdCancel';attempt:string}
 |{kind:'readMessage';id:string}
 |{kind:'vote';pollId:string;choice:number}
 |{kind:'dailyClaim';day:number;id:TaskId}
 |{kind:'collectFloorCoin';id:number}
 |{kind:'pigStroke'|'buyPig'}
 |{kind:'workJob';id:JobId}
 |{kind:'cleanApartment';day:number}
 |{kind:'squashApartmentRoach';day:number;index:number}
 |{kind:'care';action:Action;food?:FoodId}
 |{kind:'activity';activity:ActivityKind;dogMessAt?:number}
 |{kind:'computerStart'|'computerAbort';id:string;attempt:number}
 |{kind:'computerFinish';id:string;attempt:number;distance?:number}
 |{kind:'wash'|'ball';id:string}
 |{kind:'clothing';category:Category;index:number}
 |{kind:'buyFurniture';id:FurnitureId}
 |{kind:'move';id:FurnitureId;x:number;y:number}
 |{kind:'discharge';startedAt:number;cost:number;balance:number}
 |{kind:'hospitalAdStart';startedAt:number}
 |{kind:'hospitalAdCancel';attempt:string}
 |{kind:'notifications';enabled:boolean}
 |{kind:'admin';values:AdminValues};

export function settleGame(game:Game,now:number,pauses:readonly PausePeriod[]=[],wallTime=now):Game{
 game={...game,furniture:parseFurniture(game.furniture)};
 let updated=trackApartment(advance(game,now,true,pauses),wallTime);
 if(game.tutorial<TUTORIAL.done)return updated;
 updated=recordDailyStats(updated,realGameTime(game.updated,pauses),game);
 const day=dailyDay(wallTime);
 const activity=game.roomAction;
 const ends=activity?.ends??game.restUntil;
 const completion=!game.hospital&&game.sleepUntil===null&&ends!==null&&ends<=now
  ?{at:realGameTime(ends,pauses),state:advance(game,ends,true,pauses)}:null;
 function recordCompletion(state:Game){
  if(!completion)return state;
  const finished=activity?.ends!=null&&!completion.state.roomAction
   ?recordDailyFinish(state,activity.kind,completion.at):state;
  return recordDailyStats(finished,completion.at,completion.state);
 }
 if(game.daily&&game.daily.day<day){
  updated=recordCompletion(updated);
  const boundary=dailyEnd(game.daily.day)-1;
  if(updated.daily?.ids.includes('balancedStats'))updated=recordDailyStats(updated,boundary,advance(game,gameTime(boundary,pauses),true,pauses));
 }
 updated=updateDaily(updated,wallTime);
 const startsAt=dailyStart(day),gameStart=gameTime(startsAt,pauses);
 if(game.daily?.day!==day&&game.updated<=gameStart&&updated.daily?.ids.includes('balancedStats')){
  updated=recordDailyStats(updated,startsAt,advance(game,gameStart,true,pauses));
 }
 return replaceUnavailableDailyTasks(recordDailyStats(recordCompletion(updated),wallTime),wallTime);
}

export function runGameCommand(game:Game,command:GameCommand,now:number,location:Location,admin=false,wallTime=now,pauses:readonly PausePeriod[]=[]):Game{
 const current=recordFloorMess(settleGame(game,now,pauses,wallTime),location);
 if(command.kind==='dailyClaim')return claimDailyReward(current,command.day,command.id);
 if(command.kind==='pigStroke')return strokePig(current,wallTime);
 if(command.kind==='buyPig')return buyPig(current);
 if(command.kind==='workJob')return performJob(current,command.id,wallTime);
 if(command.kind==='cleanApartment'||command.kind==='squashApartmentRoach'){
  const day=dailyDay(wallTime);
  if(command.day!==day||!isLocation(location)||!current.introCompleted||current.health===0||current.hospital||current.tutorial<TUTORIAL.done)return current;
  if(command.kind==='cleanApartment'){
   const next=startApartmentCleaning(current,location,day);
   return next===current?current:recordDailyActivity(next,'apartmentClean',wallTime);
  }
  if(current.roomAction?.kind==='apartmentClean')return current;
  const next=squashApartmentRoach(current,location,day,command.index);
  return next===current?current:recordDailyEvent(next,'squashRoach',wallTime);
 }
 if(command.kind==='collectFloorCoin'){
  const coin=availableFloorCoin(current,wallTime);
  const balance=addMoney(current.economy.balance,floorCoinReward);
  if(!coin||coin.id!==command.id||coin.location!==location||!isMoneyAmount(balance))return current;
  return recordDailyEvent({...current,floorCoinClaim:coin.id,economy:{...current.economy,balance}},'floorCoin',wallTime);
 }
 if(command.kind==='rangeHairPaint'){
  if(!current.introCompleted||current.hospital)return current;
  const hairPaint=addHairPaint(current.hairPaint,command.cells,wallTime);
  return hairPaint===current.hairPaint?current:recordDailyEvent({...current,hairPaint},'rangeWater',wallTime);
 }
 const next=recordDailyStats(recordFloorMess(applyCommand(current,command,location,admin),location),wallTime);
 if(command.kind==='discharge'||command.kind==='surrenderDog')return replaceUnavailableDailyTasks(next,wallTime);
 if(current.tutorial<TUTORIAL.done||current.hospital)return next;
 if(command.kind==='care'&&next.cares>current.cares){
  if(command.action==='feed')return recordDailyMeal(next,command.food==='noodles',wallTime);
  if(command.action==='pet')return recordDailyPet(next,wallTime);
  if(command.action==='sleep')return recordDailyAction(next,'sleep',wallTime);
 }
 if(command.kind==='wake'&&current.sleepUntil!==null&&next.sleepUntil===null)return recordDailyWake(next,wallTime);
 if(command.kind==='feedDog'&&current.dogCare?.lastFedAt!==next.dogCare?.lastFedAt)return recordDailyEvent(next,'dogMeal',wallTime);
 if(command.kind==='activity'&&next.roomAction&&next.roomAction.id!==current.roomAction?.id){
  return recordDailyActivity(next,next.roomAction.kind,wallTime);
 }
 if(command.kind==='ball'&&current.roomAction?.kind==='ball'&&next.roomAction?.kind==='ball'&&next.roomAction.returns>current.roomAction.returns){
  return recordDailyBallReturn(next,wallTime);
 }
 if(command.kind==='computerFinish'&&next.cares>current.cares){
  const run=current.roomAction;
  const started=run?.kind==='computer'&&run.ends===null?run.runStartedAt:undefined;
  return recordDailyFinish(next,'computer',wallTime,validatedRoadDistance(command.distance,started,next.updated));
 }
 return next;
}

function applyCommand(game:Game,command:GameCommand,location:Location,admin:boolean):Game{
 if(!command||!isLocation(location))return game;
 if(!game.introCompleted){
  const scene=game.introScene??0;
  if(command.kind==='introNext'&&command.scene===scene&&scene<LAST_INTRO_SCENE)return {...game,introScene:scene+1};
  if(command.kind!=='intro')return game;
  const characterName=command.characterName===undefined?defaultCharacterName:parseCharacterName(command.characterName);
  if(!characterName)return game;
  const started={...beginTutorial(game.updated),characterName,economy:game.economy,statLimits:game.statLimits};
  if(game.pendingPollGift)started.pendingPollGift=game.pendingPollGift;
  for(const field of game.introEdits??[])started[field]=game[field];
  for(const field of statKeys)started[field]=changeStat(started,field,0);
  return started;
 }
 if(game.hospital){
  if(command.kind==='discharge')return dischargeHospital(game,command.startedAt,command.cost,command.balance);
  return game;
 }
 switch(command.kind){
 case 'tourNext': {
  if(game.tutorial!==TUTORIAL.done||!isTourSection(command.section)||command.section!==game.tourSection)return game;
  const next={...game};
  const section=tourSections[tourSections.indexOf(command.section)+1];
  if(section)next.tourSection=section;
  else delete next.tourSection;
  return next;
 }
 case 'care':
  if(command.action==='feed')return FOOD.some(item=>item.id===command.food)?feed(game,command.food!,game.updated):game;
  return command.action==='pet'||command.action==='sleep'?act(game,command.action,game.updated):game;
 case 'activity':return Object.hasOwn(activities,command.activity)&&!activityReason(game,command.activity,location,command.dogMessAt)?startActivity(game,command.activity,game.updated,location,command.dogMessAt):game;
 case 'computerStart':case 'computerFinish':case 'computerAbort':
  return location==='room'?computerAttempt(game,command.kind,command.id,command.attempt):game;
 case 'cancel':return cancelActivity(game,game.updated);
 case 'wake':return wake(game,game.updated);
 case 'adopt':return adoptDog(game,command.dogName);
 case 'surrenderDog':return surrenderDog(game);
 case 'reclaimDog':return reclaimDog(game);
 case 'buyDogFood':return buyDogFood(game);
 case 'feedDog':return feedDog(game);
 case 'wash':return scrubBath(game,command.id,game.updated);
 case 'ball':return returnBall(game,command.id,game.updated);
 case 'clothing':{
  const {category,index}=command;
  return categoryKeys.includes(category)&&Number.isInteger(index)?applyClothing(game,category,index):game;
 }
 case 'move':return game;
 case 'buyFurniture':return buyFurniture(game,command.id);
 case 'admin':{
  if(!admin||!command.values||typeof command.values!=='object')return game;
  const next={...game,economy:{...game.economy}};
  for(const key of ['health','food','energy','mood','hygiene'] as const){
   const value=command.values[key];
   if(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0)setAdminStat(next,key,value);
  }
  const {balance,xp}=command.values;
  if(isMoneyAmount(balance))next.economy.balance=balance;
  if(typeof xp==='number'&&Number.isSafeInteger(xp)&&xp>=0)next.economy.xp=xp;
  return advance(next,game.updated);
 }
 default:return game;
 }
}
