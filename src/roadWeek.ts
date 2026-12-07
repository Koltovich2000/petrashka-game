import {dailyDay,dailyStart} from './dailyClock';
import {storedMoney} from './money';

export type RoadRankingPeriod='all'|'week';
export const roadWeeklyPrize=storedMoney(1000);
export const roadWeeklyPrizeText='Поздравляем! Ты занял первое место в недельном рейтинге «Безумной дороги» и получил 1 000 рублей.';
export const roadWeeklyRule='Каждый понедельник в 12:00 игрок занявший первое место в недельном рейтинге получает 1 000 рублей.';
export const roadWeeklyPrizePrefix='road-weekly:';

// Day 4 of the Unix epoch was a Monday. The daily clock already starts at Moscow noon.
function mondayIndex(time:number){
 return Math.floor((dailyDay(time)-4)/7)*7+4;
}

export const roadWeekStart=(time:number)=>dailyStart(mondayIndex(time));
export const nextRoadWeek=(time:number)=>dailyStart(mondayIndex(time)+7);
