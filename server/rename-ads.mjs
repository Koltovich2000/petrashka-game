import {randomUUID} from 'node:crypto';

export function renameAdsStatus(state,config,now){
 if(!config||!state.introCompleted)return undefined;
 const progress=state.renameAdProgress;
 return {blockId:config.blockId,watched:progress?.watched??0,pending:Boolean(progress?.attempt&&progress.attempt.expiresAt>now)};
}

export function startRenameAd(state,now){
 const progress=state.renameAdProgress;
 if(state.hospital||(progress?.watched??0)>=3||progress?.attempt?.expiresAt>now)return {state};
 const attempt={id:randomUUID(),issuedAt:now,expiresAt:now+180_000};
 return {state:{...state,renameAdProgress:{watched:progress?.watched??0,attempt}},attempt:attempt.id};
}

export function cancelRenameAd(state,id){
 const progress=state.renameAdProgress;
 if(progress?.attempt?.id!==id)return state;
 return {...state,renameAdProgress:{watched:progress.watched}};
}

export function recordRenameAd(state,now,timestamp){
 const progress=state.renameAdProgress;
 const attempt=progress?.attempt;
 if(!attempt||timestamp<Math.floor(attempt.issuedAt/1000)||timestamp>Math.floor(attempt.expiresAt/1000)||
  timestamp>Math.floor(now/1000)+5||timestamp<=(state.lastHospitalAdReward??0))return state;
 return {...state,lastHospitalAdReward:timestamp,renameAdProgress:{watched:Math.min(3,progress.watched+1)}};
}
