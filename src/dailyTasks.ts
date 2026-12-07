import {FOOD} from './balance';
import {activities,apartmentCleanMs,type ActivityKind} from './activities';
import {apartmentCleanPrice,apartmentNeedsCleaning,apartmentRoachesLeft} from './apartment';
import {dailyDay,dailyEnd,dailyStart} from './dailyClock';
import {dogFoodPrice,dogHungerLimit} from './dogSchedule';
import {remainingFloorCoins} from './floorCoin';
import type {Game} from './game';
import {addMoney,isMoneyAmount} from './money';

export {dailyDay,dailyEnd,dailyStart,nextDailyReset} from './dailyClock';

const dailyPay=[150,350,700] as const;
export const taskCategories={
 care:'Уход за Петрашкой',home:'Квартира',dog:'Питомец',road:'Безумная дорога',
 play:'Игры',training:'Тренировки',range:'Полигон',coins:'Находки',variety:'Разные занятия',
};
const task=(category:keyof typeof taskCategories,tier:0|1|2,target:number,title:string,reward:number=dailyPay[tier])=>
 ({category,tier,target,title,reward});
const activeTasks={
 bathStart:task('care',0,1,'Начни мыться в ванной'),
 petTen:task('care',0,10,'Погладь Петрашку 10 раз'),
 toiletVisit:task('care',0,1,'Посети туалет один раз'),
 noodlesTwice:task('care',1,2,'Покорми Петрашку Дошираком 2 раза'),
 wakeBeforeTen:task('care',1,1,'Разбуди Петрашку до 10:00 МСК'),
 balancedStats:task('care',2,1,'Подними сытость, энергию, гигиену и настроение до 80% или выше одновременно'),

 cleanApartmentOnce:task('home',1,1,'Заверши уборку всей квартиры'),
 squashRoachesThree:task('home',1,3,'Раздави 3 тараканов'),

 dogMeal:task('dog',0,1,'Покорми собаку'),
 dogTray:task('dog',0,1,'Дождись, пока собака сходит в лоток'),

 computerOnce:task('road',0,1,'Заверши 1 заезд в «Безумной дороге»'),
 computerThree:task('road',1,3,'Заверши 3 заезда в «Безумной дороге»'),
 roadLanes20:task('road',1,20,'Пройди 20 полос за один заезд'),
 computerFive:task('road',2,5,'Заверши 5 заездов в «Безумной дороге»'),
 roadLanes45:task('road',2,45,'Пройди 45 полос за один заезд'),

 ballReturns:task('play',0,3,'Верни мяч 3 раза'),
 yogaSession:task('training',1,1,'Заверши занятие йогой'),
 dumbbellSessions:task('training',2,3,'Заверши 3 тренировки с гантелями'),
 rangePaintHair:task('range',0,1,'На полигоне попади водой по волосам Петрашки'),
 floorCoinOnce:task('coins',0,1,'Найди и подбери монетку в квартире'),
 floorCoinsTwice:task('coins',2,2,'Подбери 2 монетки за день'),
 differentActions:task('variety',1,5,'Выполни 5 разных видов действий'),
};
const legacyTasks={
 noodles:task('care',0,5,'Покорми Петрашку лапшой 5 раз',320),
 computer:task('road',0,3,'Заверши 3 сеанса за компьютером',320),
 shower:task('care',0,1,'Отправь Петрашку в душ',320),
 feed:task('care',0,10,'Покорми персонажа 10 раз',320),
 earlyWake:task('care',1,1,'Разбуди персонажа с 00:00 до 10:00 МСК',550),
 variety:task('variety',1,5,'Выполни 5 разных действий',550),
 pet:task('care',1,20,'Погладь Петрашку 20 раз',550),
 healthy:task('care',2,1,'К концу дня держи сытость, энергию, гигиену и настроение выше 80%',1000),
 noSleep:task('care',2,1,'Проведи 24 часа без сна',1000),
 dumbbells:task('training',2,5,'Заверши 5 тренировок с гантелями',1000),
 nightComputer:task('road',2,1,'Заверши сеанс за компьютером, начатый с 23:00 до полуночи МСК',1000),
};
export const tasks={...activeTasks,...legacyTasks};
type ActiveTask=keyof typeof activeTasks;
export type TaskId=keyof typeof tasks;
export type DailyProgress={
 day:number;rules?:2|3;ids:TaskId[];counts:Partial<Record<TaskId,number>>;
 actions:string[];
};
export type DailyReward={day:number;id:TaskId};

const hour=3_600_000;
const activeTaskIds=Object.keys(activeTasks) as ActiveTask[];
const tierTasks=dailyPay.map((_,tier)=>activeTaskIds.filter(id=>activeTasks[id].tier===tier));
const noodlePrice=FOOD.find(item=>item.id==='noodles')!.price;
const isBeforeTen=(day:number,time:number)=>time<dailyStart(day)+22*hour;

function hasRequiredProgress(id:TaskId,game:Game){
 switch(id){
  case 'yogaSession':return Boolean(game.furniture.yoga);
  case 'dumbbellSessions':case 'dumbbells':return Boolean(game.furniture.dumbbells);
  case 'dogMeal':return Boolean(game.dog&&game.dogCare);
  case 'dogTray':return Boolean(game.dog&&game.dogCare&&game.furniture.tray);
  default:return true;
 }
}

function taskPicker(day:number,game:Game,now:number){
 const availableMoney=(game.dailyRewards??[]).reduce((sum,{id})=>addMoney(sum,tasks[id]?.reward??0),game.economy.balance);
 const remaining=dailyEnd(day)-now;
 const coins=remainingFloorCoins(game,now,dailyEnd(day));
 const action=game.roomAction;
 const dog=game.dogCare;
 const playerOffset=Math.trunc(game.born)>>>0;
 function hasTime(kind:'yoga'|'tray'|'apartmentClean'){
  const duration=action?.kind===kind&&action.ends!==null?action.ends-game.updated:activities[kind].minutes*60_000;
  return remaining>duration;
 }
 function eligible(id:ActiveTask){
  if(!hasRequiredProgress(id,game))return false;
  switch(id){
   case 'noodlesTwice':return availableMoney>=noodlePrice*activeTasks.noodlesTwice.target;
   case 'wakeBeforeTen':return isBeforeTen(day,now);
   case 'dogMeal':return Boolean(dog&&(game.dogFood||availableMoney>=dogFoodPrice)
    &&game.updated+remaining>dog.lastFedAt+dogHungerLimit/100);
   case 'dogTray':return hasTime('tray');
   case 'yogaSession':return hasTime('yoga');
   case 'squashRoachesThree':return action?.kind!=='apartmentClean'&&apartmentRoachesLeft(game.apartment,day)>=activeTasks[id].target;
   case 'cleanApartmentOnce':return hasTime('apartmentClean')
    &&(action?.kind==='apartmentClean'||(availableMoney>=apartmentCleanPrice&&apartmentNeedsCleaning(game,day)));
   case 'floorCoinOnce':case 'floorCoinsTwice':return coins>=activeTasks[id].target;
   default:return true;
  }
 }
 return (tier:number,assigned:TaskId[],avoid:TaskId[])=>{
  const categories=new Set(assigned.map(id=>tasks[id].category));
  const available=tierTasks[tier].filter(id=>{
   const {category}=activeTasks[id];
   return !assigned.includes(id)&&eligible(id)&&(!categories.has(category)||(category!=='road'&&category!=='coins'));
  });
  if(!available.length)return;
  const offset=day+tier*3+playerOffset;
  const index=((offset%available.length)+available.length)%available.length;
  const rotated=[...available.slice(index),...available.slice(0,index)];
  const newTheme=(id:ActiveTask)=>!categories.has(activeTasks[id].category);
  return rotated.find(id=>newTheme(id)&&!avoid.includes(id))
   ??rotated.find(id=>!avoid.includes(id))??rotated.find(newTheme)??rotated[0];
 };
}

export function newDaily(day:number,game:Game,now:number):DailyProgress{
 const previous=game.daily&&game.daily.day<day?game.daily.ids:[];
 const pick=taskPicker(day,game,now);
 const ids:TaskId[]=[];
 for(const tier of [0,1,2]){
  const selected=pick(tier,ids,previous);
  if(selected)ids.push(selected);
 }
 return {day,rules:3,ids,counts:{},actions:[]};
}

export function replaceUnavailableDailyTasks(game:Game,now:number):Game{
 const daily=game.daily;
 if(!daily||daily.day!==dailyDay(now))return game;
 const unavailable=daily.ids.filter(id=>!hasRequiredProgress(id,game)&&(daily.counts[id]??0)<tasks[id].target
  &&!game.dailyRewards?.some(reward=>reward.day===daily.day&&reward.id===id));
 if(!unavailable.length)return game;
 const kept=daily.ids.filter(id=>!unavailable.includes(id));
 const counts={...daily.counts};
 const pick=taskPicker(daily.day,game,now);
 const ids=daily.ids.map(id=>{
  if(!unavailable.includes(id))return id;
  const replacement=pick(tasks[id].tier,kept,daily.ids);
  if(!replacement)return id;
  delete counts[id];
  kept.push(replacement);
  return replacement;
 });
 return {...game,daily:{...daily,ids,counts}};
}

function progressTask(game:Game,id:ActiveTask,amount=1){
 const daily=game.daily;
 if(!daily?.ids.includes(id))return game;
 const before=daily.counts[id]??0;
 if(amount<=0||before>=tasks[id].target)return game;
 const count=Math.min(before+amount,tasks[id].target);
 const next={...game,daily:{...daily,counts:{...daily.counts,[id]:count}}};
 if(count===tasks[id].target){
  next.dailyRewards=[...(game.dailyRewards??[]),{day:daily.day,id}];
 }
 return next;
}

const replacements:Partial<Record<TaskId,ActiveTask>>={
 computer:'computerOnce',variety:'differentActions',dumbbells:'dumbbellSessions',healthy:'balancedStats',
};

export function updateDaily(game:Game,now:number):Game{
 const previous=game.daily,day=dailyDay(now);
 if(previous?.day===day&&previous.rules===3)return game;
 const daily=newDaily(day,game,now);
 const next={...game,daily};
 if(previous?.day!==day)return next;
 if(previous.rules===2){
  const canKeepWake=!Number.isInteger(day)||(previous.counts.wakeBeforeTen??0)>=tasks.wakeBeforeTen.target
   ||game.dailyRewards?.some(reward=>reward.day===day&&reward.id==='wakeBeforeTen');
  const ids=canKeepWake?previous.ids:previous.ids.map(id=>id==='wakeBeforeTen'?daily.ids[tasks[id].tier]:id);
  return {...game,daily:{...previous,ids,rules:3}};
 }

 // Completed tasks retain their promised rewards and occupy their original difficulty slot.
 const transfers:{id:ActiveTask;count:number}[]=[];
 for(const id of previous.ids){
  if(!Object.hasOwn(legacyTasks,id))continue;
  const {tier,target}=tasks[id];
  const count=previous.counts[id]??0;
  if(count>=target||game.dailyRewards?.some(reward=>reward.day===day&&reward.id===id)){
   daily.ids[tier]=id;
   daily.counts[id]=target;
   continue;
  }
  const replacement=replacements[id];
  if(!replacement||(!count&&id!=='healthy')||(id==='dumbbells'&&!game.furniture.dumbbells))continue;
  daily.ids[tier]=replacement;
  if(id==='variety')daily.actions=previous.actions;
  if(count)transfers.push({id:replacement,count});
 }
 return transfers.reduce<Game>((state,{id,count})=>progressTask(state,id,count),next);
}

export function recordDailyAction(game:Game,action:string,at:number){
 const daily=game.daily;
 if(!daily||daily.day!==dailyDay(at)||!daily.ids.includes('differentActions')||daily.actions.includes(action))return game;
 return progressTask({...game,daily:{...daily,actions:[...daily.actions,action]}},'differentActions');
}

export function recordDailyMeal(game:Game,noodles:boolean,time:number){
 if(game.daily?.day!==dailyDay(time))return game;
 const next=recordDailyAction(game,'feed',time);
 return noodles?progressTask(next,'noodlesTwice'):next;
}

export function recordDailyPet(game:Game,time:number){
 if(game.daily?.day!==dailyDay(time))return game;
 return progressTask(recordDailyAction(game,'pet',time),'petTen');
}

export function recordDailyWake(game:Game,time:number){
 if(game.daily?.day!==dailyDay(time))return game;
 const next=recordDailyAction(game,'wake',time);
 return time>=dailyStart(game.daily.day)+12*hour&&isBeforeTen(game.daily.day,time)?progressTask(next,'wakeBeforeTen'):next;
}

export function recordDailyActivity(game:Game,activity:string,at:number){
 if(game.daily?.day!==dailyDay(at))return game;
 const next=recordDailyAction(game,activity,at);
 return activity==='bath'?progressTask(next,'bathStart'):next;
}

export function recordDailyBallReturn(game:Game,at:number){
 return game.daily?.day===dailyDay(at)?progressTask(game,'ballReturns'):game;
}

const eventTasks={
 floorCoin:['floorCoinOnce','floorCoinsTwice'],
 squashRoach:['squashRoachesThree'],
 dogMeal:['dogMeal'],
 rangeWater:['rangePaintHair'],
} satisfies Record<string,ActiveTask[]>;

export function recordDailyEvent(game:Game,event:keyof typeof eventTasks,at:number){
 if(game.daily?.day!==dailyDay(at))return game;
 const ids:ActiveTask[]=eventTasks[event];
 return ids.reduce((state,id)=>progressTask(state,id),recordDailyAction(game,event,at));
}

const finishTasks:Partial<Record<ActivityKind,ActiveTask>>={
 toilet:'toiletVisit',tray:'dogTray',apartmentClean:'cleanApartmentOnce',
 yoga:'yogaSession',dumbbells:'dumbbellSessions',
};

export function recordDailyFinish(game:Game,activity:ActivityKind,at:number,distance?:number){
 if(game.daily?.day!==dailyDay(at))return game;
 if(activity==='computer'){
  const completed=progressTask(progressTask(progressTask(game,'computerOnce'),'computerThree'),'computerFive');
  if(distance===undefined)return completed;
  return (['roadLanes20','roadLanes45'] as const).reduce((state,id)=>
   progressTask(state,id,distance-(state.daily?.counts[id]??0)),completed);
 }
 const id=finishTasks[activity];
 return id?progressTask(game,id):game;
}

export function recordDailyStats(game:Game,at:number,state=game){
 if(game.daily?.day!==dailyDay(at)||!game.daily.ids.includes('balancedStats')||state.hospital||state.health===0)return game;
 return [state.food,state.energy,state.hygiene,state.mood].every(value=>value>=80)?progressTask(game,'balancedStats'):game;
}

export function claimDailyReward(game:Game,day:number,id:TaskId){
 const pending=game.dailyRewards;
 if(!Object.hasOwn(tasks,id)||!pending?.some(reward=>reward.day===day&&reward.id===id))return game;
 const balance=addMoney(game.economy.balance,tasks[id].reward);
 if(!isMoneyAmount(balance))return game;
 return {...game,dailyRewards:pending.filter(reward=>reward.day!==day||reward.id!==id),economy:{...game.economy,balance}};
}
