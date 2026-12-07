import assert from 'node:assert/strict';
import test from 'node:test';
import {feed,fresh,parseSave} from './game';
import {FOOD,levelRequirement} from './balance';
import {displayMoney} from './money';
import {buyPig,moscowWorkDay,ownsPig,performJob,pigPrice,pigRestUntil,strokePig} from './work';

const morning=Date.parse('2026-12-05T05:00:00.000Z');

function purchasePig(){
 const game=fresh(morning);
 return buyPig({...game,economy:{...game.economy,balance:pigPrice}});
}

test('buying the pig charges once and its ownership survives a reload',()=>{
 const freshGame=fresh(morning);
 assert.equal(buyPig(freshGame),freshGame);
 assert.equal(strokePig(freshGame,morning),freshGame);
 const bought=purchasePig();
 assert.equal(bought.economy.balance,0);
 assert.ok(ownsPig(bought.work));
 assert.equal(buyPig(bought),bought);
 const loaded=parseSave(JSON.stringify(bought),morning,true);
 assert.ok(ownsPig(loaded.work));
 assert.equal(loaded.work?.pigStrokes,0);
});

test('every two pig strokes pay one ruble outside the former visit hours',()=>{
 let game=purchasePig();
 for(let i=1;i<=100;i++){
  game=strokePig(game,morning+i*60_000);
  assert.equal(displayMoney(game.economy.balance),Math.floor(i/2));
  assert.equal(game.work?.pigStrokes,i);
 }
});

test('quick pig strokes can queue without allowing an unlimited burst',()=>{
 const first=strokePig(purchasePig(),morning);
 let game=first;
 for(let i=0;i<100;i++)game=strokePig(game,morning);
 assert.ok(game.work!.pigStrokes>1&&game.work!.pigStrokes<100);
 assert.equal(displayMoney(game.economy.balance),Math.floor(game.work!.pigStrokes/2));
 const later=strokePig(game,morning+1000);
 assert.equal(later.work!.pigStrokes,game.work!.pigStrokes+1);
 assert.equal(displayMoney(later.economy.balance),Math.floor(later.work!.pigStrokes/2));
});

test('other jobs unlock at level four and pay once per Moscow day',()=>{
 const game=fresh(morning);
 assert.equal(performJob(game,'courier',morning),game);
 const xp=[1,2,3].reduce((sum,level)=>sum+levelRequirement(level),0);
 const levelFour={...game,economy:{...game.economy,xp}};
 const paid=performJob(levelFour,'courier',morning);
 assert.equal(paid.economy.balance,100);
 assert.equal(paid.work?.courierDay,moscowWorkDay(morning));
 assert.equal(performJob(paid,'courier',morning+60_000),paid);
 assert.equal(performJob(paid,'gardener',morning).economy.balance,250);
 assert.equal(performJob(paid,'courier',morning+24*60*60_000).economy.balance,200);
});

test('the pig pays at most 1500 rubles and rests for 24 hours after reaching the cap',()=>{
 const start=Date.parse('2026-12-05T20:50:00Z');
 const day=24*60*60_000;
 let game=purchasePig();
 for(let i=0;i<3000;i++)game=strokePig(game,start+i*250);
 const reachedAt=start+2999*250;
 const restUntil=reachedAt+day;
 assert.equal(displayMoney(game.economy.balance),1500);
 assert.equal(pigRestUntil(game.work),restUntil);
 assert.equal(strokePig(game,reachedAt+1000),game);
 const loaded=parseSave(JSON.stringify(game),reachedAt,true);
 assert.equal(pigRestUntil(loaded.work),restUntil);
 assert.equal(strokePig(loaded,restUntil-1),loaded);
 const first=strokePig(loaded,restUntil);
 const second=strokePig(first,restUntil+250);
 assert.equal(displayMoney(first.economy.balance),1500);
 assert.equal(displayMoney(second.economy.balance),1501);
 assert.deepEqual(second.work?.pigEarnings,{rubles:1,resetsAt:restUntil+250+day});
});

test('a pig earnings window below the cap starts over after 24 hours',()=>{
 const day=24*60*60_000;
 const first=strokePig(purchasePig(),morning);
 const paid=strokePig(first,morning+250);
 const next=strokePig(paid,morning+day+250);
 const paidAgain=strokePig(next,morning+day+500);
 assert.equal(displayMoney(paidAgain.economy.balance),2);
 assert.deepEqual(paidAgain.work?.pigEarnings,{rubles:1,resetsAt:morning+2*day+500});
});

test('a single ruble survives spending and reloading an existing save',()=>{
 const game=fresh(morning);
 const price=FOOD.find(food=>food.id==='burger')!.price;
 const oldSave={...game,food:55,economy:{balance:price,xp:0},
  work:{...game.work,pigStrokes:1,pigWindow:morning,pigLastStrokeAt:morning,pigTest:{visible:false,until:morning+60_000}}};
 const first=strokePig(parseSave(JSON.stringify(oldSave),morning,true),morning);
 assert.equal(first.economy.balance,price);
 const savedProgress=parseSave(JSON.stringify(first),morning,true);
 const earned=strokePig(savedProgress,morning+1000);
 assert.equal(displayMoney(earned.economy.balance),displayMoney(price)+1);
 const spent=feed(earned,'burger',morning);
 assert.equal(displayMoney(spent.economy.balance),1);
 const loaded=parseSave(JSON.stringify(spent),morning,true);
 assert.equal(displayMoney(loaded.economy.balance),1);
 assert.equal(loaded.work?.pigStrokes,3);
});
