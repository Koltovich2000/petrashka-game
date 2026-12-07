import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createHmac,randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {fresh} from '../src/game.ts';
import {availableFloorCoin,nextFloorCoinChange} from '../src/floorCoin.ts';
import {locationIds} from '../src/activities.ts';
import {displayMoney} from '../src/money.ts';
import {pigPrice} from '../src/work.ts';
import {giftSpotlightPrefix,giftSpotlightText} from '../src/world.ts';
import {nextRoadWeek,roadWeekStart,roadWeeklyPrizePrefix,roadWeeklyPrizeText} from '../src/roadWeek.ts';
import {TUTORIAL} from '../src/balance.ts';
import {maxSuggestionLength} from '../src/suggestions.ts';
import {applyClothing} from '../src/economy.ts';
import {clothingPrice} from '../src/wardrobe.ts';
import {issueGameSession,gameSessionId} from './game-session.mjs';
import {createGameApi} from './game-api.mjs';
import {openGameStore} from './game-store.mjs';
import {createAppServer} from './index.mjs';

const hour=3_600_000;

async function appRequest(server,url,body,headers={}){
 const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
 Object.assign(req,{url,method:body===undefined?'GET':'POST',headers:{'content-type':'application/json',...headers}});
 const response={};
 await server.listeners('request')[0](req,{
  setHeader(){},writeHead(status){response.status=status;},end(raw){response.data=JSON.parse(raw);},
 });
 return response;
}

test('a shared floor coin lasts one hour and pays each player once per appearance',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-floor-coin-'));
 const databasePath=join(directory,'game.sqlite');
 const start=Math.floor(1_700_000_000_000/(5*hour))*5*hour;
 let now=start;
 const botToken='floor-coin-test';
 const api=createGameApi({botToken,admins:new Set(),databasePath,databaseUrl:'',clock:()=>now});
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 const store=await openGameStore(databasePath);
 for(const id of ['101','102','103'])await store.change(id,()=>({state:fresh(start),events:[]}));
 await store.close();
 const request=async(id,coin,location,extra={})=>{
  const req={method:'POST',headers:{authorization:'Bearer '+issueGameSession(id,botToken,now),'content-type':'application/json'},
   iterator:async function*(){yield Buffer.from(JSON.stringify({location,command:{kind:'collectFloorCoin',id:coin},...extra}));}};
  const response={};
  await api.handle(req,{setHeader(){},writeHead(status){response.status=status;},end(raw){response.data=JSON.parse(raw);}});
  assert.equal(response.status,200);
  return response.data.state;
 };
 const coin=availableFloorCoin(fresh(start),now);
 assert.deepEqual(availableFloorCoin(fresh(start),start+hour-1),coin);
 assert.equal(nextFloorCoinChange(now),start+hour);
 assert.equal(nextFloorCoinChange(start+hour),start+5*hour);
 const otherRoom=locationIds.find(location=>location!==coin.location);
 assert.equal((await request('101',coin.id,otherRoom)).economy.balance,0);
 assert.equal((await request('101',coin.id+1,coin.location)).economy.balance,0);
 const claims=await Promise.all([request('101',coin.id,coin.location),request('101',coin.id,coin.location),request('102',coin.id,coin.location)]);
 for(const state of claims){
  assert.equal(state.floorCoinClaim,coin.id);
  assert.equal(displayMoney(state.economy.balance),500);
  assert.equal(availableFloorCoin(state,now),undefined);
 }
 now=start+hour;
 assert.equal(availableFloorCoin(fresh(start),now),undefined);
 assert.equal((await request('103',coin.id,coin.location,{now:start})).economy.balance,0);
 now=start+5*hour;
 const next=availableFloorCoin(fresh(start),now);
 assert.equal(next.id,coin.id+1);
 assert.equal(displayMoney((await request('101',next.id,next.location)).economy.balance),1000);
});

test('the game API charges for the pig once and credits its strokes to the saved balance',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-pig-'));
 const databasePath=join(directory,'game.sqlite');
 const now=Date.parse('2026-12-05T05:30:00Z');
 const botToken='pig-test';
 const server=createAppServer({botToken,game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{databasePath:':memory:'}});
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const store=await openGameStore(databasePath);
 const game=fresh(now);
 await store.change('123',()=>({state:{...game,economy:{...game.economy,balance:pigPrice}},events:[]}));
 await store.close();
 const command=kind=>appRequest(server,'/api/game',{location:'room',command:{kind}},
  {authorization:'Bearer '+issueGameSession('123',botToken,now)});
 const before=await command('pigStroke');
 assert.equal(before.status,200);
 assert.equal(before.data.state.economy.balance,pigPrice);
 for(const [kind,balance] of [['buyPig',0],['buyPig',0],['pigStroke',0],['sync',0],['pigStroke',1],['pigStroke',1],['pigStroke',2],['sync',2]]){
  const response=await command(kind);
  assert.equal(response.status,200);
  assert.equal(displayMoney(response.data.state.economy.balance),balance);
  assert.equal(response.data.state.work.pigOwned,true);
 }
});

test('road rankings record a completed best, paginate, and include the viewer outside the current page',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-road-ranking-'));
 const databasePath=join(directory,'game.sqlite');
 let now=1_700_000_000_000;
 const botToken='road-ranking-test';
 const api=createGameApi({botToken,admins:new Set(),databasePath,databaseUrl:'',clock:()=>now});
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 const store=await openGameStore(databasePath);
 for(let i=1;i<=12;i++){
  const state={...fresh(now),characterName:'Игрок '+i};
  await store.change(String(i),()=>({state,nameKey:'игрок '+i,events:[],
   ...(i<12?{roadRecord:{distance:100-i,at:now}}:{})}));
 }
 await store.close();
 const request=async(command,token=issueGameSession('12',botToken,now))=>{
  const req={method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},
   iterator:async function*(){yield Buffer.from(JSON.stringify({location:'room',command}));}};
  const result={};
  await api.handle(req,{setHeader(){},writeHead(code){result.code=code;},end(body){result.body=JSON.parse(body);}});
  return result;
 };
 assert.equal((await request({kind:'roadRanking',page:1},'bad-token')).code,401);
 assert.equal((await request({kind:'roadRanking',page:0})).code,400);
 assert.equal((await request({kind:'roadRanking',page:1})).body.own,null);
 const {body:{state:{roomAction:{id}}}}=await request({kind:'activity',activity:'computer'});
 await request({kind:'computerStart',id,attempt:1});
 now+=3000;
 await request({kind:'computerFinish',id,attempt:1,distance:9});
 await request({kind:'computerStart',id,attempt:2});
 now+=3000;
 await request({kind:'computerFinish',id,attempt:2,distance:2});
 await request({kind:'computerStart',id,attempt:3});
 await request({kind:'computerFinish',id,attempt:3,distance:999});
 const {page,pages,entries,own}=(await request({kind:'roadRanking',page:1})).body;
 assert.deepEqual([page,pages,entries.length],[1,2,10]);
 assert.deepEqual(entries[0],{name:'Игрок 1',place:1,distance:99,self:false});
 assert.deepEqual(own,{name:'Игрок 12',place:12,distance:9,self:true});
 const second=(await request({kind:'roadRanking',page:2})).body;
 assert.deepEqual(second.entries.map(row=>row.place),[11,12]);
 assert.deepEqual(second.entries[1],own);
});

test('the weekly road ranking resets at Moscow noon and rewards only the first player once',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-road-weekly-'));
 const databasePath=join(directory,'game.sqlite');
 const reset=Date.UTC(2026,11,7,9);
 let now=reset-60_000;
 const botToken='weekly-road-test';
 const config={botToken,admins:new Set(),databasePath,databaseUrl:'',clock:()=>now};
 let api=createGameApi(config);
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 assert.equal(nextRoadWeek(reset-1),reset);
 assert.equal(roadWeekStart(reset),reset);
 const previousWeek=roadWeekStart(now);
 const store=await openGameStore(databasePath);
 for(const [id,name] of [['1','Первый'],['2','Второй']]){
  await store.change(id,()=>({state:{...fresh(now),characterName:name},nameKey:name.toLowerCase(),events:[],
   ...(id==='2'?{roadRecord:{distance:90,at:now}}:{})}));
 }
 await store.close();
 async function request(id,command){
  const req={method:'POST',headers:{authorization:'Bearer '+issueGameSession(id,botToken,now),'content-type':'application/json'},
   iterator:async function*(){yield Buffer.from(JSON.stringify({location:'room',command}));}};
  const result={};
  await api.handle(req,{setHeader(){},writeHead(status){result.status=status;},end(body){result.body=JSON.parse(body);}});
  assert.equal(result.status,200,JSON.stringify(result.body));
  return result.body;
 }
 async function record(player,distance){
  const {state:{roomAction}}=await request(player,{kind:'activity',activity:'computer'});
  const {id}=roomAction;
  const attempt=roomAction.attempt+1;
  const {state:{roomAction:started}}=await request(player,{kind:'computerStart',id,attempt});
  assert.equal(started.running,true);
  now+=2000;
  await request(player,{kind:'computerFinish',id,attempt,distance});
 }
 const weekly={kind:'roadRanking',period:'week',page:1};
 assert.equal((await request('2',weekly)).own,null);
 await record('1',12);
 await record('2',12);
 now=reset-1;
 const before=await request('2',weekly);
 assert.equal(before.resetsAt,reset);
 assert.deepEqual(before.entries.map(({name,distance})=>[name,distance]),[['Первый',12],['Второй',12]]);
 assert.equal(before.own.place,2);
 assert.equal(displayMoney((await request('1',{kind:'sync'})).state.economy.balance),0);

 // Catch up after a restart at the cutoff, even when requests arrive together.
 await api.close();
 now=reset;
 api=createGameApi(config);
 const [winner,other,newWeek]=await Promise.all([
  request('1',{kind:'sync'}),request('2',{kind:'sync'}),request('1',weekly),
 ]);
 const awardId=roadWeeklyPrizePrefix+previousWeek;
 assert.deepEqual(winner.world.message,{id:awardId,text:roadWeeklyPrizeText,createdAt:reset});
 assert.equal(displayMoney(winner.state.economy.balance),1000);
 assert.equal(displayMoney(other.state.economy.balance),0);
 assert.equal(other.world.message,undefined);
 assert.deepEqual(newWeek.entries,[]);
 const all=await request('1',{kind:'roadRanking',period:'all',page:1});
 assert.deepEqual(all.entries.map(row=>row.distance),[90,12]);
 const read=await request('1',{kind:'readMessage',id:awardId});
 assert.equal(read.world.message,undefined);
 assert.equal(displayMoney(read.state.economy.balance),1000);

 await record('2',4);
 assert.equal((await request('2',weekly)).own.distance,4);
 now=nextRoadWeek(reset);
 const secondWinner=await request('2',{kind:'sync'});
 assert.equal(displayMoney(secondWinner.state.economy.balance),1000);
 assert.equal(secondWinner.world.message.id,roadWeeklyPrizePrefix+reset);
 assert.equal(displayMoney((await request('1',{kind:'sync'})).state.economy.balance),1000);
});

test('the game API authenticates players, applies server time, and commits billing and sales once',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-medical-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const databasePath=join(directory,'game.sqlite');
 const origin=1_700_000_000_000;
 let now=origin;
 const botToken='temporary-test-secret';
 const api=createGameApi({botToken,admins:new Set(),databasePath,databaseUrl:'',clock:()=>now});
 t.after(()=>api.close());
 const token=issueGameSession('123',botToken,origin);
 assert.equal(gameSessionId('Bearer '+token,botToken,origin+12*hour),null);
 assert.equal(gameSessionId('Bearer '+token.replace('123.','456.'),botToken,origin),null);

 async function request(player,command,extra={},authorization=issueGameSession(player,botToken,now)){
  const body=Buffer.from(JSON.stringify({location:'room',command,...extra}));
  const req={method:'POST',headers:{authorization:'Bearer '+authorization,'content-type':'application/json'},
   iterator:async function*(){yield body;}};
  let code,value;
  const res={setHeader(){},writeHead(status){code=status;},end(raw){value=JSON.parse(raw);}};
  await api.handle(req,res);
  return {code,...value};
 }

 const initial=fresh(origin);
 const purchased=applyClothing({...initial,economy:{balance:clothingPrice('top',1)+100,xp:500}},'top',1);
 const bought={...purchased,closet:{...purchased.closet,paid:{top:{1:120}}}};
 const trusted=await openGameStore(databasePath);
 await trusted.change('123',()=>({state:{...bought,health:0},events:[]}));
 await trusted.close();
 assert.equal((await request('123',{kind:'sync'},{},'forged')).code,401);
 let result=await request('123',{kind:'sync'},{now:origin+100*hour});
 assert.equal(result.state.hospital.startedAt,origin);
 assert.equal(result.state.hospital.cost,100);

 now+=3*hour;
 const simultaneous=await Promise.all([request('123',{kind:'sync'}),request('123',{kind:'sync'})]);
 for(const {state} of simultaneous){
  assert.equal(state.hospital.cost,400);
  assert.equal(state.hospital.balanceSpent,0);
  assert.equal(state.hospital.sales.length,0);
  assert.equal(state.closet.outfit.top,1);
 }
 const another=await request('456',{kind:'sync'},{legacySave:JSON.stringify(bought)});
 assert.equal(another.state.hospital,null);
 assert.equal(another.state.introCompleted,false);
 assert.equal(another.state.economy.balance,0);

 result=await request('123',{kind:'admin',values:{balance:99999}});
 assert.equal(result.code,403);
 assert.equal((await request('123',{kind:'sync'})).state.economy.balance,100);
 const settle={kind:'discharge',startedAt:origin,cost:400,balance:100};
 const stale=await request('123',{...settle,cost:200});
 assert.equal(stale.state.hospital.cost,400);
 const repeats=await Promise.all([request('123',settle),request('123',settle)]);
 assert.ok(repeats.every(({state})=>state.hospital===null&&state.health===50&&state.economy.balance===0&&state.medicalDebt===0));
 const stored=new DatabaseSync(databasePath);
 const history=stored.prepare("SELECT details FROM petrashka_medical_history WHERE player_id='123' ORDER BY rowid").all().map(row=>JSON.parse(row.details));
 assert.deepEqual(history.map(event=>event.type),['admit','bill','bill','sale','discharge']);
 assert.equal(history.at(-1).writtenOff,180);
 stored.close();
});

test('a hospital Stars payment is bound to the payer and stay, survives restart and refunds a late charge',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-hospital-stars-'));
 const databasePath=join(directory,'game.sqlite');
 const origin=Date.now();
 let now=origin+24*hour;
 const botToken='hospital-test-token';
 const webhookSecret='hospital_test_secret_123456789012345';
 const calls=[];
 const options={botToken,game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{webhookSecret,
  botApi(method,data){
   calls.push({method,data});
   return method==='refundStarPayment'?true:'https://t.me/$test_hospital_invoice';
  },
 }};
 const bought=applyClothing({...fresh(origin),economy:{balance:clothingPrice('top',1)+150,xp:500}},'top',1);
 const store=await openGameStore(databasePath);
 const payload='hospital:'+randomUUID(),secondPayload='hospital:'+randomUUID(),unapprovedPayload='hospital:'+randomUUID();
 for(const [id,invoice,query] of [['123',payload,'query-1'],['456',secondPayload,'other-query'],['789',unapprovedPayload]]){
  await store.change(id,()=>({state:{...bought,health:0,hospitalInvoice:{
   id:invoice,startedAt:origin,issuedAt:now,checkout:query?{id:query,at:now}:undefined,
  }},events:[]}));
 }
 await store.close();
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const request=(url,body,headers)=>appRequest(server,url,body,headers);
 const hook='/api/telegram/gifts-webhook';
 const update=body=>request(hook,body,{'x-telegram-bot-api-secret-token':webhookSecret});
 const game=(id,command={kind:'sync'})=>request('/api/game',{location:'room',command},{authorization:'Bearer '+issueGameSession(String(id),botToken,now)});
 const checkout=(id,payload,query='query-1',total_amount=25)=>({pre_checkout_query:{id:query,from:{id},invoice_payload:payload,total_amount,currency:'XTR'}});
 const paid=(id,payload,charge)=>({message:{from:{id},successful_payment:{
  invoice_payload:payload,total_amount:25,currency:'XTR',telegram_payment_charge_id:charge,
 }}});

 assert.equal((await request('/api/hospital/invoice',{startedAt:origin})).status,404);
 assert.equal((await update(checkout(789,unapprovedPayload))).data.ok,false);
 assert.equal((await request(hook,checkout(123,payload))).status,403);
 assert.equal((await update(checkout(456,payload))).data.ok,false);
 assert.equal((await update(checkout(123,payload,'query-1',1))).data.ok,false);
 assert.equal((await update(checkout(123,payload))).data.ok,true);
 assert.equal((await update(checkout(123,payload))).data.ok,true);
 assert.equal((await update(checkout(123,payload,'query-2'))).data.ok,false);
 let current=(await game(123,{kind:'discharge',startedAt:origin,cost:2500,balance:150})).data;
 assert.equal(current.hospitalPaymentPending,true);
 assert.equal(current.state.hospital.cost,2500);
 assert.equal(current.state.hospitalInvoice,undefined);

 server.emit('close');
 server=createAppServer(options);
 const firstPayment=paid(123,payload,'charge-1');
 const repeated=await Promise.all([update(firstPayment),update(firstPayment)]);
 assert.ok(repeated.every(reply=>reply.status===200));
 current=(await game(123)).data;
 assert.equal(current.hospitalPaymentPending,false);
 assert.equal(current.state.hospital,null);
 assert.deepEqual(current.state.economy,bought.economy);
 assert.deepEqual(current.state.closet,bought.closet);
 assert.equal(current.state.hospitalReceipts,undefined);
 assert.equal(calls.filter(call=>call.method==='refundStarPayment').length,0);

 assert.equal((await update(checkout(456,secondPayload,'other-query'))).data.ok,true);
 now+=4*60_000;
 const paidWithRubles=(await game(456,{kind:'discharge',startedAt:origin,cost:2500,balance:150})).data.state;
 assert.equal(paidWithRubles.hospital,null);
 assert.equal(paidWithRubles.economy.balance,0);
 assert.equal(paidWithRubles.closet.outfit.top,0);
 const latePayment=paid(456,secondPayload,'charge-2');
 assert.equal((await update(latePayment)).status,200);
 assert.equal((await update(latePayment)).status,200);
 assert.deepEqual(calls.filter(call=>call.method==='refundStarPayment'),[
  {method:'refundStarPayment',data:{user_id:456,telegram_payment_charge_id:'charge-2'}},
 ]);
 assert.equal((await game(456)).data.state.economy.balance,0);
});

test('hospital discharge requires three distinct Adsun confirmations for the active stay',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-hospital-ads-'));
 const databasePath=join(directory,'game.sqlite');
 const origin=1_700_000_000_000;
 let now=origin+24*hour;
 const botToken='hospital-ads-test-token';
 const blockId='50001',secret='hospital_ads_test_secret_123456789';
 const options={botToken,game:{databasePath,databaseUrl:'',clock:()=>now,
  hospitalAdBlockId:blockId,hospitalAdRewardSecret:secret}};
 const bought=applyClothing({...fresh(origin),economy:{balance:clothingPrice('top',1)+150,xp:500}},'top',1);
 const store=await openGameStore(databasePath);
 await store.change('123',()=>({state:{...bought,health:0},events:[]}));
 await store.close();
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const game=(command={kind:'sync'})=>appRequest(server,'/api/game',{location:'room',command},
  {authorization:'Bearer '+issueGameSession('123',botToken,now)});
 const start=()=>game({kind:'hospitalAdStart',startedAt:origin});
 const reward=(timestamp=Math.floor(now/1000),overrides={})=>appRequest(server,'/api/hospital/ad-reward?'+
  new URLSearchParams({key:secret,userid:'123',block:blockId,timestamp:String(timestamp),...overrides}));

 assert.equal((await reward(undefined,{key:'invalid'})).status,403);
 assert.equal((await reward(undefined,{block:'another'})).status,403);
 assert.equal((await reward('invalid')).status,400);
 assert.equal((await reward(undefined,{userid:'999'})).status,200);
 assert.equal((await reward()).status,200);
 assert.deepEqual((await game()).data.hospitalAds,{blockId,watched:0,pending:false});
 assert.equal((await game({kind:'hospitalAdStart',startedAt:origin-1})).data.hospitalAdAttempt,undefined);

 const starts=await Promise.all([start(),start()]);
 const attempt=starts.find(reply=>reply.data.hospitalAdAttempt).data.hospitalAdAttempt;
 assert.equal(starts.filter(reply=>reply.data.hospitalAdAttempt).length,1);
 assert.equal((await game({kind:'hospitalAdCancel',attempt:'wrong-attempt'})).data.hospitalAds.pending,true);
 assert.equal((await game({kind:'hospitalAdCancel',attempt})).data.hospitalAds.pending,false);
 now+=15_000;
 assert.equal((await reward()).status,200);
 assert.equal((await game()).data.hospitalAds.watched,0);

 assert.ok((await start()).data.hospitalAdAttempt);
 now+=15_000;
 const first=Math.floor(now/1000);
 const repeated=await Promise.all([reward(first),reward(first)]);
 assert.ok(repeated.every(reply=>reply.status===200));
 assert.deepEqual((await game()).data.hospitalAds,{blockId,watched:1,pending:false});

 server.emit('close');
 server=createAppServer(options);
 const current=(await game()).data;
 assert.equal(current.hospitalAds.watched,1);
 assert.equal(current.state.hospital.cost,2500);
 assert.equal(current.state.hospitalAdProgress,undefined);
 assert.equal(current.state.lastHospitalAdReward,undefined);

 now+=1_000;
 assert.ok((await start()).data.hospitalAdAttempt);
 now+=15_000;
 await reward(first);
 await reward(Math.floor(now/1000)+60);
 assert.equal((await game()).data.hospitalAds.watched,1);
 const second=Math.floor(now/1000);
 assert.equal((await reward(second)).status,200);
 assert.equal((await reward(second)).status,200);
 const afterSecond=(await game()).data;
 assert.equal(afterSecond.hospitalAds.watched,2);
 assert.ok(afterSecond.state.hospital);
 server.emit('close');
 server=createAppServer(options);
 assert.equal((await game()).data.hospitalAds.watched,2);
 now+=1_000;
 assert.ok((await start()).data.hospitalAdAttempt);
 await reward(second);
 assert.equal((await game()).data.hospitalAds.watched,2);
 now+=15_000;
 const third=Math.floor(now/1000);
 await Promise.all([reward(third),reward(third)]);
 const discharged=(await game()).data;
 assert.equal(discharged.state.hospital,null);
 assert.equal(discharged.hospitalAds,undefined);
 assert.equal(discharged.state.medicalDebt,0);
 assert.deepEqual(discharged.state.economy,bought.economy);
 assert.deepEqual(discharged.state.closet,bought.closet);
 const db=new DatabaseSync(databasePath);
 const history=db.prepare('SELECT details FROM petrashka_medical_history ORDER BY rowid').all().map(row=>JSON.parse(row.details));
 assert.deepEqual(history.map(event=>event.type),['admit','bill','discharge']);
 assert.equal(history.at(-1).method,'ads');
 assert.equal(db.prepare("SELECT id FROM petrashka_players WHERE id='999'").get(),undefined);
 db.close();
});

test('rewarded discharge is available immediately with the first hour charged',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-hospital-zero-debt-'));
 let now=Date.now();
 const botToken='hospital-zero-debt-test-token';
 const blockId='50001',secret='hospital_ads_test_secret_123456789';
 const databasePath=join(directory,'game.sqlite');
 const store=await openGameStore(databasePath);
 const before={...fresh(now),health:0,economy:{balance:150,xp:0}};
 await store.change('123',()=>({state:before,events:[]}));
 await store.close();
 const server=createAppServer({botToken,game:{databasePath,databaseUrl:'',clock:()=>now,
  hospitalAdBlockId:blockId,hospitalAdRewardSecret:secret}});
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const game=(command={kind:'sync'})=>appRequest(server,'/api/game',{location:'room',command},
  {authorization:'Bearer '+issueGameSession('123',botToken,now)});
 const admitted=(await game()).data;
 assert.equal(admitted.state.hospital.cost,100);
 assert.deepEqual(admitted.hospitalAds,{blockId,watched:0,pending:false});
 for(let watched=1;watched<=3;watched++){
  assert.ok((await game({kind:'hospitalAdStart',startedAt:admitted.state.hospital.startedAt})).data.hospitalAdAttempt);
  now+=15_000;
  const query=new URLSearchParams({key:secret,block:blockId,userid:'123',timestamp:String(Math.floor(now/1000))});
  assert.equal((await appRequest(server,'/api/hospital/ad-reward?'+query)).status,200);
  const current=(await game()).data;
  if(watched<3){
   assert.equal(current.state.hospital.cost,100);
   assert.equal(current.hospitalAds.watched,watched);
  }else{
   assert.equal(current.state.hospital,null);
   assert.equal(current.hospitalAds,undefined);
   assert.deepEqual(current.state.economy,before.economy);
  }
 }
});

test('admin directory upgrades existing profiles and applies only authorized, idempotent changes',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-admin-'));
 t.after(()=>rm(directory,{recursive:true,force:true}));
 const databasePath=join(directory,'game.sqlite');
 const now=Date.now();
 const legacy=new DatabaseSync(databasePath);
 legacy.exec('CREATE TABLE petrashka_players (id TEXT PRIMARY KEY, state TEXT NOT NULL)');
 const add=legacy.prepare('INSERT INTO petrashka_players VALUES(?,?)');
 add.run('111',JSON.stringify({...fresh(now-hour),mood:1000,statLimits:{energy:999,mood:1000}}));
 add.run('222',JSON.stringify(fresh(now-48*hour)));
 add.run('333',JSON.stringify({...fresh(now-48*hour),economy:{balance:200,xp:90}}));
 legacy.close();

 const botToken='temporary-admin-test-secret';
 const server=createAppServer({botToken,adminIds:'111',game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{databasePath:':memory:'}});
 t.after(()=>server.emit('close'));
 const dispatch=server.listeners('request')[0];
 const token=id=>issueGameSession(id,botToken,now);
 async function request(url,authorization,body){
  const req=Readable.from(body===undefined?[]:[Buffer.from(JSON.stringify(body))]);
  req.url=url;req.method=body===undefined?'GET':'POST';
  req.headers={authorization:authorization?'Bearer '+authorization:undefined,'content-type':'application/json'};
  let status,data;
  await dispatch(req,{setHeader(){},writeHead(value){status=value;},end(raw){data=JSON.parse(raw);}});
  return {status,data};
 }
 function signedProfile(id,username){
  const params=new URLSearchParams({auth_date:String(Math.floor(now/1000)),user:JSON.stringify({id,username})});
  const key=createHmac('sha256','WebAppData').update(botToken).digest();
  const message=Array.from(params,([key,value])=>`${key}=${value}`).join('\n');
  params.set('hash',createHmac('sha256',key).update(message).digest('hex'));
  return params.toString();
 }

 assert.equal((await request('/api/admin/players',undefined)).status,401);
 assert.equal((await request('/api/admin/players',token('222'))).status,403);
 assert.equal((await request('/api/admin/journal',token('222'))).status,403);
 assert.equal((await request('/api/admin/gifts',token('222'))).status,403);
 const auth=await request('/api/telegram/auth',undefined,{initData:signedProfile(222,'TestPlayer')});
 assert.equal(auth.data.user.isAdmin,false);
 const searched=await request('/api/admin/players?q=testplayer',token('111'));
 assert.equal(searched.data.total,3);
 assert.equal(searched.data.active,2);
 assert.deepEqual(searched.data.players.map(row=>[row.id,row.name]),[['222','@TestPlayer']]);
 assert.equal((await request('/api/admin/players?q=333',token('111'))).data.players[0].id,'333');

 const edit={kind:'edit',values:{health:85,mood:59,hygiene:110,xp:300},operationId:randomUUID()};
 assert.equal((await request('/api/admin/players/333',token('222'),edit)).status,403);
 assert.equal((await request('/api/admin/players/999',token('111'),edit)).status,404);
 assert.equal((await request('/api/admin/players/333',token('111'),{...edit,values:{hygiene:-1}})).status,400);
 const edited=await request('/api/admin/players/333',token('111'),edit);
 assert.equal(edited.data.player.values.health,85);
 assert.equal(edited.data.player.values.hygiene,100);
 assert.equal(edited.data.player.limits.hygiene,100);
 assert.equal(edited.data.player.values.mood,59);
 assert.equal(edited.data.player.values.xp,300);

 const credit={kind:'credit',amount:1000,operationId:randomUUID()};
 const retries=await Promise.all([request('/api/admin/players/333',token('111'),credit),request('/api/admin/players/333',token('111'),credit)]);
 assert.deepEqual(retries.map(reply=>reply.data.player.balance),[1200,1200]);
 assert.equal((await request('/api/admin/players/333',token('111'),{...credit,amount:2000})).status,409);
 const updated=await request('/api/game',token('333'),{location:'room',command:{kind:'sync'}});
 assert.equal(updated.data.state.economy.balance,1200);
 assert.equal(updated.data.state.mood,59);
 assert.equal((await request('/api/admin/players/111',token('111'))).data.player.balance,0);
 const journal=(await request('/api/admin/journal',token('111'))).data.entries;
 assert.equal(journal.length,2);
 const entry=journal.find(row=>row.kind==='credit');
 assert.deepEqual(entry.changes.balance,{before:200,after:1200});
 assert.equal(entry.playerId,'333');
 assert.equal(entry.adminId,'111');

 const newcomer=await request('/api/telegram/auth',undefined,{initData:signedProfile(444,'NewPlayer')});
 const gift=await request('/api/admin/players/444',token('111'),{...credit,operationId:randomUUID()});
 assert.equal(gift.data.player.balance,1000);
 const bulk={operationId:randomUUID(),fields:['mood','hygiene'],delta:-65};
 const adjust=(body,admin='111')=>request('/api/admin/players/adjust',token(admin),body);
 const limits=async()=>(await request('/api/admin/players/stat-limits',token('111'))).data;
 assert.deepEqual(await limits(),{health:100,food:100,mood:100,energy:100,hygiene:100});
 const migrated=(await request('/api/admin/players/111',token('111'))).data.player;
 assert.ok(migrated.values.mood<=100);
 assert.equal(migrated.limits.mood,100);
 assert.equal(migrated.limits.energy,100);
 assert.equal((await adjust(bulk,'222')).status,403);
 assert.equal((await adjust({...bulk,fields:['balance']})).status,400);
 const result=await Promise.all([adjust(bulk),adjust(bulk)]);
 assert.ok(result.every(reply=>reply.data.total===4&&reply.data.affected===4));
 assert.equal((await adjust({...bulk,delta:-1})).status,409);
 const card=(await request('/api/admin/players/333',token('111'))).data.player;
 assert.equal(card.values.mood,35);
 assert.equal(card.limits.mood,35);
 assert.equal(card.values.hygiene,35);
 assert.equal(card.limits.hygiene,35);
 assert.equal(card.balance,1200);
 assert.deepEqual(await limits(),{health:100,food:100,mood:35,energy:100,hygiene:35});
 const raised=await adjust({operationId:randomUUID(),fields:['energy'],delta:10});
 assert.equal((await adjust({operationId:randomUUID(),fields:['mood'],delta:Number.MAX_SAFE_INTEGER})).status,409);
 assert.equal(raised.data.affected,4);
 assert.equal(raised.data.target,'limit');
 assert.deepEqual(raised.data.changes,{energy:{before:100,after:110}});
 const afterRaise=(await request('/api/admin/players/333',token('111'))).data.player;
 assert.equal(afterRaise.limits.energy,110);
 assert.equal(afterRaise.values.energy,card.values.energy);
 const afterIntro=await request('/api/game',newcomer.data.user.gameToken,{location:'room',command:{kind:'intro'}});
 assert.equal(afterIntro.data.state.economy.balance,1000);
 assert.equal(afterIntro.data.state.hygiene,35);
 assert.equal(afterIntro.data.state.energy,85);
 assert.equal(afterIntro.data.state.statLimits.energy,110);
 assert.equal(afterIntro.data.state.statLimits.hygiene,35);
 const audit=(await request('/api/admin/journal',token('111'))).data.entries;
 assert.equal(audit.filter(row=>row.kind==='adjust').length,2);
});

test('shared limits apply to new players and survive a restart',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-stat-limits-'));
 const options={botToken:'stat-limit-test',admins:new Set(['111']),databasePath:join(directory,'game.sqlite'),databaseUrl:''};
 let api=createGameApi(options);
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 const lowered=await api.adjustPlayers('111',randomUUID(),{fields:['energy'],delta:-25});
 assert.equal(lowered.changed,true);
 assert.equal(lowered.total,0);
 await api.close();
 api=createGameApi(options);
 await api.rememberProfile({id:'222',displayName:'Новый игрок'});
 const card=await api.player('222');
 assert.equal(card.limits.energy,75);
 assert.equal(card.values.energy,75);
 assert.equal((await api.statLimits()).energy,75);
});

test('raising or restoring a shared limit preserves stats below it and clamps higher stats',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-stat-limit-adjustment-'));
 const databasePath=join(directory,'game.sqlite'),now=Date.now();
 const api=createGameApi({botToken:'stat-limit-test',admins:new Set(['111']),databasePath,databaseUrl:'',clock:()=>now});
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 const store=await openGameStore(databasePath);
 for(const id of ['222','333'])await store.change(id,()=>({state:{...fresh(now),food:90},events:[]}));
 await store.close();
 const adjust=delta=>api.adjustPlayers('111',randomUUID(),{fields:['food'],delta});
 const playerFood=async id=>{
  const {values,limits}=await api.player(id);
  return [values.food,limits.food];
 };
 assert.deepEqual(await playerFood('222'),[90,100]);
 await adjust(10);
 assert.deepEqual(await playerFood('222'),[90,110]);
 assert.deepEqual(await playerFood('333'),[90,110]);
 await api.editPlayer('333','111',randomUUID(),{kind:'edit',values:{food:105}});
 await adjust(-10);
 assert.deepEqual(await playerFood('222'),[90,100]);
 assert.deepEqual(await playerFood('333'),[100,100]);
 await adjust(-20);
 assert.deepEqual(await playerFood('222'),[80,80]);
 assert.deepEqual(await playerFood('333'),[80,80]);
});

test('reopening the server keeps intro scenes, tutorial progress and money for the same Telegram ID',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-restart-'));
 const databasePath=join(directory,'game.sqlite');
 const botToken='restart-test-token';
 const options={botToken,admins:new Set(),databasePath,databaseUrl:''};
 let api=createGameApi(options);
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 async function restart(){
  await api.close();
  api=createGameApi(options);
  await api.rememberProfile({id:'123',displayName:'Test'});
 }
 async function command(command){
  const req=Readable.from([Buffer.from(JSON.stringify({location:'room',command}))]);
  req.method='POST';
  req.headers={'content-type':'application/json',authorization:'Bearer '+issueGameSession('123',botToken)};
  let status,reply;
  await api.handle(req,{writeHead(code){status=code;},end(raw){reply=JSON.parse(raw);}});
  assert.equal(status,200);
  return reply.state;
 }
 await command({kind:'introNext',scene:0});
 await restart();
 assert.equal((await command({kind:'sync'})).introScene,1);
 assert.equal((await command({kind:'introNext',scene:0})).introScene,1);
 await command({kind:'introNext',scene:1});
 await command({kind:'introNext',scene:2});
 assert.equal((await command({kind:'intro',characterName:'а'.repeat(25)})).introCompleted,false);
 await command({kind:'intro',characterName:'  Миша  '});
 const before=await command({kind:'care',action:'feed',food:'free'});
 assert.ok(before.tutorial>0);
 await restart();
 const restored=await command({kind:'sync'});
 assert.equal(restored.introCompleted,true);
 assert.equal(restored.characterName,'Миша');
 assert.equal(restored.tutorial,before.tutorial);
 assert.deepEqual(restored.economy,before.economy);
});

test('global pause and poll survive server reopen, while voting and its deadline use wall time',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-world-'));
 const databasePath=join(directory,'game.sqlite');
 const origin=Date.now();
 let now=origin;
 const botToken='test-world-token';
 const options={botToken,adminIds:'111',game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{databasePath:':memory:'}};
 const prepare=await openGameStore(databasePath);
 await prepare.change('222',()=>({state:fresh(origin),events:[]}));
 await prepare.close();
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});

 async function request(url,player,body){
  const req=Readable.from(body?[Buffer.from(JSON.stringify(body))]:[]);
  Object.assign(req,{url,method:body?'POST':'GET',headers:{
   'content-type':'application/json',authorization:'Bearer '+issueGameSession(player,botToken),
  }});
  let status,data;
  await server.listeners('request')[0](req,{setHeader(){},writeHead(value){status=value;},end(raw){data=JSON.parse(raw);}});
  return {status,data};
 }
 const game=(command={kind:'sync'},player='222')=>request('/api/game',player,{location:'room',command});
 const world=command=>request('/api/admin/world','111',command);
 now+=3*60_000;
 const paused={kind:'pause',paused:true};
 assert.equal((await request('/api/admin/world','222',paused)).status,403);
 assert.equal((await world(paused)).data.paused,true);
 now+=30*60_000;
 assert.equal((await game({kind:'care',action:'sleep'})).data.state.sleepUntil,null);
 assert.equal((await world()).data.paused,true);
 assert.equal((await world({kind:'pause',paused:false})).data.paused,false);
 now+=60_000;
 assert.equal((await world(paused)).data.paused,true);
 const id=randomUUID();
 const poll={kind:'poll',id,question:'Куда поедем?',options:['В город','За город'],minutes:15};
 const published=await Promise.all([world(poll),world(poll)]);
 assert.ok(published.every(answer=>answer.status===200));
 assert.equal((await world({...poll,id:randomUUID()})).status,409);
 assert.equal((await game()).data.world.poll.counts,null);
 assert.equal((await game({kind:'vote',pollId:id,choice:0})).data.world.poll.choice,0);
 assert.deepEqual((await game({kind:'vote',pollId:id,choice:1})).data.world.poll.counts,[1,0]);
 assert.equal((await game(undefined,'333')).data.world.poll.counts,null);
 assert.equal((await game(undefined,'333')).data.world.poll.totalVotes,1);
 const manual={kind:'manualVotes',id,counts:[7,2]};
 assert.equal((await request('/api/admin/world','222',manual)).status,403);
 assert.equal((await world({...manual,counts:[-1,0]})).status,400);
 assert.equal((await world({...manual,counts:[1]})).status,400);
 const manualResults=await Promise.all([world(manual),world(manual)]);
 for(const result of manualResults){
  assert.deepEqual(result.data.poll.counts,[8,2]);
  assert.deepEqual(result.data.poll.manualCounts,[7,2]);
 }
 assert.deepEqual((await game()).data.world.poll.counts,[8,2]);
 assert.equal((await game()).data.world.poll.manualCounts,undefined);
 server.emit('close');server=createAppServer(options);
 assert.deepEqual((await world()).data.poll.counts,[8,2]);
 assert.deepEqual((await world({...manual,counts:[0,0]})).data.poll.counts,[1,0]);


 server.emit('close');
 server=createAppServer(options);
 now+=14*60_000;
 const stillPaused=await game({kind:'care',action:'sleep'});
 assert.equal(stillPaused.data.state.sleepUntil,null);
 assert.equal(stillPaused.data.state.food,100);
 assert.equal(stillPaused.data.world.paused,true);
 now+=7*60_000;
 const resumed=await game();
 assert.equal(resumed.data.state.food,99.25);
 assert.equal(resumed.data.state.updated,origin+10*60_000);
 assert.equal(resumed.data.world.paused,false);
 assert.deepEqual((await game(undefined,'333')).data.world.poll.counts,[1,0]);
 assert.equal((await game({kind:'vote',pollId:id,choice:1},'333')).status,409);
 assert.equal((await world({kind:'manualVotes',id,counts:[3,0]})).status,409);

 // Early resume closes a linked poll, reveals its final count and rejects further votes.
 assert.equal((await world(paused)).data.paused,true);
 const second={...poll,id:randomUUID()};
 assert.equal((await world(second)).status,200);
 assert.equal((await game({kind:'vote',pollId:second.id,choice:1})).status,200);
 now+=60_000;
 const early=await world({kind:'pause',paused:false});
 assert.equal(early.data.paused,false);
 assert.equal(early.data.poll.endsAt,now);
 assert.deepEqual((await game(undefined,'333')).data.world.poll.counts,[0,1]);
 assert.equal((await game({kind:'vote',pollId:second.id,choice:0},'333')).status,409);
 assert.equal((await world(second)).status,200);
 assert.equal((await world()).data.poll.endsAt,now);
 assert.equal((await game({kind:'care',action:'sleep'})).data.state.sleepUntil,-1);

 // A new manual pause does not inherit the deadline of an already-ended poll.
 assert.equal((await world(paused)).data.paused,true);
 now+=30*60_000;
 assert.equal((await game()).data.world.paused,true);

 // Removing the final result does not republish a prior vote.
 const removePoll=id=>({kind:'removePoll',id});
 assert.equal((await request('/api/admin/world','222',removePoll(second.id))).status,403);
 assert.equal((await world(removePoll('invalid-id'))).status,400);
 assert.deepEqual((await world(removePoll(second.id))).data,{now,paused:true,poll:null});
 assert.equal((await game(undefined,'333')).data.world.poll,null);

 // An active poll can be cancelled and safely replaced, including in the same tick.
 const third={...poll,id:randomUUID()};
 assert.equal((await world(third)).data.poll.id,third.id);
 assert.equal((await game({kind:'vote',pollId:third.id,choice:0})).status,200);
 const removed=await Promise.all([world(removePoll(third.id)),world(removePoll(third.id))]);
 assert.ok(removed.every(answer=>answer.status===200&&answer.data.poll===null&&answer.data.paused));
 assert.equal((await game({kind:'vote',pollId:third.id,choice:0},'333')).status,409);
 const fourth={...poll,id:randomUUID()};
 assert.equal((await world(fourth)).data.poll.id,fourth.id);
 assert.equal((await world(removePoll(third.id))).data.poll.id,fourth.id);
 assert.equal((await world(removePoll(fourth.id))).data.poll,null);
 now+=31*60_000;
 server.emit('close');
 server=createAppServer(options);
 assert.deepEqual((await world()).data,{now,paused:true,poll:null});
 assert.equal((await world({kind:'pause',paused:false})).data.paused,false);
});

test('character names are unique in concurrent requests and legacy conflicts keep player progress',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-names-'));
 const databasePath=join(directory,'game.sqlite');
 const now=Date.now();
 const legacy=new DatabaseSync(databasePath);
 legacy.exec('CREATE TABLE petrashka_players (id TEXT PRIMARY KEY, state TEXT NOT NULL)');
 const add=legacy.prepare('INSERT INTO petrashka_players VALUES (?,?)');
 add.run('111',JSON.stringify({...fresh(now-60_000),characterName:'Рыжий Кот'}));
 add.run('222',JSON.stringify({...fresh(now),characterName:'РЫЖИЙ  КОТ',economy:{balance:432,xp:500}}));
 legacy.close();
 let api;
 const botToken='temporary-names-token';
 const options={botToken,admins:new Set(),databasePath,databaseUrl:'',clock:()=>now};
 api=createGameApi(options);
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});

 async function command(player,command){
  const req=Readable.from([Buffer.from(JSON.stringify({location:'room',command}))]);
  req.method='POST';
  req.headers={'content-type':'application/json',authorization:'Bearer '+issueGameSession(player,botToken,now)};
  let status,data;
  await api.handle(req,{writeHead(code){status=code;},end(raw){data=JSON.parse(raw);}});
  return {status,data};
 }
 const sync=player=>command(player,{kind:'sync'});
 const choose=(player,characterName)=>command(player,{kind:'intro',characterName});
 assert.equal((await sync('111')).data.needsCharacterName,false);
 assert.equal((await sync('222')).data.needsCharacterName,true);
 const taken=await choose('222','  рыжий кот ');
 assert.deepEqual(taken,{status:409,data:{error:'character_name_taken'}});
 const recovered=(await choose('222','  Лисёнок  ')).data;
 assert.equal(recovered.needsCharacterName,false);
 assert.equal(recovered.state.characterName,'Лисёнок');
 assert.equal(recovered.state.economy.balance,432);
 assert.equal(recovered.state.economy.xp,500);
 assert.equal(recovered.state.tutorial,fresh(now).tutorial);

 const results=await Promise.all([choose('333','Зефир'),choose('444','  ЗЕФИР ')]);
 assert.deepEqual(results.map(result=>result.status).sort(),[200,409]);
 const loser=results[0].status===409?'333':'444';
 assert.equal((await sync(loser)).data.state.introCompleted,false);
 await api.close();
 api=createGameApi(options);
 assert.equal((await choose(loser,'зефир')).status,409);
 assert.equal((await choose(loser,'Мармелад')).data.state.characterName,'Мармелад');
 assert.equal((await choose('555','Лисе\u0308нок')).status,409);
});


test('direct zero health bypasses protection, while bulk limits preserve a positive health maximum',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-zero-health-'));
 const databasePath=join(directory,'game.sqlite'),now=Date.now();
 const api=createGameApi({botToken:'test-token',admins:new Set(['111']),databasePath,databaseUrl:'',clock:()=>now});
 t.after(async()=>{await api.close();await rm(directory,{recursive:true,force:true});});
 const store=await openGameStore(databasePath);
 for(const id of ['222','333'])await store.change(id,()=>({state:{...fresh(now),protectedUntil:now+6*hour},events:[]}));
 await store.close();
 const edit=await api.editPlayer('222','111',randomUUID(),{kind:'edit',values:{health:0}});
 assert.equal(edit.values.health,0);assert.equal(edit.hospitalized,true);
 await api.adjustPlayers('111',randomUUID(),{delta:-100,fields:['health']});
 const player=await api.player('333');
 assert.equal(player.values.health,1);assert.equal(player.limits.health,1);assert.equal(player.hospitalized,false);
 const hospitalized=await api.player('222');
 assert.equal(hospitalized.values.health,0);assert.equal(hospitalized.limits.health,1);assert.equal(hospitalized.hospitalized,true);
});

test('admin broadcast is authorized and polls support twelve distinct choices',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-admin-broadcast-'));
 const botToken='broadcast-test-token',now=Date.now();
 const server=createAppServer({botToken,adminIds:'123',game:{databasePath:join(directory,'game.sqlite'),databaseUrl:'',clock:()=>now,
  notificationOptions:{appUrl:'https://t.me/test_bot/play',fetchApi:async()=>{throw new Error('No live sends');}}}});
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const call=(body,id='123')=>appRequest(server,'/api/admin/world',body,{authorization:'Bearer '+issueGameSession(id,botToken,now)});
 const message={kind:'broadcast',id:randomUUID(),text:'Новости игры'};
 assert.equal((await call(message,'456')).status,403);
 assert.equal((await call({...message,text:' '})).status,400);
 assert.equal((await call(message)).status,200);
 assert.equal((await call(message)).status,200);
 const options=Array.from({length:12},(_,i)=>`Ответ ${i+1}`);
 const poll={kind:'poll',id:randomUUID(),question:'Выбирай',options,minutes:10};
 assert.equal((await call({...poll,options:[...options,'Лишний']})).status,400);
 const created=await call(poll);
 assert.equal(created.status,200);
 assert.deepEqual(created.data.poll.options,options);
 const vote=await appRequest(server,'/api/game',{location:'room',command:{kind:'vote',pollId:poll.id,choice:11}},
  {authorization:'Bearer '+issueGameSession('456',botToken,now)});
 assert.equal(vote.status,200);
 assert.equal(vote.data.world.poll.choice,11);
 assert.equal(vote.data.world.poll.counts[11],1);
});

test('in-game messages queue for offline players, persist receipts and reject unauthorized publishing',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-messages-'));
 const databasePath=join(directory,'game.sqlite');
 const now=Date.now();
 const botToken='test-message-token';
 const options={botToken,adminIds:'111',game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{databasePath:':memory:'}};
 const prepare=await openGameStore(databasePath);
 for(const id of ['222','333'])await prepare.change(id,()=>({state:fresh(now),events:[]}));
 await prepare.close();
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const request=(url,player,body)=>appRequest(server,url,body,{authorization:'Bearer '+issueGameSession(player,botToken)});
 const sync=(player='222',command={kind:'sync'})=>request('/api/game',player,{location:'room',command});
 const first={kind:'gameMessage',id:randomUUID(),text:'Первое\nсообщение'};
 const second={kind:'gameMessage',id:randomUUID(),text:'Второе сообщение'};
 const spotlight={kind:'giftSpotlight',id:randomUUID()};
 const spotlightId=giftSpotlightPrefix+spotlight.id;
 assert.equal((await request('/api/admin/world','222',first)).status,403);
 assert.equal((await request('/api/admin/world','111',first)).status,200);
 assert.equal((await request('/api/admin/world','111',first)).status,200);
 assert.equal((await request('/api/admin/world','111',{...first,text:'Другой текст'})).status,409);
 assert.equal((await request('/api/admin/world','111',second)).status,200);
 assert.equal((await request('/api/admin/world','222',spotlight)).status,403);
 assert.equal((await request('/api/admin/world','111',spotlight)).status,200);
 assert.equal((await request('/api/admin/world','111',spotlight)).status,200);
 assert.equal((await sync()).data.world.message.id,first.id);
 server.emit('close');
 server=createAppServer(options);
 assert.equal((await sync()).data.world.message.text,first.text);
 assert.equal((await sync('222',{kind:'readMessage',id:first.id})).data.world.message.id,second.id);
 assert.equal((await sync('222',{kind:'readMessage',id:first.id})).data.world.message.id,second.id);
 assert.equal((await sync('333')).data.world.message.id,first.id);
 const pending=(await sync('222',{kind:'readMessage',id:second.id})).data.world.message;
 assert.equal(pending.id,spotlightId);
 assert.equal(pending.text,giftSpotlightText);
 assert.equal((await sync('222',{kind:'readMessage',id:spotlightId})).data.world.message,undefined);
 server.emit('close');
 server=createAppServer(options);
 assert.equal((await sync()).data.world.message,undefined);
 assert.equal((await sync('333')).data.world.message.id,first.id);
 assert.equal((await sync('444')).data.world.message,undefined);
});

test('suggestions store the signed-in player, survive retries and are listed only for admins',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-suggestions-'));
 const databasePath=join(directory,'game.sqlite');
 let now=Date.now();
 const botToken='temporary-suggestions-test-secret';
 const options={botToken,adminIds:'111',game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{databasePath:':memory:'}};
 const store=await openGameStore(databasePath);
 await store.change('222',()=>({state:{...fresh(now),characterName:'Рыжик'},events:[]}));
 await store.change('333',()=>({state:{...fresh(now),characterName:'Полосатик'},events:[]}));
 await store.close();
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const request=(url,player,body)=>appRequest(server,url,body,player?{authorization:'Bearer '+issueGameSession(player,botToken)}:{});
 const submit=(player,command)=>request('/api/game',player,{location:'room',command:{kind:'submitSuggestion',...command}});
 const inbox='/api/admin/suggestions';
 const first={id:randomUUID(),text:'  Добавьте игры с собакой.\nИ игрушки для неё!  ',playerName:'Чужое имя'};
 assert.equal((await submit(undefined,first)).status,401);
 assert.equal((await submit('444',first)).status,409);
 assert.equal((await submit('222',{...first,text:'\n '})).status,400);
 assert.equal((await submit('222',{...first,text:'а'.repeat(maxSuggestionLength+1)})).status,400);
 assert.equal((await request(inbox,'222')).status,403);
 assert.equal((await request(inbox,'222',{kind:'delete',id:first.id})).status,403);
 const createdAt=now;
 const retries=await Promise.all([submit('222',first),submit('222',first)]);
 assert.deepEqual(retries.map(reply=>reply.status),[200,200]);
 assert.equal((await submit('222',{...first,text:'Другой текст'})).status,409);
 assert.equal((await submit('333',first)).status,409);
 now+=1000;
 const second={id:randomUUID(),text:'Добавьте зимние украшения'};
 assert.equal((await submit('333',second)).status,200);
 const listed=(await request(inbox,'111')).data;
 assert.deepEqual(listed.entries,[
  {id:second.id,playerName:'Полосатик',text:second.text,createdAt:now,status:'new'},
  {id:first.id,playerName:'Рыжик',text:first.text.trim(),createdAt,status:'new'},
 ]);
 assert.equal((await request(inbox,'111',{id:first.id,status:'reviewing'})).status,400);
 assert.equal((await request(inbox,'111',{kind:'delete',id:'invalid'})).status,400);
 assert.equal((await request(inbox,'111',{kind:'delete',id:randomUUID()})).status,404);
 assert.equal((await request(inbox,'111',{kind:'delete',id:first.id})).status,200);
 assert.equal((await request(inbox,'111',{kind:'delete',id:first.id})).status,404);
 server.emit('close');
 server=createAppServer(options);
 assert.equal((await request(inbox+'?status=new','111')).data.entries[0].id,second.id);
 assert.deepEqual((await request(inbox,'111')).data.entries.map(entry=>entry.id),[second.id]);
 assert.equal((await request(inbox+'?status=invalid','111')).status,400);
});

test('poll gifts credit only real matching voters once and send only them a private in-game notice',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-poll-gift-'));
 const databasePath=join(directory,'game.sqlite');
 let now=Date.now();
 const botToken='temporary-poll-gift-token';
 const store=await openGameStore(databasePath);
 for(const id of ['111','222','333','444','555','666','777']){
  const state={...fresh(now),...(id==='555'?{tutorial:TUTORIAL.sleep}:{})};
  await store.change(id,()=>({state,events:[]}));
 }
 await store.close();
 const options={botToken,adminIds:'111,777',game:{databasePath,databaseUrl:'',clock:()=>now},gifts:{databasePath:':memory:'}};
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const request=(url,id,body)=>appRequest(server,url,body,{authorization:'Bearer '+issueGameSession(id,botToken)});
 const world=(body,id='111')=>request('/api/admin/world',id,body);
 const game=(id,command={kind:'sync'})=>request('/api/game',id,{location:'room',command});
 const id=randomUUID();
 const gift={kind:'rewardPollVoters',id};
 assert.equal((await world({kind:'poll',id,question:'Куда идём?',options:['Домой','В парк'],minutes:1})).status,200);
 assert.equal((await world(gift,'222')).status,403);
 assert.equal((await world(gift,'777')).data.error,'poll_gift_vote_required');
 const vote=(player,choice)=>game(player,{kind:'vote',pollId:id,choice});
 for(const [player,choice] of [['111',1],['222',1],['333',0],['555',1],['666',1]])assert.equal((await vote(player,choice)).status,200);
 assert.equal((await world({kind:'manualVotes',id,counts:[0,50]})).status,200);
 now+=60_000;
 const before=(await world()).data.poll;
 assert.equal(before.choice,1);
 assert.deepEqual(before.counts,[1,54]);
 assert.deepEqual(before.gift,{recipients:3,sent:false});
 const sent=await Promise.all([world(gift),world(gift)]);
 for(const response of sent){
  assert.equal(response.status,200);
  assert.deepEqual(response.data.poll.gift,{recipients:3,sent:true});
 }
 server.emit('close');server=createAppServer(options);
 const messageId='poll-gift:'+id;
 for(const player of ['222','666']){
  const {data}=await game(player);
  assert.equal(displayMoney(data.state.economy.balance),1000);
  assert.equal(data.world.poll.gift,undefined);
  assert.equal(data.world.message.id,messageId);
  assert.equal(data.world.message.text,'Тссс... Я проголосовал также, тебе подарок 1 000 рублей');
 }
 for(const player of ['111','333','444','777']){
  const {data}=await game(player,{kind:'readMessage',id:messageId});
  assert.equal(data.state.economy.balance,0);
  assert.equal(data.world.message,undefined);
 }
 assert.equal((await game('222',{kind:'readMessage',id:messageId})).data.world.message,undefined);
 assert.equal((await game('666')).data.world.message.id,messageId);
 const tutorial=(await game('555')).data.state;
 assert.equal(tutorial.economy.balance,0);
 assert.equal(displayMoney(tutorial.pendingPollGift),1000);
 const finished=(await game('555',{kind:'care',action:'sleep'})).data.state;
 assert.equal(finished.tutorial,TUTORIAL.done);
 assert.equal(displayMoney(finished.economy.balance),1000);
 assert.equal(finished.pendingPollGift,undefined);
 assert.equal((await world(gift)).status,200);
 assert.equal(displayMoney((await game('222')).data.state.economy.balance),1000);
});

test('renaming requires three verified ads, keeps credits on name conflict and persists across restart',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'petrashka-rename-'));
 const databasePath=join(directory,'game.sqlite');
 let now=Date.now();
 const botToken='rename-test-token',blockId='50001',secret='rename_ads_test_secret_12345678901';
 const options={botToken,game:{databasePath,databaseUrl:'',clock:()=>now,hospitalAdBlockId:blockId,hospitalAdRewardSecret:secret}};
 const store=await openGameStore(databasePath);
 await store.change('123',()=>({state:{...fresh(now),characterName:'Первый'},events:[],nameKey:'первый'}));
 await store.change('456',()=>({state:{...fresh(now),characterName:'Занято'},events:[],nameKey:'занято'}));
 await store.close();
 let server=createAppServer(options);
 t.after(async()=>{server.emit('close');await rm(directory,{recursive:true,force:true});});
 const game=(command={kind:'sync'})=>appRequest(server,'/api/game',{location:'room',command},{authorization:'Bearer '+issueGameSession('123',botToken)});
 const reward=(timestamp,key=secret)=>appRequest(server,`/api/hospital/ad-reward?key=${key}&userid=123&block=${blockId}&timestamp=${timestamp}`);
 assert.equal((await game({kind:'rename',name:'Новое'})).data.state.characterName,'Первый');
 const before=(await game()).data.state;
 for(let i=0;i<3;i++){
  now+=10_000;
  const start=await game({kind:'renameAdStart'});
  assert.ok(start.data.renameAdAttempt);
  assert.equal(start.data.state.renameAdProgress,undefined);
  const stamp=Math.floor(now/1000);
  assert.equal((await reward(stamp,'wrong')).status,403);
  await reward(stamp);
  await reward(stamp);
  assert.equal((await game()).data.renameAds.watched,i+1);
 }
 server.emit('close');server=createAppServer(options);
 assert.equal((await game()).data.renameAds.watched,3);
 assert.equal((await game({kind:'rename',name:'Занято'})).status,409);
 assert.equal((await game()).data.renameAds.watched,3);
 const renamed=await game({kind:'rename',name:'Новое'});
 assert.equal(renamed.data.state.characterName,'Новое');
 assert.equal(renamed.data.renameAds.watched,0);
 assert.deepEqual(renamed.data.state.economy,before.economy);
 assert.equal((await game({kind:'rename',name:'Бесплатно'})).data.state.characterName,'Новое');
 server.emit('close');server=createAppServer(options);
 assert.equal((await game()).data.state.characterName,'Новое');
});
