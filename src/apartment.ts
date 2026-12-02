import {apartmentCleanMs,locationIds,type Location} from './activities';
import {TUTORIAL} from './balance';
import {dailyDay} from './dailyTasks';
import type {Game} from './game';
import {storedMoney} from './money';

export type Apartment={cleanDay:number;roaches?:{day:number;masks:Partial<Record<Location,number>>}};
export const apartmentCleanPrice=storedMoney(150);
export const apartmentHealthLoss=[0,0,0,2,4,6,8,10] as const;
export const apartmentRoaches=[0,0,0,0,0,2,5,8] as const;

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
  cleanupLocation:location,apartmentDay:day},economy:{...game.economy,balance:game.economy.balance-apartmentCleanPrice}};
}

export function finishApartmentCleaning(game:Game,wallTime:number):Game{
 return {...game,roomAction:null,apartment:{cleanDay:dailyDay(wallTime)},floorMess:{},
  dogCare:game.dogCare?{...game.dogCare,messes:[]}:null};
}
