import {locationIds} from './activities';
import {TUTORIAL} from './balance';
import type {Game} from './game';
import {storedMoney} from './money';

const hour=3_600_000;
const interval=5*hour;
export const floorCoinReward=storedMoney(500);

function roll(slot:number,salt:number){
 let bits=Math.imul(slot^salt,0x45d9f3b);
 bits=Math.imul(bits^(bits>>>16),0x45d9f3b);
 return ((bits^(bits>>>16))>>>0)/2**32;
}

export function availableFloorCoin(game:Pick<Game,'introCompleted'|'tutorial'|'hospital'|'floorCoinClaim'>,wallTime:number){
 if(!game.introCompleted||game.tutorial<TUTORIAL.done||game.hospital)return;
 // The first hour of each five-hour cycle is shared by all players.
 const id=Math.floor(wallTime/interval);
 const startedAt=id*interval;
 if(wallTime>=startedAt+hour||(game.floorCoinClaim??-1)>=id)return;
 const location=locationIds[Math.floor(roll(id,0x4ab21c7d)*locationIds.length)];
 const side=roll(id,0x6259a7f3);
 // Leave the center of the floor clear for the character and the bottom for navigation.
 const x=(side<.5?14:76)+roll(id,0x13dc8bb9)*10;
 const rise=4+roll(id,0x6da7902b)*8;
 return {id,location,x,rise};
}

export function nextFloorCoinChange(wallTime:number){
 const startedAt=Math.floor(wallTime/interval)*interval;
 return startedAt+(wallTime-startedAt<hour?hour:interval);
}

export function remainingFloorCoins(game:Pick<Game,'floorCoinClaim'>,now:number,until:number){
 const slot=Math.floor(now/interval);
 const firstWindow=slot+Number(now>=slot*interval+hour);
 const firstUnclaimed=Math.max(firstWindow,(game.floorCoinClaim??-1)+1);
 return Math.max(0,Math.ceil(until/interval)-firstUnclaimed);
}
