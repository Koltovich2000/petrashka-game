export function formatDuration(milliseconds:number){
 const seconds=Math.floor(Math.max(0,milliseconds)/1000);
 const hours=Math.floor(seconds/3600);
 const minutes=Math.floor(seconds/60)%60;
 if(hours>0)return minutes>0?`${hours}ч ${minutes}мин`:`${hours}ч`;
 if(minutes>0)return `${minutes}мин`;
 return `${seconds}с`;
}

export function remainingTime(endsAt:number,now:number){
 return formatDuration(Math.ceil((endsAt-now)/1000)*1000);
}
