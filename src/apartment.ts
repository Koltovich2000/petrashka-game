import {apartmentCleanMs,locationIds,type ApartmentCleaning,type Location} from './activities';
import {TUTORIAL} from './balance';
import {dailyDay} from './dailyClock';
import type {Game} from './game';
import {addMoney,storedMoney} from './money';

export type Apartment={cleanDay:number;roaches?:{day:number;masks:Partial<Record<Location,number>>}};
export const apartmentCleanPrice=storedMoney(150);
export const apartmentHealthLoss=[0,0,0,2,4,6,8,10] as const;
export const apartmentRoaches=[0,0,0,0,0,2,5,8] as const;
export const allSweepZones=0b111;
const sweepOrders=[[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]] as const;

export function clearedBySweep(x:number,zones:number){
 return Boolean(zones&(1<<(x<37?0:x<63?1:2)));
}

function sweepRoll(seed:number,index:number){
 let bits=Math.imul(seed^index,0x45d9f3b);
 bits=Math.imul(bits^(bits>>>16),0x45d9f3b);
 return ((bits^(bits>>>16))>>>0)/2**32;
}

type SweepSession=Pick<ApartmentCleaning,'started'|'ends'|'cleanupLocation'>;
export function apartmentSweepAt({started,ends,cleanupLocation}:SweepSession,now:number){
 const duration=ends-started;
 const elapsed=Math.max(0,Math.min(duration,now-started));
 const roomDuration=duration/locationIds.length;
 const visit=Math.min(locationIds.length-1,Math.floor(elapsed/roomDuration));
 const location=locationIds[(locationIds.indexOf(cleanupLocation)+visit)%locationIds.length];
 const roomElapsed=elapsed-visit*roomDuration;
 const oneThird=Math.round(roomDuration/3),twoThirds=Math.round(2*roomDuration/3);
 const slot=roomElapsed<oneThird?0:roomElapsed<twoThirds?1:2;
 const slotStart=[0,oneThird,twoThirds][slot],slotEnd=[oneThird,twoThirds,roomDuration][slot];
 const clearAt=slotStart+.8*(slotEnd-slotStart);
 const swept=roomElapsed>=clearAt;
 const seed=Math.floor(started)^Math.imul(visit+1,0x9e3779b1);
 const order=sweepOrders[Math.floor(sweepRoll(seed,1)*sweepOrders.length)];
 const cleared=order.slice(0,slot+Number(swept)).reduce<number>((mask,zone)=>mask|(1<<zone),0);
 const zone=order[slot];
 return {location,visit,slot,cleared,x:[30,50,70][zone]+(sweepRoll(seed,slot+2)-.5)*8,
  depth:68+sweepRoll(seed,slot+5)*27,done:elapsed===duration,
  nextChange:started+visit*roomDuration+(swept?slotEnd:clearAt)};
}

export function parseApartment(saved:Apartment|undefined):Apartment|undefined{
 if(!saved||!Number.isSafeInteger(saved.cleanDay))return;
 const {cleanDay,roaches}=saved;
 if(!roaches||!Number.isSafeInteger(roaches.day)||roaches.day<cleanDay+5)return {cleanDay};
 const masks:Partial<Record<Location,number>>={};
 for(const location of locationIds){
  const mask=roaches.masks?.[location];
  if(typeof mask==='number'&&Number.isInteger(mask)&&mask>0&&mask<=255)masks[location]=mask;
 }
 return {cleanDay,roaches:{day:roaches.day,masks}};
}

export function trackApartment(game:Game,wallTime:number):Game{
 if(!game.introCompleted||game.tutorial<TUTORIAL.done||game.apartment)return game;
 return {...game,apartment:{cleanDay:dailyDay(wallTime)}};
}

export function apartmentDirt(apartment:Apartment|undefined,day:number){
 return apartment?Math.max(0,Math.min(7,day-apartment.cleanDay)):0;
}

export function apartmentRoachesLeft(apartment:Apartment|undefined,day:number){
 const perRoom=apartmentRoaches[apartmentDirt(apartment,day)];
 const roaches=apartment?.roaches;
 if(roaches?.day!==day)return perRoom*locationIds.length;
 let count=0;
 for(const room of locationIds){
  const mask=roaches.masks[room]??0;
  for(let index=0;index<perRoom;index++)if(!(mask&(1<<index)))count++;
 }
 return count;
}

export function squashApartmentRoach(game:Game,location:Location,day:number,index:number):Game{
 const apartment=game.apartment;
 if(!apartment||!Number.isInteger(index)||index<0||index>=apartmentRoaches[apartmentDirt(apartment,day)])return game;
 const masks=apartment.roaches?.day===day?apartment.roaches.masks:{};
 const mask=masks[location]??0,bit=1<<index;
 if(mask&bit)return game;
 return {...game,apartment:{...apartment,roaches:{day,masks:{...masks,[location]:mask|bit}}}};
}

export function apartmentNeedsCleaning(game:Game,day:number){
 return Boolean(apartmentDirt(game.apartment,day)||Object.keys(game.floorMess).length||game.dogCare?.messes.length);
}

export function startApartmentCleaning(game:Game,location:Location,day:number):Game{
 if(game.roomAction||game.sleepUntil!==null||game.restUntil!==null||!apartmentNeedsCleaning(game,day)||game.economy.balance<apartmentCleanPrice)return game;
 const started=game.updated;
 return {...game,roomAction:{kind:'apartmentClean',id:`${started}-apartmentClean`,started,ends:started+apartmentCleanMs,bonus:false,
  cleanupLocation:location,apartmentDay:day},economy:{...game.economy,balance:addMoney(game.economy.balance,-apartmentCleanPrice)}};
}

export function finishApartmentCleaning(game:Game,wallTime:number):Game{
 return {...game,roomAction:null,apartment:{cleanDay:dailyDay(wallTime)},floorMess:{},
  dogCare:game.dogCare?{...game.dogCare,messes:[]}:null};
}
