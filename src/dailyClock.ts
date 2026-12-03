const dayMs=24*3_600_000;
const moscowNoon=9*3_600_000; // 12:00 Moscow time is 09:00 UTC.

export const dailyDay=(time:number)=>Math.floor((time-moscowNoon)/dayMs);
export const dailyStart=(day:number)=>day*dayMs+moscowNoon;
export const dailyEnd=(day:number)=>dailyStart(day+1);
export const nextDailyReset=(time:number)=>dailyEnd(dailyDay(time));
