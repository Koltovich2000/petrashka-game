import {playerLevel} from './economy';
import {TUTORIAL} from './balance';
import {addMoney,isMoneyAmount,storedMoney} from './money';
import type {Game} from './game';

const moscowOffset=3*60*60_000;
const dayMs=24*60*60_000;
export const pigPay=storedMoney(1);
export const pigPrice=storedMoney(500);
const pigEarningsLimit=1500;
const pigStrokeInterval=200;
const pigStrokeBurst=6;

export type JobId='courier'|'gardener';
export const jobs={
 courier:{name:'Курьер',description:'Доставь посылку по городу.',pay:100,icon:'📦'},
 gardener:{name:'Садовник',description:'Приведи в порядок городской сад.',pay:150,icon:'🌿'},
} as const;

export type WorkProgress={pigOwned?:true;pigStrokes:number;pigStrokePending?:boolean;pigNextStrokeAt?:number;
 pigEarnings?:{rubles:number;resetsAt:number};courierDay:number;gardenerDay:number};
export const freshWork=():WorkProgress=>({pigStrokes:0,courierDay:-1,gardenerDay:-1});

export function ownsPig(work:Partial<WorkProgress>|undefined){
 // Keep access for players who had already used the pig before purchases were added.
 return work?.pigOwned===true||(Number.isSafeInteger(work?.pigStrokes)&&(work?.pigStrokes??0)>0);
}

export function parseWork(value:unknown):WorkProgress{
 const defaults=freshWork();
 if(!value||typeof value!=='object')return defaults;
 const source=value as Partial<WorkProgress>;
 const progress:WorkProgress={
  pigStrokes:Number.isSafeInteger(source.pigStrokes)&&source.pigStrokes!>=0?source.pigStrokes!:0,
  courierDay:Number.isSafeInteger(source.courierDay)&&source.courierDay!>=-1?source.courierDay!:-1,
  gardenerDay:Number.isSafeInteger(source.gardenerDay)&&source.gardenerDay!>=-1?source.gardenerDay!:-1,
 };
 if(ownsPig(source))progress.pigOwned=true;
 if(typeof source.pigStrokePending==='boolean')progress.pigStrokePending=source.pigStrokePending;
 if(typeof source.pigNextStrokeAt==='number'&&Number.isSafeInteger(source.pigNextStrokeAt)&&source.pigNextStrokeAt>0)
  progress.pigNextStrokeAt=source.pigNextStrokeAt;
 const earnings=source.pigEarnings;
 if(earnings&&Number.isSafeInteger(earnings.rubles)&&earnings.rubles>0&&earnings.rubles<=pigEarningsLimit&&
  Number.isSafeInteger(earnings.resetsAt)&&earnings.resetsAt>0)progress.pigEarnings={rubles:earnings.rubles,resetsAt:earnings.resetsAt};
 return progress;
}

export const moscowWorkDay=(now:number)=>Math.floor((now+moscowOffset)/dayMs);
export const nextWorkDay=(now:number)=>(moscowWorkDay(now)+1)*dayMs-moscowOffset;
function canEarnMoney(game:Game){
 return game.introCompleted&&game.tutorial===TUTORIAL.done&&!game.hospital&&game.health>0;
}

export function canBuyPig(game:Game){
 return canEarnMoney(game)&&!ownsPig(game.work)&&game.economy.balance>=pigPrice;
}

export function buyPig(game:Game):Game{
 if(!canBuyPig(game))return game;
 const balance=addMoney(game.economy.balance,-pigPrice);
 return {...game,work:{...parseWork(game.work),pigOwned:true},economy:{...game.economy,balance}};
}

export function canStrokePig(game:Game){
 return canEarnMoney(game)&&ownsPig(game.work);
}

export function pigRestUntil(work:WorkProgress|undefined){
 return work?.pigEarnings?.rubles===pigEarningsLimit?work.pigEarnings.resetsAt:0;
}

export function strokePig(game:Game,now:number):Game{
 if(!canStrokePig(game))return game;
 const work=parseWork(game.work);
 const at=Math.floor(now);
 if(at<pigRestUntil(work))return game;
 // Requests queued on a slow connection can arrive nearly simultaneously.
 const pigNextStrokeAt=Math.max(at,work.pigNextStrokeAt??0)+pigStrokeInterval;
 if(pigNextStrokeAt>at+pigStrokeBurst*pigStrokeInterval)return game;
 const pigStrokes=work.pigStrokes+1;
 if(!Number.isSafeInteger(pigStrokes))return game;
 const nextWork={...work,pigNextStrokeAt,pigStrokes,pigStrokePending:!work.pigStrokePending};
 if(nextWork.pigStrokePending)return {...game,work:nextWork};
 const balance=addMoney(game.economy.balance,pigPay);
 if(!isMoneyAmount(balance)||balance<=game.economy.balance)return game;
 const earnings=work.pigEarnings&&at<work.pigEarnings.resetsAt?work.pigEarnings:undefined;
 const rubles=(earnings?.rubles??0)+1;
 // At the cap, give the pig a full day of rest from the last payout.
 nextWork.pigEarnings={rubles,resetsAt:rubles===pigEarningsLimit?at+dayMs:earnings?.resetsAt??at+dayMs};
 return {...game,work:nextWork,economy:{...game.economy,balance}};
}

export function performJob(game:Game,id:JobId,now:number):Game{
 if(!canEarnMoney(game)||game.roomAction||game.sleepUntil!==null||game.restUntil!==null||
  playerLevel(game.economy.xp)<4||!Object.hasOwn(jobs,id))return game;
 const work=parseWork(game.work),day=moscowWorkDay(now);
 const field=id==='courier'?'courierDay':'gardenerDay';
 if(work[field]===day)return game;
 const balance=addMoney(game.economy.balance,jobs[id].pay);
 if(!isMoneyAmount(balance))return game;
 return {...game,work:{...work,[field]:day},economy:{...game.economy,balance}};
}
