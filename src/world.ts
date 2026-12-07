import {storedMoney} from './money';

export type PausePeriod={start:number;end:number|null};
export type PollState={
 id:string;question:string;options:string[];endsAt:number;
 choice:number|null;counts:number[]|null;totalVotes:number;manualCounts?:number[];
 gift?:{recipients:number;sent:boolean};
};
export type GameMessage={id:string;text:string;createdAt:number};
export type WorldState={now:number;paused:boolean;poll:PollState|null;message?:GameMessage};
export const pollLimits={question:160,option:80,options:12,maxMinutes:10_080} as const;
export const pollGiftAmount=storedMoney(1000);
export const pollGiftText='Тссс... Я проголосовал также, тебе подарок 1 000 рублей';
export const pollGiftPrefix='poll-gift:';
export const giftSpotlightPrefix='gift-spotlight:';
export const giftSpotlightText='Через подарки вы можете поддержать автора';

export function gameTime(wallTime:number,pauses:readonly PausePeriod[]){
 let paused=0;
 for(const {start,end} of pauses){
  if(start>=wallTime)break;
  paused+=Math.min(wallTime,end??wallTime)-start;
 }
 return wallTime-paused;
}

export function realGameTime(gameAt:number,pauses:readonly PausePeriod[]){
 let paused=0;
 for(const {start,end} of pauses){
  if(gameAt<=start-paused)return gameAt+paused;
  if(end===null)return start;
  paused+=end-start;
 }
 return gameAt+paused;
}
