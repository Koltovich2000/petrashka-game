import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,advance,act,adoptDog,parseSave,feeling,beginTutorial,feed,wake,rest,foodReason,hygieneStage,blocked,cancelActivity,recordFloorMess,KEY,setAdminStat,applyStatLimits,statLimit,type Game} from './game';
import {defaultStatLimits} from './adminTypes';
import {applyClothing} from './economy';
import {TUTORIAL,xpProgress,levelRequirement} from './balance';
test('пять нужд: точный десятиминутный тик и дробные остатки',()=>{
 const g=fresh(0);assert.equal(advance(g,599999).food,100);
 const s=advance(g,600000);assert.deepEqual([s.food,s.energy,s.mood,s.hygiene,s.health],[99.25,99.25,99.5,99.5,100]);
 assert.deepEqual(advance(advance(g,123456),600123),advance(g,600123));
});
test('8 часов офлайн: снижение сытости и энергии на 36 пунктов',()=>{
 const s=advance({...fresh(0),food:80,energy:90,mood:80,hygiene:80},8*3600000,true);
 assert.deepEqual([s.food,s.energy,s.mood,s.hygiene],[44,54,56,56]);
});
test('сниженные лимиты сохраняются и ограничивают восстановление во сне и поглаживание',()=>{
 const g=applyStatLimits({...fresh(0),energy:40},{...defaultStatLimits,energy:60,mood:45});
 const loaded=parseSave(JSON.stringify(g),0);
 assert.equal(statLimit(loaded,'energy'),60);
 assert.equal(loaded.energy,40);
 assert.equal(advance(act(loaded,'sleep',0),2*3_600_000).energy,60);
 assert.equal(act(loaded,'pet',0).mood,45);
 setAdminStat(loaded,'energy',999);
 assert.equal(loaded.energy,60);
 assert.equal(statLimit(loaded,'energy'),60);
});
test('офлайн ограничен 12 часами, повторный вход не повторяет расход',()=>{
 const s=advance(fresh(0),24*3600000,true);assert.equal(s.food,46);
 const loaded=parseSave(JSON.stringify(s),24*3600000);assert.equal(loaded.food,46);
 assert.equal(loaded.updated,24*3600000);
});
test('истощение: два часа отсрочки, общий штраф и экстренная госпитализация',()=>{
 const g={...fresh(0),food:0,energy:0};
 assert.equal(advance(g,7200000).health,100);assert.equal(advance(g,10800000).health,97);
 assert.equal(advance({...g,health:41},12*3600000,true).health,11);
 assert.equal(advance({...g,health:35},12*3600000,true).health,5);
 assert.equal(advance({...g,health:2},10800000).health,0);
});
test('сон без таймера: заморозка, энергия, явное пробуждение',()=>{
 const g=act({...fresh(0),energy:20,food:55,hygiene:40},'sleep',0);
 assert.equal(advance(g,3_600_000,true).energy,44);
 const exhausted=act({...fresh(0),energy:0},'sleep',0);
 const fullSleep=(4*60+10)*60_000;
 assert.ok(advance(exhausted,fullSleep-1).energy<100);
 assert.equal(parseSave(JSON.stringify(exhausted),fullSleep).energy,100);
 const s=advance(g,8*3600000,true);assert.deepEqual([s.energy,s.food,s.hygiene,s.health],[100,55,40,100]);assert.equal(s.sleepUntil,-1);
 const awake=wake(s,s.updated);assert.equal(awake.sleepUntil,null);assert.equal(advance(awake,s.updated+600000).food,54.25);
 assert.equal(parseSave(JSON.stringify(g),8*3600000).sleepUntil,-1);
});
test('сон запускается вручную из любой комнаты и прерывает незавершённое занятие',()=>{
 assert.equal(parseSave(JSON.stringify(fresh(0)),600000).sleepUntil,null);
 const seated=startActivity(fresh(0),'computer',0);
 const playing=runGameCommand(seated,{kind:'computerStart',id:seated.roomAction!.id,attempt:1},1000,'room');
 const sleeping=runGameCommand(playing,{kind:'care',action:'sleep'},60_000,'bathroom');
 assert.deepEqual([sleeping.sleepUntil,sleeping.roomAction,sleeping.energy,sleeping.food],[-1,null,95,100]);
 const reloaded=parseSave(JSON.stringify(sleeping),600_000);
 assert.deepEqual([reloaded.sleepUntil,reloaded.roomAction,reloaded.economy.xp],[-1,null,0]);
 assert.equal(wake(reloaded,reloaded.updated).sleepUntil,null);
 assert.equal(startActivity(act(fresh(0),'sleep',0),'computer',0).roomAction,null);
 assert.equal(act(fresh(0),'sleep',0).sleepUntil,-1);
 assert.equal(act(beginTutorial(0),'sleep',0).sleepUntil,null);
 assert.equal(act(rest(fresh(0),0),'sleep',0).restUntil,null);
 const bathing=startActivity(fresh(0),'bath',0);
 const afterBath=act(bathing,'sleep',BATH_READY_AT);
 assert.deepEqual([afterBath.roomAction,afterBath.sleepUntil,afterBath.hairWashedAt],[null,-1,BATH_READY_AT]);
 const completed=advance(playing,600_000,true);
 assert.deepEqual([completed.energy,completed.food,completed.economy.xp],[94.25,99.25,0]);
 assert.equal(completed.roomAction?.ends,null);
 const later=advance(completed,1_200_000,true);
 assert.deepEqual([later.energy,later.food],[93.5,98.5]);
});
test('ограничения гигиены включают границы 50, 20 и 10',()=>{
 for(const [value,stage] of [[51,'clean'],[50,'wet'],[21,'wet'],[20,'smelly'],[11,'smelly'],[10,'accident'],[0,'accident']] as const)assert.equal(hygieneStage(value),stage);
});
test('мытьё снимает стадии постепенно, сохранение их восстанавливает',()=>{
 const g={...fresh(0),hygiene:10},bath=act(g,'wash',0);
 const washed=scrubTimes(bath,40,120_000);assert.equal(hygieneStage(washed.hygiene),'wet');
 const clean=scrubTimes(washed,1,240_000);assert.equal(hygieneStage(clean.hygiene),'clean');
 assert.equal(parseSave(JSON.stringify(g),0).hygiene,10);
});
test('цены и эффекты еды, нет отрицательного баланса',()=>{
 const g={...fresh(0),food:25,mood:50,economy:{...fresh(0).economy,balance:150}};
 const s=feed(g,'burger',0);assert.deepEqual([s.food,s.mood,s.economy.balance],[65,53,35]);
 assert.match(foodReason({...g,economy:{...g.economy,balance:0}},'burger'),/Не хватает/);
 assert.equal(feed({...g,economy:{...g.economy,balance:0}},'burger',0).food,25);
});
test('защита от тупика: бесплатная еда, душ и отдых с нулевыми ресурсами',()=>{
 let g={...fresh(0),food:0,energy:0,hygiene:0};g=feed(g,'free',0);assert.equal(g.food,25);
 assert.equal(feed(g,'free',60000).cares,1);assert.match(foodReason(advance(g,60000),'free'),/Помощь/);
 const resting=rest(g,0),done=advance(resting,600000);assert.equal(done.energy,10);assert.equal(done.food,23);
 assert.equal(advance(done,600001).energy,10);assert.equal(scrubTimes(act(done,'wash',600_000),40,720_000).hygiene,40);
});
test('обучение из четырёх шагов даёт 2 уровень и завершает обучение с 0 ₽',()=>{
 let g=beginTutorial(0);
 assert.ok(blocked(g,'wash'));
 g=feed(g,'free',0);
 assert.deepEqual([g.food,g.tutorial,g.economy.xp,g.economy.balance],[80,TUTORIAL.noodles,45,100]);
 g=parseSave(JSON.stringify(g),15000);
 g=feed(g,'noodles',15000);
 assert.deepEqual([g.economy.balance,g.food,g.economy.xp],[0,100,60]);
 g=scrubTimes(act(g,'wash',15_000),100,135_000);
 assert.equal(g.economy.xp,75);
 g=act(cancelActivity(g,135_000),'sleep',135000);
 assert.deepEqual([g.tutorial,g.economy.balance,g.economy.xp,g.sleepUntil],[TUTORIAL.done,0,100,-1]);
 assert.equal(g.tourSection,'room');
 assert.equal(xpProgress(g.economy.xp).level,2);
 assert.equal(parseSave(JSON.stringify(g),86400000).economy.xp,100);
});
test('знакомство с разделами идёт по порядку, сохраняется между входами и завершено один раз',()=>{
 const ts=135_000;
 let game=act({...beginTutorial(ts),tutorial:TUTORIAL.sleep},'sleep',ts);
 const startingEnergy=game.energy;
 const ack=(section:TourSection)=>{game=runGameCommand(game,{kind:'tourNext',section},ts,'room');};
 ack('shop');
 assert.equal(game.tourSection,'room');
 for(const section of tourSections){
  game=parseSave(JSON.stringify(game),ts);
  assert.equal(game.tourSection,section);
  ack(section);
  const advanced=game.tourSection;
  ack(section);
  assert.equal(game.tourSection,advanced);
 }
 assert.equal(game.tourSection,undefined);
 assert.equal(parseSave(JSON.stringify(game),ts).tourSection,undefined);
 const returning=runGameCommand(fresh(ts),{kind:'tourNext',section:'room'},ts,'room');
 assert.equal(returning.tourSection,undefined);
 assert.equal(game.economy.balance,0);
 assert.equal(game.energy,startingEnergy);
 assert.equal(game.sleepUntil,-1);
 assert.equal(game.roomAction,null);
});
test('после главной обучение показывает уборку и компьютер, а начатый старый маршрут продолжается',()=>{
 const ts=135_000;
 let game={...fresh(ts),tourSection:'room' as TourSection};
 for(const [section,next] of [['room','clean'],['clean','computer'],['computer','wardrobe']] as const){
  game=runGameCommand(game,{kind:'tourNext',section},ts,'room');
  assert.equal(parseSave(JSON.stringify(game),ts).tourSection,next);
 }
 const previouslySaved=parseSave(JSON.stringify({...fresh(ts),tourSection:'gifts'}),ts);
 assert.equal(runGameCommand(previouslySaved,{kind:'tourNext',section:'gifts'},ts,'room').tourSection,'tasks');
});
test('кривая опыта и лимит 20 уровней',()=>{
 assert.equal(levelRequirement(2),128);assert.equal(levelRequirement(5),248);
 assert.deepEqual(xpProgress(100),{level:2,progress:0,required:128,max:false});assert.equal(xpProgress(228).level,3);assert.equal(xpProgress(1e12).level,20);
});
test('при удалении карьеры расчёт прошлого занятия выполняется один раз',()=>{
 const old={...fresh(0),version:2,tutorial:undefined,food:55,economy:{balance:777,xp:250,shift:{id:'old',minutes:15,started:0,ends:900000,pay:125}}};
 const g=parseSave(JSON.stringify(old),0);
 assert.deepEqual([g.version,g.tutorial,g.food,g.economy.balance],[4,TUTORIAL.done,55,902]);
 assert.equal(xpProgress(g.economy.xp).level,3);
 assert.deepEqual(parseSave(JSON.stringify(g),900000).economy,g.economy);
 assert.equal(KEY,'petrashka:v1');

 const stopped={...beginTutorial(0),version:3,tutorial:1,economy:{balance:0,xp:15}};
 const migrated=parseSave(JSON.stringify(stopped),0);
 assert.deepEqual([migrated.tutorial,migrated.economy.balance,migrated.economy.xp],[TUTORIAL.noodles,100,45]);
 assert.deepEqual(parseSave(JSON.stringify(migrated),10).economy,migrated.economy);

 const study={...fresh(0),version:3,tutorial:5,study:{course:'book',skill:'fitness',started:0,ends:600_000}};
 const earned=parseSave(JSON.stringify(study),0);
 assert.equal(earned.fitnessXP,2);assert.equal(earned.economy.xp,12);assert.ok(!('study' in earned));
});
test('сон и бесплатная помощь недоступны в больнице',()=>{
 const g=advance({...fresh(0),health:0},0);
 assert.equal(g.hospital?.status,'hospitalized');
 assert.equal(act(g,'heal',0).health,0);assert.equal(feed(g,'free',0).cares,0);
 assert.equal(advance(g,86400000,true).hospital?.cost,2500);
});
test('покупки не позволяют потратить деньги учебной лапши',()=>{
 const g={...beginTutorial(0),economy:{...fresh(0).economy,balance:500}};assert.equal(applyClothing(g,'hat',1),g);
});
test('онлайн расчёт одинаков при разной частоте тиков',()=>{
 const g={...fresh(0),food:3,energy:2};let live=g;
 for(let t=1000;t<=14400000;t+=1000)live=advance(live,t);
 assert.deepEqual(live,advance(g,14400000));
});

import {buyFurniture,startActivity,activityReason,activityLocation,gameDate,furnitureCatalog,scrubBath,returnBall,BATH_READY_AT,apartmentCleanMs} from './activities';
import {advanceBathStroke,advanceBathSwipe,type BathStroke,type BathSwipe} from './bathScrub';
import {yogaFrame,yogaPoseAt,yogaPoseDuration,yogaPoses,yogaSetupDuration} from './yoga';
import {roomLighting} from './roomLighting';
function scrubTimes(g:ReturnType<typeof fresh>,count:number,now:number){
 for(let stroke=0;stroke<count&&g.roomAction?.kind==='bath';stroke++)g=scrubBath(g,g.roomAction.id,now);
 return g;
}
import {starterCloset,savePreset,wearPreset,renamePreset,deletePreset,defaultOutfit,wardrobeItems,categoryKeys,parseOutfit} from './wardrobe';
import {hairWetness} from './hair';
const rich=()=>({...fresh(0),economy:{...fresh(0).economy,balance:100000,xp:5000}});
test('освещение меняется по московскому времени на границах расписания',()=>{
 const expected=[
  ['05:29','night'],['05:30','morning'],['06:59','morning'],['07:00','day'],
  ['11:59','day'],['12:00','golden'],['13:59','golden'],['14:00','sunset'],
  ['14:59','sunset'],['15:00','night'],['21:00','night'],
 ];
 for(const [clock,lighting] of expected){
  assert.equal(roomLighting(Date.parse(`2026-11-20T${clock}:00Z`)),lighting);
 }
 assert.equal(roomLighting(Date.parse('2026-11-20T17:00:00+03:00')),roomLighting(Date.parse('2026-11-20T09:00:00-05:00')));
});
test('йога использует купленный коврик в зале и сохраняет случайную последовательность',()=>{
 const game=buyFurniture(rich(),'yoga');
 assert.equal(furnitureCatalog.find(item=>item.id==='yoga')?.location,'hall');
 const started=startActivity(game,'yoga',0);
 assert.equal(started.roomAction?.kind,'yoga');
 if(started.roomAction?.kind!=='yoga')return;
 const action=started.roomAction;
 const resumed=parseSave(JSON.stringify(started),45_000);
 assert.equal(activityLocation(action),'hall');
 assert.deepEqual(resumed.furniture.yoga,{x:.218,y:.812});
 assert.deepEqual(resumed.roomAction,action);
 assert.equal(yogaFrame(0,action.yogaSeed).phase,'walk-to-mat');
 assert.equal(yogaFrame(yogaSetupDuration-1,action.yogaSeed).phase,'unroll');
 for(let block=0;block<3;block++){
  const poses=Array.from({length:3},(_,i)=>yogaPoseAt(action.yogaSeed,block*3+i));
  assert.deepEqual(new Set(poses),new Set(yogaPoses));
  if(block)assert.notEqual(poses[0],yogaPoseAt(action.yogaSeed,block*3-1));
 }
 const first=yogaFrame(yogaSetupDuration,action.yogaSeed);
 assert.equal(yogaFrame(yogaSetupDuration+yogaPoseDuration-1,action.yogaSeed).pose,first.pose);
 assert.notEqual(yogaFrame(yogaSetupDuration+yogaPoseDuration,action.yogaSeed).pose,first.pose);
 const legacy={...started,roomAction:{id:action.id,kind:action.kind,started:action.started,ends:action.ends,bonus:action.bonus}};
 assert.equal(parseSave(JSON.stringify(legacy),1000).roomAction?.kind,'yoga');
});
test('мебель: покупка каждого предмета ровно один раз и сохранение',()=>{
 let g=adoptDog(rich(),'Шарик');for(const i of furnitureCatalog){const before=g.economy.balance;g=buyFurniture(g,i.id);assert.equal(g.economy.balance,before-i.price);assert.equal(buyFurniture(g,i.id),g);assert.ok(parseSave(JSON.stringify(g),0).furniture[i.id]);}
 assert.equal(buyFurniture(fresh(0),'yoga').furniture.yoga,undefined);
 assert.equal(buyFurniture({...rich(),economy:{...rich().economy,balance:0}},'yoga').furniture.yoga,undefined);
});
test('мебель: старые расстановки возвращаются на места из каталога',()=>{
 const game=buyFurniture(buyFurniture(rich(),'yoga'),'roomPlant');
 const legacy={...game,furniture:{yoga:{x:.29,y:.89},roomPlant:{x:.44,y:.78}}};
 const loaded=parseSave(JSON.stringify(legacy),0);
 assert.deepEqual(loaded.furniture,game.furniture);
 assert.deepEqual(loaded.furnitureCosts,game.furnitureCosts);
 assert.deepEqual(runGameCommand(legacy,{kind:'move',id:'yoga',x:.2,y:.9},0,'hall').furniture,game.furniture);
 assert.deepEqual(fresh(0).furniture,{});
});
test('собака сохраняется, а покупка лотка доступна только после её появления',()=>{
 const initial=rich();
 assert.equal(buyFurniture(initial,'tray'),initial);
 assert.equal(adoptDog(initial,'  '),initial);
 assert.equal(adoptDog(initial,undefined),initial);
 const adopted=adoptDog(initial,'  Шарик  ');
 assert.equal(adopted.economy.balance,initial.economy.balance);
 assert.equal(adoptDog(adopted,'Пушок'),adopted);
 const restored=parseSave(JSON.stringify(adopted),0);
 assert.equal(restored.dog,true);
 assert.equal(restored.dogCare?.name,'Шарик');
 assert.equal(adoptDog(fresh(0),'Шарик').dogCare?.name,'Шарик');
 assert.deepEqual(buyFurniture(restored,'tray').furniture.tray,{x:.16,y:.725});
 const legacy=parseSave(JSON.stringify({...initial,dog:undefined,furniture:{tray:{x:.5,y:.88},dumbbells:{x:.68,y:.89}}}),0);
 assert.equal(legacy.dog,false);
 assert.deepEqual(legacy.furniture.tray,{x:.16,y:.725});
 assert.deepEqual(legacy.furniture.dumbbells,{x:.78,y:.814});
 const workout=startActivity(legacy,'dumbbells',0);
 assert.equal(activityLocation(workout.roomAction!),'hall');
});
test('мочалка засчитывает только завершённое движение туда и обратно',()=>{
 const stroke:BathStroke={start:{x:0,y:0},direction:null,peak:0};
 const move=(x:number,y=0)=>advanceBathStroke(stroke,{x,y},20);
 assert.equal(move(12),false);
 assert.equal(move(24),false);
 assert.equal(move(60),false);
 assert.equal(move(53),false);
 assert.equal(move(54,24),false);
 assert.equal(move(30,24),true);
 assert.equal(move(28,24),false);
 assert.equal(move(30,80),false);
 assert.equal(move(30,42),true);
});
test('ванна: +1 гигиены за движение, можно начать и продолжать при 100%',()=>{
 const g={...fresh(0),hygiene:30,mood:50,energy:1},start=startActivity(g,'bath',0);
 const id=start.roomAction!.id;
 assert.equal(start.energy,0);assert.equal(start.hygiene,30);assert.equal(start.roomAction?.ends,null);
 assert.equal(startActivity(start,'toilet',0).roomAction?.kind,'bath');
 assert.equal(scrubBath(start,id,BATH_READY_AT-1).hygiene,30);
 assert.equal(scrubBath(start,'another-bath',BATH_READY_AT).hygiene,30);
 assert.equal(advance(start,600_000).hygiene,29.5);
 assert.equal(advance(start,600_000).roomAction?.kind,'bath');
 const first=scrubBath(start,id,BATH_READY_AT);
 assert.deepEqual([first.hygiene,first.mood],[31,50]);
 const resumed=parseSave(JSON.stringify(first),120_000);
 assert.equal(resumed.hygiene,31);assert.equal(resumed.roomAction?.kind,'bath');
 const full=scrubTimes(resumed,75,120_000);
 assert.deepEqual([full.hygiene,full.mood,full.roomAction?.id],[100,50,id]);
 assert.equal(scrubBath(full,id,120_100).roomAction?.kind,'bath');
 assert.equal(cancelActivity(full,120_100).hygiene,100);
 assert.equal(startActivity(fresh(0),'bath',0).roomAction?.kind,'bath');
 assert.equal(act(start,'pet',0).mood,50);
});
test('мочалка звучит один раз за взмах и снова при заметной смене направления',()=>{
 const swipe:BathSwipe={edge:{x:0,y:0},direction:null};
 const move=(x:number,y=0)=>advanceBathSwipe(swipe,{x,y},14);
 assert.equal(move(4),false);
 assert.equal(move(16),true);
 assert.equal(move(32),false);
 assert.equal(move(53),false);
 assert.equal(move(48),false);
 assert.equal(move(37),true);
 assert.equal(move(18),false);
 assert.equal(move(18,18),true);
});
test('отмена ванны сохраняет полученную гигиену, отмена компьютера не даёт опыта',()=>{
 const initial={...fresh(0),hygiene:40,mood:50,tutorial:TUTORIAL.bath};
 const bath=startActivity(initial,'bath',0);
 const id=bath.roomAction!.id;
 const cancelled=cancelActivity(scrubBath(bath,id,BATH_READY_AT),119999);
 assert.equal(cancelled.roomAction,null);
 assert.deepEqual([cancelled.energy,cancelled.hygiene,cancelled.mood,cancelled.tutorial],[98,41,50,TUTORIAL.bath]);
 assert.equal(parseSave(JSON.stringify(cancelled),120000).tutorial,TUTORIAL.bath);
 const done=scrubTimes(bath,70,120_000);
 assert.equal(done.hygiene,100);
 assert.equal(done.tutorial,TUTORIAL.sleep);
 assert.equal(done.economy.xp,15);
 assert.equal(done.roomAction?.kind,'bath');
 assert.equal(cancelActivity(done,120_000).roomAction,null);

 const computer=startActivity({...initial,tutorial:TUTORIAL.done},'computer',0);
 const afterReload=parseSave(JSON.stringify(cancelActivity(computer,1000)),600000);
 assert.equal(afterReload.roomAction,null);
 assert.deepEqual(afterReload.economy,{balance:0,xp:0});
 assert.deepEqual([afterReload.energy,afterReload.food,afterReload.hygiene,afterReload.mood],[99.25,99.25,39.5,49.5]);
});
test('какашки сохраняются в своей комнате после мытья и перезагрузки',()=>{
 const dirty=recordFloorMess({...fresh(0),hygiene:10},'hallway');
 assert.deepEqual(recordFloorMess(dirty,'bathroom').floorMess,{hallway:true});
 const bathing=scrubTimes(startActivity(dirty,'bath',0),40,BATH_READY_AT);
 const washed=recordFloorMess(cancelActivity(bathing,BATH_READY_AT),'bathroom');
 assert.equal(washed.hygiene,50);
 assert.deepEqual(parseSave(JSON.stringify(washed),120_000).floorMess,{hallway:true});
 assert.deepEqual(recordFloorMess({...washed,hygiene:10},'room').floorMess,{hallway:true,room:true});
});

test('уборка убирает только выбранную кучку и не повторяет происшествие при низкой гигиене',()=>{
 const dirty={...recordFloorMess({...fresh(0),hygiene:10},'bathroom'),floorMess:{bathroom:true,room:true} as const};
 assert.equal(startActivity(dirty,'clean',0,'hallway').roomAction,null);
 const started=startActivity(dirty,'clean',0,'bathroom');
 assert.equal(parseSave(JSON.stringify(started),1000).roomAction?.cleanupLocation,'bathroom');
 assert.deepEqual(cancelActivity(started,1000).floorMess,dirty.floorMess);
 const cleaned=parseSave(JSON.stringify(started),3000);
 assert.deepEqual(cleaned.floorMess,{room:true});
 assert.deepEqual(recordFloorMess(cleaned,'bathroom').floorMess,{room:true});
 assert.deepEqual([cleaned.hygiene,cleaned.mood,cleaned.energy,cleaned.cares],[10,100,100,0]);
});
test('компьютер: меню бесплатное, повтор команды не списывает энергию и не выдаёт опыт дважды',()=>{
 const g={...fresh(0),mood:30,economy:{balance:245,xp:100}};
 const seated=runGameCommand(g,{kind:'activity',activity:'computer'},0,'room');
 const id=seated.roomAction!.id;
 const loaded=parseSave(JSON.stringify(seated),600_000);
 assert.equal(loaded.roomAction?.ends,null);
 assert.deepEqual([seated.energy,seated.food,seated.hygiene],[100,100,100]);
 const start={kind:'computerStart',id,attempt:1} as const;
 const finish={kind:'computerFinish',id,attempt:1} as const;
 assert.equal(runGameCommand({...seated,energy:4.9},start,0,'room').energy,4.9);
 assert.equal(runGameCommand(seated,finish,0,'room').economy.xp,100);
 const playing=runGameCommand(seated,start,1000,'room');
 assert.equal(playing.energy,95);
 assert.equal(runGameCommand(playing,start,1000,'room').energy,95);
 const restored=parseSave(JSON.stringify(playing),1500);
 assert.equal(restored.roomAction?.kind==='computer'&&restored.roomAction.ends===null&&restored.roomAction.running,true);
 const done=runGameCommand(restored,finish,2000,'room');
 assert.equal(done.mood,42);
 assert.deepEqual(done.economy,{balance:245,xp:116});
 assert.equal(runGameCommand(done,finish,2000,'room').economy.xp,116);
 const second=runGameCommand(done,{...start,attempt:2},2500,'room');
 const abandoned=runGameCommand(second,{kind:'computerAbort',id,attempt:2},3000,'room');
 assert.equal(abandoned.energy,90);
 assert.equal(runGameCommand(abandoned,{...finish,attempt:2},3500,'room').economy.xp,116);
});
test('старое сохранение с оплаченным сеансом компьютера завершается без повторного списания',()=>{
 const g={...fresh(0),mood:30,energy:90,food:96,roomAction:{kind:'computer',started:0,ends:600_000,id:'legacy',bonus:true}};
 const done=parseSave(JSON.stringify(g),600_000);
 assert.equal(done.roomAction,null);
 assert.equal(done.energy,90);
 assert.equal(done.food,96);
 assert.equal(done.mood,42);
 assert.equal(done.economy.xp,16);
});
test('мяч в прихожей: +1 за возврат без лимита, сохранение счёта и перезарядки',()=>{
 const initial={...fresh(0),mood:97};
 const started=startActivity(initial,'ball',0);
 assert.equal(started.energy,90);
 assert.equal(started.mood,97);
 assert.equal(started.roomAction?.ends,null);
 const id=started.roomAction!.id;
 const once=returnBall(started,id,10_000);
 const resumed=parseSave(JSON.stringify(once),18_000);
 assert.equal(resumed.roomAction?.kind==='ball'&&resumed.roomAction.returns,1);
 assert.equal(resumed.mood,98);
 const twice=returnBall(resumed,id,19_000);
 assert.equal(returnBall(twice,'old-ball',19_500).mood,99);
 const third=returnBall(twice,id,20_000);
 assert.equal(third.mood,100);
 const fourth=returnBall(third,id,21_000);
 assert.equal(fourth.mood,100);
 const continued=parseSave(JSON.stringify(fourth),22_000);
 assert.equal(continued.roomAction?.kind==='ball'&&continued.roomAction.returns,4);
 const done=cancelActivity(continued,22_000);
 assert.equal(done.roomAction,null);
 assert.equal(done.mood,100);
 assert.equal(done.energy,90);
 assert.equal(startActivity(done,'ball',29999).roomAction,null);
 assert.equal(startActivity(done,'ball',30000).roomAction?.kind,'ball');
 assert.equal(startActivity({...initial,energy:9},'ball',0).roomAction,null);
 assert.equal(startActivity({...initial,tutorial:3},'ball',0).roomAction,null);
});
test('сохранения с прежним таймером ванны и мяча продолжаются вручную',()=>{
 const initial={...fresh(0),hygiene:20,mood:40};
 for(const [kind,ends] of [['bath',120_000],['ball',15_000]] as const){
  const legacy={...initial,roomAction:{kind,started:0,ends,id:'existing',bonus:true}};
  const resumed=parseSave(JSON.stringify(legacy),180_000);
  assert.equal(resumed.roomAction?.kind,kind);
  assert.equal(resumed.roomAction?.ends,null);
  assert.equal(resumed.hygiene,20);
  assert.equal(resumed.mood,40);
 }
});
test('унитаз и лоток: общий 90-минутный кулдаун бонуса',()=>{
 let g={...buyFurniture(adoptDog(rich(),'Шарик'),'tray'),mood:10};g=advance(startActivity(g,'toilet',0),60000);assert.equal(g.mood,14);
 g=advance(startActivity(g,'tray',60000),120000);assert.equal(g.mood,14);assert.equal(g.hygiene,88);
 const ready={...g,updated:g.toiletBonusAt};const next=advance(startActivity(ready,'tray',ready.updated),ready.updated+60000);assert.equal(next.mood,24);assert.equal(next.hygiene,76);
});
test('лоток: 1,1 секунды на подбегание, затем пять секунд без возможности отмены',()=>{
 const game=buyFurniture(adoptDog(rich(),'Шарик'),'tray');
 const started=runGameCommand(game,{kind:'activity',activity:'tray'},0,'bathroom');
 const using=runGameCommand(started,{kind:'cancel'},1100,'bathroom');
 assert.equal(using.roomAction?.kind,'tray');
 const afterSleepAttempt=runGameCommand(using,{kind:'care',action:'sleep'},4000,'bathroom');
 assert.equal(afterSleepAttempt.roomAction?.id,started.roomAction?.id);
 assert.equal(afterSleepAttempt.sleepUntil,null);
 assert.equal(advance(afterSleepAttempt,6099).roomAction?.kind,'tray');
 assert.equal(advance(afterSleepAttempt,6100).roomAction,null);
});
test('тренировки: пороги, 3 полных награды в день, затем половина',()=>{
 let g=buyFurniture(buyFurniture(rich(),'yoga'),'dumbbells');
 assert.match(activityReason({...g,energy:12},'yoga'),/13 энергии/);assert.match(activityReason({...g,food:29},'dumbbells'),/30 сытости/);
 for(let i=0;i<4;i++){g={...g,energy:100,food:100};g=advance(startActivity(g,'yoga',i*600000),(i+1)*600000);}
 assert.equal(g.fitnessXP,21);assert.equal(g.training.count,4);
 const tomorrow={...g,updated:86400000,energy:100,food:100};const next=advance(startActivity(tomorrow,'dumbbells',86400000),87000000);assert.equal(next.fitnessXP,31);assert.equal(next.training.count,1);
 assert.notEqual(gameDate(Date.UTC(2026,10,14,20,59)),gameDate(Date.UTC(2026,10,14,21,0)));
});
test('3 бесплатных образа: сохранить, надеть, обновить, переименовать, удалить',()=>{
 let c=starterCloset();c=savePreset(c,'Первый');const first=c.presets[0].id;c=savePreset(c,'Второй');c=savePreset(c,'Третий');assert.equal(c.presets.length,3);assert.equal(savePreset(c,'Четвёртый'),c);
 c=wearPreset(c,first);c=savePreset(c,'Обновлён',first);assert.equal(c.presets.length,3);assert.equal(c.presets[0].name,'Обновлён');c=renamePreset(c,first,'На работу');assert.equal(c.presets[0].name,'На работу');
 const loaded=parseSave(JSON.stringify({...fresh(0),closet:c}),0).closet!;assert.deepEqual(loaded,c);assert.equal(loaded.activePreset,first);
 c=deletePreset(c,first);assert.equal(c.presets.length,2);assert.equal(c.activePreset,null);
});
test('существующие вещи, покупка и наряд не теряются после добавления пресетов',()=>{
 let g=applyClothing(rich(),'hat',6);g={...g,closet:savePreset(g.closet!,'Шлем')};const price=g.economy.balance;
 g=applyClothing(g,'hat',-1);g={...g,closet:wearPreset(g.closet!,g.closet!.presets[0].id)};
 assert.equal(g.closet!.outfit.hat,6);assert.equal(g.economy.balance,price);assert.equal(parseSave(JSON.stringify(g),0).closet!.presets.length,1);
 assert.deepEqual(parseOutfit('broken'),defaultOutfit);
});
test('убранные вещи нельзя примерить или купить, старые покупки и остальные слоты сохраняются',()=>{
 assert.deepEqual(categoryKeys.map(key=>wardrobeItems(key).map(item=>item.index)),[
  [0,1,2,5,6],[0,2,6,7,8],[0,1,2,3,9],[6,7],[1,3,5,6,8]
 ]);
 const base=applyClothing(rich(),'shoes',3);
 const outfit={...base.closet!.outfit,top:3,hat:1};
 const closet=savePreset({...base.closet!,outfit,owned:{...base.closet!.owned,top:[0,3],hat:[1]},
  paid:{...base.closet!.paid,top:{3:200},hat:{1:120}}},'Старый наряд');
 const old={...base,closet};
 assert.equal(applyClothing(base,'top',3),base);
 assert.equal(applyClothing(old,'hat',1),old);
 for(const saved of [parseSave(JSON.stringify(old),0),advance(old,0)]){
  const updated=saved.closet!;
  const replacement={...defaultOutfit,shoes:3};
  assert.deepEqual(updated.outfit,replacement);
  assert.deepEqual(updated.presets[0].outfit,replacement);
  assert.deepEqual(updated.paid,closet.paid);
  assert.deepEqual(updated.owned,closet.owned);
  assert.equal(saved.economy.balance,base.economy.balance);
 }
});
test('после ванны волосы сохнут четырьмя фазами по 15 минут, включая время вне игры',()=>{
 const bath=startActivity(rich(),'bath',0);
 assert.equal(hairWetness(cancelActivity(bath,100)),0);
 const finished=cancelActivity(bath,1000);
 assert.equal(finished.roomAction,null);
 assert.equal(finished.hairWashedAt,1000);
 for(const [minutes,phase] of [[0,4],[14,4],[15,3],[30,2],[45,1],[59,1],[60,0]]){
  const loaded=parseSave(JSON.stringify(finished),1000+minutes*60_000);
  assert.equal(hairWetness(loaded),phase);
 }
 const nextBath=startActivity(finished,'bath',3_601_000);
 assert.equal(hairWetness(cancelActivity(nextBath,3_602_000)),4);
});
import {advanceHeadStroke,bodyPart,type HeadStroke} from './body';
test('области тела продолжают различать голову, живот, ноги, руки и ступни',()=>{assert.equal(bodyPart(.5,.25),'head');assert.equal(bodyPart(.5,.6),'belly');assert.equal(bodyPart(.5,.8),'legs');assert.equal(bodyPart(.32,.6),'right-arm');assert.equal(bodyPart(.68,.6),'left-arm');assert.equal(bodyPart(.43,.95),'right-foot');assert.equal(bodyPart(.57,.95),'left-foot');});

import {buyBed, openBusiness, businessIncome, collectBusiness} from './property';
test('отмена отдыха пропускает награду',()=>{
 const ready={...fresh(0),energy:80};
 assert.equal(advance(cancelActivity(rest(ready,0),1000),600000).energy,80);
});

test('кровать списывает цену один раз и сохраняет скорость восстановления после загрузки', () => {
 const initial = {...rich(), energy: 10};
 const bought = buyBed(initial, 'comfort', 0);
 assert.equal(bought.economy.balance, initial.economy.balance - 4_500);
 assert.equal(buyBed(bought, 'comfort', 0).economy.balance, bought.economy.balance);
 const asleep = act(bought, 'sleep', 0);
 assert.equal(parseSave(JSON.stringify(asleep), 3_600_000).energy, 30);
});

test('бизнес требует уровень 15 и начисляет максимум 8 часов до сбора', () => {
 const initial = rich();
 assert.equal(openBusiness(initial, 'lemonade', 0).businesses.lemonade, undefined);
 const ready = {...initial, economy: {...initial.economy, xp: 50_000}};
 const opened = openBusiness(ready, 'lemonade', 0);
 assert.equal(opened.economy.balance, ready.economy.balance - 12_000);
 assert.equal(openBusiness(opened, 'lemonade', 0).economy.balance, opened.economy.balance);
 const loaded = parseSave(JSON.stringify(act(opened, 'sleep', 0)), 10 * 3_600_000);
 assert.equal(businessIncome(loaded, 'lemonade'), 1000);
 const collected = collectBusiness(loaded, 'lemonade', loaded.updated);
 assert.equal(collected.economy.balance, opened.economy.balance + 1000);
 assert.equal(collectBusiness(collected, 'lemonade', loaded.updated).economy.balance, collected.economy.balance);
});

test('поглаживание засчитывается только после полного движения туда и обратно',()=>{
 const stroke:HeadStroke={start:{x:0,y:0},direction:null};
 const move=(x:number,y=0)=>advanceHeadStroke(stroke,{x,y},20);
 for(const x of [3,-4,7,0,20,40,60,35,18,6])assert.equal(move(x),false);
 assert.equal(move(0),true);
 assert.equal(move(0),false);
 assert.equal(move(0,40),false);
 assert.equal(move(0,10),false);
 assert.equal(move(0,0),true);
 assert.equal(move(0,-35),false);
 assert.equal(move(0,35),false);
 assert.equal(move(0,0),false);
 assert.equal(move(0,-35),true);
});
test('каждое поглаживание даёт +1 до 70, в том числе в старом сохранении', () => {
 const start = {...fresh(0), mood:68.5, energy:25, food:31, health:42, cooldowns:{...fresh(0).cooldowns,pet:15_000}};
 const loaded=parseSave(JSON.stringify({...start,petStrokes:2}),0);
 const first=act(loaded,'pet',0);
 assert.equal(first.mood,69.5);
 let state=first;
 for(let i=0;i<2;i++)state=act(state,'pet',0);
 assert.deepEqual([state.mood,state.energy,state.food,state.health],[70,25,31,42]);
 assert.equal(state.cares,3);
 assert.equal(act({...state,mood:80},'pet',0).mood,80);
});

test('старое посещение туалета загружается без удалённого варианта сцены', () => {
 const started = startActivity(fresh(0),'toilet',0);
 const saved={...started,roomAction:{...started.roomAction,toiletVisit:'poop'}};
 const restored = parseSave(JSON.stringify(saved),30_000);
 assert.deepEqual(restored.roomAction,started.roomAction);
 assert.equal(advance(restored,60_000).roomAction,null);
});

import {advanceDogCare,dogFoodPrice,dogHungerLimit,dogIsSleepingAt,dogMessInterval,dogReclaimPrice,dogSatiety,dogShelterAfter,newDogCare} from './dogSchedule';
import {dogPointAt,dogRoute,measureDogRoute} from './dogNavigation';

test('собака спит с 22:00 до 08:00 по Москве, включая смену даты',()=>{
 for(const [stamp,asleep] of [
  ['2026-11-23T21:59:59+03:00',false],
  ['2026-11-23T19:00:00Z',true],
  ['2026-11-24T00:00:00+03:00',true],
  ['2026-11-24T07:59:59+03:00',true],
  ['2026-11-24T05:00:00Z',false],
 ] as const)assert.equal(dogIsSleepingAt(Date.parse(stamp)),asleep,stamp);
});
import {runGameCommand} from './gameCommands';

test('собака оставляет след раз в четыре часа с общим пределом в четыре следа',()=>{
 const initial={...newDogCare(0),seed:1234};
 assert.equal(advanceDogCare(initial,dogMessInterval-1),initial);
 const now=4*dogMessInterval;
 const after=advanceDogCare(initial,now);
 assert.equal(after.nextMessAt,5*dogMessInterval);
 assert.equal(after.messes.length,4);
 after.messes.forEach((mess,index)=>assert.equal(mess.at,(index+1)*dogMessInterval));
 assert.ok(after.messes.every(mess=>mess.kind==='pee'||mess.kind==='poop'));
 assert.equal(advanceDogCare(after,now),after);
 const capped=advanceDogCare(after,8*dogMessInterval);
 assert.deepEqual(capped.messes,after.messes);
 assert.equal(capped.nextMessAt,9*dogMessInterval);
 const slot={...capped,messes:capped.messes.slice(1)};
 assert.equal(advanceDogCare(slot,9*dogMessInterval-1),slot);
 assert.deepEqual(advanceDogCare(slot,9*dogMessInterval).messes.map(mess=>mess.at),
  [2,3,4,9].map(window=>window*dogMessInterval));
 const saved=parseSave(JSON.stringify({...fresh(0),dog:true,dogCare:after,updated:now}),now);
 assert.deepEqual(saved.dogCare,after);
 assert.ok(parseSave(JSON.stringify({...fresh(0),dog:true}),0).dogCare);
});

test('уборка собачьей кучки удаляет только выбранную, включая продолжение после загрузки',()=>{
 const state=advanceDogCare({...newDogCare(0),seed:1234},4*dogMessInterval);
 const item=state.messes[0],now=4*dogMessInterval;
 const game={...fresh(now),dog:true,dogCare:state,floorMess:{[item.location]:true}};
 assert.equal(startActivity(game,'clean',now,item.location,item.at+1).roomAction,null);
 const cleaning=startActivity(game,'clean',now,item.location,item.at);
 assert.equal(cleaning.roomAction?.cleanupDogMessAt,item.at);
 const after=parseSave(JSON.stringify(cleaning),now+3000);
 assert.equal(after.dogCare?.messes.some(mess=>mess.at===item.at),false);
 assert.equal(after.dogCare?.messes.length,3);
 assert.equal(after.floorMess[item.location],true);
 const nextWindow=5*dogMessInterval;
 const offline=parseSave(JSON.stringify(cleaning),nextWindow);
 assert.deepEqual(offline.dogCare,advance(after,nextWindow,true).dogCare);
 assert.ok(offline.dogCare?.messes.some(mess=>mess.at===nextWindow));
});

test('собака проходит по глубине и ширине свободного пола и обходит мебель',()=>{
 const furniture=[{left:.45,right:.53,top:.565,bottom:.83},{left:.68,right:.75,top:.78,bottom:.85}];
 const points=dogRoute('hall',furniture,390,630,13,false);
 const route=measureDogRoute(points,390,630);
 assert.ok(route.length>550);
 assert.ok(Math.max(...points.map(point=>point.y))-Math.min(...points.map(point=>point.y))>.25);
 for(let i=0;i<=600;i++){
  const point=dogPointAt(route,i/600);
  assert.ok(furniture.every(rect=>point.x<rect.left||point.x>rect.right||point.y<rect.top||point.y>rect.bottom));
 }
});

test('изменения админ-панели применяются только для авторизованного администратора',()=>{
 const start=fresh(0);
 const admin={kind:'admin',values:{mood:46,balance:1729}} as const;
 assert.deepEqual(runGameCommand(start,admin,0,'room'),runGameCommand(start,{kind:'sync'},0,'room'));
 const updated=runGameCommand(start,admin,0,'room',true);
 assert.equal(updated.mood,46);
 assert.equal(updated.economy.balance,1729);
});

test('характеристики расходуются и восстанавливаются в пределах нового общего максимума',()=>{
 const game=applyStatLimits(fresh(0),{...defaultStatLimits,food:110});
 const loaded=parseSave(JSON.stringify(game),600000);
 assert.equal(loaded.food,99.25);
 assert.equal(statLimit(loaded,'food'),110);
 assert.equal(feed(loaded,'free',600000).food,110);
 assert.equal(feed(fresh(0),'free',0).food,100);
});

function withDaily(game:Game,ids:TaskId[]){
 const day=dailyDay(game.updated);
 return {...game,daily:{...newDaily(day,game,game.updated),ids}};
}

test('дейлики: два Доширака, разные действия и выдача каждой награды ровно один раз',()=>{
 const noon=Date.UTC(2026,10,22,9);
 const day=dailyDay(noon);
 assert.equal(dailyDay(noon-1),day-1);
 assert.equal(dailyDay(noon),day);
 const start=withDaily({...fresh(noon),economy:{balance:110,xp:100}},['noodlesTwice','differentActions']);
 const first=runGameCommand(start,{kind:'care',action:'feed',food:'noodles'},noon,'room');
 const early=runGameCommand(first,{kind:'care',action:'feed',food:'noodles'},noon+1000,'room');
 assert.equal(early.daily?.counts.noodlesTwice,2);
 const second=runGameCommand(early,{kind:'care',action:'feed',food:'noodles'},noon+30_000,'room');
 assert.equal(second.daily?.counts.noodlesTwice,2);
 assert.equal(second.daily?.counts.differentActions,1);
 assert.equal(second.economy.balance,0);
 assert.deepEqual(second.dailyRewards,[{day,id:'noodlesTwice'}]);
 const claim={kind:'dailyClaim',id:'noodlesTwice',day} as const;
 const midnight=dailyStart(day+.5);
 const paid=runGameCommand(second,claim,midnight,'room');
 assert.equal(paid.daily?.day,day);
 assert.equal(paid.economy.balance,350);
 assert.equal(runGameCommand(paid,claim,midnight,'room').economy.balance,350);
});

test('задания обновляются раз в сутки в полдень, ранний подъём учитывается только до 10:00 МСК',()=>{
 const noon=Date.UTC(2026,10,22,9),midnight=Date.UTC(2026,10,22,21),nextNoon=Date.UTC(2026,10,23,9);
 const afternoon=withDaily(fresh(noon),['petTen','wakeBeforeTen']);
 const started=runGameCommand(afternoon,{kind:'care',action:'pet'},noon,'room');
 assert.equal(started.daily?.counts.petTen,1);
 assert.equal(nextDailyReset(noon),nextNoon);
 assert.equal(nextDailyReset(midnight),nextNoon);
 const rotated=runGameCommand(started,{kind:'sync'},midnight,'room');
 assert.equal(rotated.daily?.day,dailyDay(noon));
 assert.equal(rotated.daily?.counts.petTen,1);
 assert.equal(runGameCommand(rotated,{kind:'sync'},nextNoon,'room').daily?.day,dailyDay(noon)+1);
 const sleeping=withDaily({...fresh(midnight),sleepUntil:-1},['wakeBeforeTen']);
 const wake=(at:number)=>runGameCommand(sleeping,{kind:'wake'},at,'room');
 const ten=Date.UTC(2026,10,23,7);
 assert.equal(wake(ten-1).daily?.counts.wakeBeforeTen,1);
 assert.equal(wake(ten).daily?.counts.wakeBeforeTen,undefined);
 assert.equal(nextDailyReset(nextNoon),nextNoon+24*3_600_000);
});

test('компьютер засчитывается только по завершении и в день завершения',()=>{
 const noon=Date.UTC(2026,10,22,9);
 const start=withDaily(fresh(noon),['computerOnce','computerThree','computerFive']);
 let game=runGameCommand(start,{kind:'activity',activity:'computer'},noon,'room');
 const id=game.roomAction!.id;
 for(let i=0;i<5;i++){
  const at=noon+i*10_000,attempt=i+1;
  game=runGameCommand(game,{kind:'computerStart',id,attempt},at,'room');
  assert.equal(game.daily?.counts.computerFive??0,i);
  game=runGameCommand(game,{kind:'computerFinish',id,attempt},at+3000,'room');
 }
 assert.deepEqual(game.daily?.counts,{computerOnce:1,computerThree:3,computerFive:5});
 assert.deepEqual(game.dailyRewards,start.daily.ids.map(id=>({day:start.daily.day,id})));
 assert.equal(game.economy.balance,0);

 const before=withDaily(fresh(noon-60_000),['computerOnce']);
 const playing=runGameCommand(before,{kind:'activity',activity:'computer'},noon-60_000,'room');
 const run=runGameCommand(playing,{kind:'computerStart',id:playing.roomAction!.id,attempt:1},noon-30_000,'room');
 const crossed=runGameCommand(run,{kind:'computerFinish',id:playing.roomAction!.id,attempt:1},noon+3000,'room');
 assert.ok(crossed.dailyRewards?.every(reward=>reward.day!==before.daily.day)??true);
});

test('цель по показателям засчитывается на отметке 80 в течение дня, включая сон и офлайн-завершение',()=>{
 const noon=Date.UTC(2026,10,22,9);
 const at=noon+3_600_000;
 const base=withDaily({...fresh(at),mood:80,hygiene:80,food:80,energy:79,sleepUntil:-1},['balancedStats']);
 assert.equal(runGameCommand(base,{kind:'sync'},at,'room').dailyRewards,undefined);
 const ready=runGameCommand(base,{kind:'sync'},at+225_000,'room');
 assert.deepEqual(ready.dailyRewards,[{day:base.daily.day,id:'balancedStats'}]);
 const completed=withDaily({...fresh(at),mood:68,energy:90,food:80.5,hygiene:81},['balancedStats']);
 const playing:Game={...completed,roomAction:{kind:'computer',started:at,ends:at+600_000,id:'paid-legacy',bonus:true}};
 const after=runGameCommand(playing,{kind:'sync'},at+1_200_000,'room');
 assert.ok(after.food<80);
 assert.deepEqual(after.dailyRewards,[{day:base.daily.day,id:'balancedStats'}]);
});

test('лёгкие задания учитывают только действительные возвраты и посещение туалета',()=>{
 const noon=Date.UTC(2026,10,22,9);
 const start=withDaily(fresh(noon),['ballReturns','toiletVisit']);
 let game=runGameCommand(start,{kind:'activity',activity:'ball'},noon,'hallway');
 assert.equal(game.roomAction?.kind,'ball');
 assert.equal(runGameCommand(game,{kind:'ball',id:'wrong'},noon,'hallway').daily?.counts.ballReturns,undefined);
 for(let i=0;i<4;i++)game=runGameCommand(game,{kind:'ball',id:game.roomAction!.id},noon+i*1000,'hallway');
 game=runGameCommand(game,{kind:'cancel'},noon+4000,'hallway');
 game=runGameCommand(game,{kind:'activity',activity:'toilet'},noon+5000,'bathroom');
 assert.equal(game.daily?.counts.toiletVisit,undefined);
 game=runGameCommand(game,{kind:'sync'},noon+65_000,'bathroom');
 assert.deepEqual(game.daily?.counts,{ballReturns:3,toiletVisit:1});
 assert.deepEqual(game.dailyRewards,start.daily.ids.map(id=>({day:start.daily.day,id})));
});

test('смена заданий сохраняет старые награды и исключает недоступные цели',()=>{
 const noon=Date.UTC(2026,10,22,9);
 const day=dailyDay(noon);
 const base={...fresh(noon-1000),sleepUntil:-1};
 const repeated=newDaily(day,base,noon).ids;
 const state={...base,daily:{rules:2 as const,day:day-1,ids:repeated,counts:{[repeated[0]]:1},actions:['feed']}};
 assert.equal(runGameCommand(state,{kind:'sync'},noon,'room').daily?.day,day);
 assert.ok(runGameCommand(state,{kind:'sync'},noon,'room').daily?.ids.every(id=>!repeated.includes(id)));
 const pending={day,id:'shower'} as const;
 const legacy={...base,mood:79,updated:noon,daily:{day,ids:['shower','variety','noSleep'] as TaskId[],counts:{shower:1,variety:2},actions:['feed','pet']},dailyRewards:[pending]};
 const migrated=runGameCommand(legacy,{kind:'sync'},noon,'room');
 assert.equal(migrated.daily?.ids[0],'shower');
 assert.equal(migrated.daily?.counts.differentActions,2);
 assert.ok(!migrated.daily?.ids.includes('noSleep'));
 const paid=runGameCommand(migrated,{kind:'dailyClaim',...pending},noon,'room');
 assert.equal(paid.economy.balance,320);
 assert.deepEqual(runGameCommand(paid,{kind:'sync'},noon,'room').dailyRewards,[]);
 for(let i=0;i<20;i++){
  const date=dailyStart(day+i);
  const empty=newDaily(day+i,fresh(date),date).ids;
  assert.ok(!empty.includes('dumbbellSessions')&&!empty.includes('noodlesTwice'));
 }
 const rich={...fresh(noon),economy:{balance:110,xp:100},furniture:{dumbbells:{x:.78,y:.78}}};
 const eligible=Array.from({length:12},(_,i)=>newDaily(day+i,rich,dailyStart(day+i)).ids).flat();
 assert.ok(eligible.includes('noodlesTwice')&&eligible.includes('dumbbellSessions'));
});

test('новая ротация выдаёт три уровня, учитывает доступность и даёт шанс всем новым заданиям',()=>{
 const origin=Date.UTC(2026,11,3,9),firstDay=dailyDay(origin);
 const seen=new Set<TaskId>();
 let previous:Game['daily'];
 for(let offset=0;offset<126;offset++){
  const day=firstDay+offset,at=dailyStart(day);
  const full:Game={...adoptDog(fresh(at),'Шарик'),born:origin,daily:previous,apartment:{cleanDay:day-7},
   dogFood:2,economy:{balance:200,xp:500},furniture:{yoga:{x:.22,y:.81},tray:{x:.16,y:.72},dumbbells:{x:.78,y:.81}}};
  const picked=newDaily(day,full,at);
  assert.deepEqual(picked.ids.map(id=>tasks[id].tier),[0,1,2]);
  assert.ok(picked.ids.every(id=>!previous?.ids.includes(id)));
  for(const category of ['road','coins']){
   assert.ok(picked.ids.filter(id=>tasks[id].category===category).length<=1);
  }
  for(const id of picked.ids)seen.add(id);
  previous=picked;
  const withoutEquipment=newDaily(day,fresh(at),at).ids;
  assert.ok(withoutEquipment.every(id=>!['dogMeal','dogTray','cleanApartmentOnce','squashRoachesThree','yogaSession'].includes(id)));
  const afterRoaches={...full,apartment:{...full.apartment!,roaches:{day,masks:{room:255,bathroom:255,hallway:255,hall:255}}}};
  assert.ok(!newDaily(day,afterRoaches,at).ids.includes('squashRoachesThree'));
  const lastMoment=dailyStart(day+1)-1;
  const tooLate={...full,updated:lastMoment,floorCoinClaim:Math.floor(lastMoment/(5*3_600_000))};
  assert.ok(newDaily(day,tooLate,lastMoment).ids.every(id=>!['floorCoinOnce','floorCoinsTwice','cleanApartmentOnce','yogaSession'].includes(id)));
 }
 for(const id of ['dogMeal','dogTray','cleanApartmentOnce','squashRoachesThree','yogaSession',
  'floorCoinOnce','floorCoinsTwice','rangePaintHair','roadLanes20','roadLanes45'] as const)assert.ok(seen.has(id),id);
 const current=withDaily({...fresh(origin),mood:79},['petTen','differentActions','computerFive']);
 assert.deepEqual(runGameCommand(current,{kind:'sync'},origin,'room').daily,current.daily);
});

test('ежедневный набор учитывает доступные занятия и личную ротацию игрока',()=>{
 const now=Date.UTC(2026,11,3,9),day=dailyDay(now);
 const player={...fresh(now),born:now-1000};
 const another={...player,born:player.born-1};
 assert.notDeepEqual(newDaily(day,player,now).ids,newDaily(day,another,now).ids);
 assert.deepEqual(newDaily(day,player,now),newDaily(day,player,now));
 const equipped={...player,furniture:{yoga:{x:.22,y:.81}}};
 const yogaDay=Array.from({length:18},(_,i)=>day+i).find(nextDay=>{
  const time=dailyStart(nextDay);
  return newDaily(nextDay,{...equipped,updated:time},time).ids.includes('yogaSession');
 });
 assert.ok(yogaDay!==undefined);
 assert.ok(!newDaily(yogaDay,player,dailyStart(yogaDay)).ids.includes('yogaSession'));
});

test('йога без коврика заменяется сегодня в своём уровне, а прогресс и заработанные награды сохраняются',()=>{
 const at=Date.UTC(2026,11,3,9),day=dailyDay(at);
 const base=withDaily(fresh(at),['petTen','yogaSession','dumbbellSessions']);
 const pending=[{day,id:'dumbbellSessions'},{day:day-1,id:'shower'}] satisfies Game['dailyRewards'];
 const saved={...base,daily:{...base.daily,counts:{petTen:4,dumbbellSessions:3}},dailyRewards:pending};
 const equipped={...saved,furniture:{yoga:{x:.22,y:.81}}};
 assert.deepEqual(runGameCommand(equipped,{kind:'sync'},at,'room').daily,saved.daily);
 const repaired=runGameCommand(parseSave(JSON.stringify(saved),at,true),{kind:'sync'},at,'room');
 const ids=repaired.daily!.ids;
 assert.deepEqual(ids.map(id=>tasks[id].tier),[0,1,2]);
 assert.equal(ids[0],'petTen');
 assert.notEqual(ids[1],'yogaSession');
 assert.equal(ids[2],'dumbbellSessions');
 assert.deepEqual(repaired.daily?.counts,saved.daily.counts);
 assert.deepEqual(repaired.dailyRewards,pending);
 const reequip={...repaired,furniture:equipped.furniture};
 assert.deepEqual(runGameCommand(reequip,{kind:'sync'},at+1000,'room').daily,repaired.daily);
});

test('выписка с продажей коврика и передача собаки сразу заменяют недоступные задания',()=>{
 const at=Date.UTC(2026,11,3,9);
 const base=withDaily({...fresh(at),furniture:{yoga:{x:.22,y:.81}}},['petTen','yogaSession','balancedStats']);
 const hospitalized=runGameCommand({...base,health:0},{kind:'sync'},at,'room');
 const {startedAt,cost}=hospitalized.hospital!;
 const discharged=runGameCommand(hospitalized,{kind:'discharge',startedAt,cost,balance:0},at,'room');
 assert.equal(discharged.furniture.yoga,undefined);
 assert.ok(!discharged.daily?.ids.includes('yogaSession'));
 const dog=withDaily({...adoptDog(fresh(at),'Шарик'),dogFood:1},['dogMeal','differentActions','computerFive']);
 const sheltered=runGameCommand(dog,{kind:'surrenderDog'},at,'room');
 assert.equal(sheltered.dog,false);
 assert.ok(!sheltered.daily?.ids.includes('dogMeal'));
 assert.deepEqual(sheltered.daily?.ids.map(id=>tasks[id].tier),[0,1,2]);
});

test('задачи Безумной дороги считают лучший результат одного настоящего заезда',()=>{
 const at=Date.UTC(2026,11,3,9),day=dailyDay(at);
 let game=withDaily(fresh(at),['roadLanes20','roadLanes45']);
 game=runGameCommand(game,{kind:'activity',activity:'computer'},at,'room');
 const id=game.roomAction!.id;
 function run(attempt:number,distance:number,elapsed=10_000){
  const start=at+attempt*15_000+.5;
  game=runGameCommand(game,{kind:'computerStart',id,attempt},start,'room');
  game=runGameCommand(game,{kind:'computerFinish',id,attempt,distance},start+elapsed,'room');
 }
 run(1,12);
 run(2,11);
 run(3,999,1);
 assert.deepEqual(game.daily?.counts,{roadLanes20:12,roadLanes45:12});
 assert.equal(game.dailyRewards,undefined);
 run(4,45);
 assert.deepEqual(game.daily?.counts,{roadLanes20:20,roadLanes45:45});
 const earned=[{day,id:'roadLanes20'},{day,id:'roadLanes45'}];
 assert.deepEqual(game.dailyRewards,earned);
 const repeated=runGameCommand(game,{kind:'computerFinish',id,attempt:4,distance:45},at+72_000,'room');
 assert.deepEqual(repeated.dailyRewards,earned);
});

test('раздавленные тараканы и завершённая офлайн уборка засчитываются один раз',()=>{
 const noon=Date.UTC(2026,11,3,9),at=noon-61_000,day=dailyDay(at);
 const base=withDaily({...fresh(at),apartment:{cleanDay:day-7},economy:{balance:apartmentCleanPrice,xp:0}},
  ['cleanApartmentOnce','squashRoachesThree']);
 let game=base;
 const squash=(index:number,now:number,location:'room'|'hall'='room')=>{
  game=runGameCommand(game,{kind:'squashApartmentRoach',day,index},now,location);
 };
 squash(0,at);squash(0,at);squash(0,at,'hall');
 assert.deepEqual(game.daily?.counts,{squashRoachesThree:2});
 squash(1,at);
 game=runGameCommand(game,{kind:'cleanApartment',day},at,'room');
 assert.equal(game.daily?.counts.cleanApartmentOnce,undefined);
 assert.deepEqual(game.dailyRewards,[{day,id:'squashRoachesThree'}]);
 const reloaded=parseSave(JSON.stringify(game),noon+1000,true);
 const done=runGameCommand(reloaded,{kind:'sync'},noon+1000,'room');
 const expected=[{day,id:'squashRoachesThree'},{day,id:'cleanApartmentOnce'}];
 assert.deepEqual(done.dailyRewards,expected);
 assert.deepEqual(runGameCommand(done,{kind:'sync'},noon+2000,'room').dailyRewards,expected);
});

test('монетки дают прогресс только при успешном подборе в разные появления',()=>{
 const interval=5*3_600_000,noon=Date.UTC(2026,11,3,9),at=Math.ceil(noon/interval)*interval;
 let game=withDaily(fresh(at),['floorCoinOnce','floorCoinsTwice']);
 const coin=availableFloorCoin(game,at)!;
 const claim={kind:'collectFloorCoin',id:coin.id} as const;
 const wrongRoom=coin.location==='room'?'hall':'room';
 game=runGameCommand(game,claim,at,wrongRoom);
 assert.deepEqual(game.daily?.counts,{});
 game=runGameCommand(game,claim,at,coin.location);
 game=runGameCommand(game,claim,at,coin.location);
 assert.deepEqual(game.daily?.counts,{floorCoinOnce:1,floorCoinsTwice:1});
 const later=availableFloorCoin(game,at+interval)!;
 game=runGameCommand(game,{kind:'collectFloorCoin',id:later.id},at+interval,later.location);
 assert.deepEqual(game.daily?.counts,{floorCoinOnce:1,floorCoinsTwice:2});
 assert.equal(game.economy.balance,2*floorCoinReward);
 assert.equal(game.dailyRewards?.length,2);
});

test('занятия с собакой, йога и попадание водой засчитываются через обычные действия игры',()=>{
 const at=Date.UTC(2026,11,3,9);
 let game=withDaily({...adoptDog(fresh(at-2*3_600_000),'Шарик'),updated:at,dogFood:2,
  furniture:{tray:{x:.16,y:.72},yoga:{x:.22,y:.81}}},['dogMeal','dogTray','yogaSession','rangePaintHair']);
 game=runGameCommand(game,{kind:'feedDog'},at,'room');
 game=runGameCommand(game,{kind:'feedDog'},at+1,'room');
 assert.equal(game.dogFood,1);
 assert.deepEqual(game.daily?.counts,{dogMeal:1});
 game=runGameCommand(game,{kind:'rangeHairPaint',cells:[-1]},at+1,'room');
 assert.equal(game.daily?.counts.rangePaintHair,undefined);
 game=runGameCommand(game,{kind:'rangeHairPaint',cells:[0,1]},at+1,'room');
 game=runGameCommand(game,{kind:'activity',activity:'tray'},at+2,'bathroom');
 assert.equal(game.daily?.counts.dogTray,undefined);
 const trayEnd=game.roomAction!.ends!;
 game=runGameCommand(game,{kind:'activity',activity:'yoga'},trayEnd,'hall');
 assert.equal(game.daily?.counts.dogTray,1);
 assert.equal(game.daily?.counts.yogaSession,undefined);
 game=runGameCommand(game,{kind:'sync'},game.roomAction!.ends!,'hall');
 assert.deepEqual(game.daily?.counts,{dogMeal:1,rangePaintHair:1,dogTray:1,yogaSession:1});
});

import {dailyDay,dailyStart,nextDailyReset,newDaily,tasks,type TaskId} from './dailyTasks';
import {allSweepZones,apartmentCleanPrice,apartmentDirt,apartmentRoaches,apartmentSweepAt,clearedBySweep} from './apartment';
import {availableFloorCoin,floorCoinReward} from './floorCoin';
import {placeFloorClutter,type FloorClutterGeometry} from './floorClutterLayout';
import {gameTime} from './world';
import {tourSections,type TourSection} from './tutorial';

test('грязь помещается целиком на полу под диваном, ванной и дверью',()=>{
 const geometry:FloorClutterGeometry={width:416,height:640,bottom:600,
  obstacles:[{left:0,top:.39,right:.336,bottom:.73}]};
 const besideSofa=placeFloorClutter('hallway',geometry,14,24,24,24)!;
 assert.ok(besideSofa.y*geometry.height/100-24>.73*geometry.height);
 const besideDoor=placeFloorClutter('hallway',geometry,90,20,24,24)!;
 assert.ok(besideDoor.y*geometry.height/100-24>.72*geometry.height);
 const roach=placeFloorClutter('bathroom',geometry,84,20,34,22)!;
 assert.ok(roach.y*geometry.height/100-22>.755*geometry.height);
 assert.ok(roach.y*geometry.height/100+22<geometry.bottom);
});

test('при тесной расстановке грязь сдвигается на свободный участок',()=>{
 const geometry:FloorClutterGeometry={width:320,height:350,bottom:300,
  obstacles:[{left:0,top:.30,right:.47,bottom:.88}]};
 const point=placeFloorClutter('hallway',geometry,17,50,24,24)!;
 assert.ok(point.x*geometry.width/100-24>.47*geometry.width);
 assert.equal(placeFloorClutter('hallway',{...geometry,bottom:170},46,50,24,24),undefined);
});

test('зоны вокруг Петрашки и напольных предметов остаются открыты для мусора',()=>{
 const geometry:FloorClutterGeometry={width:400,height:500,bottom:470,obstacles:[],
  floorItems:[{left:.68,right:.9,top:.79,bottom:.87}]};
 const behindDumbbells=placeFloorClutter('hall',geometry,80,24,16,12)!;
 assert.ok(behindDumbbells.y*geometry.height/100+12<.79*geometry.height);
 const avatar={left:.32,right:.68,top:.32,bottom:.93};
 const litter=placeFloorClutter('hall',geometry,50,45,20,13,[avatar])!;
 assert.ok(litter.x*geometry.width/100+20<.32*geometry.width||
  litter.x*geometry.width/100-20>.68*geometry.width);
});

test('грязь появляется в московский полдень, растёт до семи и с третьего дня влияет на здоровье',()=>{
 const noon=Date.UTC(2026,11,2,9),hour=3_600_000,day=24*hour;
 const legacy=fresh(noon-1000);
 const tracked=runGameCommand(legacy,{kind:'sync'},noon-1000,'room');
 assert.equal(apartmentDirt(tracked.apartment,dailyDay(noon-1)),0);
 assert.equal(apartmentDirt(tracked.apartment,dailyDay(noon)),1);
 assert.equal(apartmentDirt(tracked.apartment,dailyDay(noon+25*day)),7);
 const apartment=tracked.apartment;
 const thirdDay=noon+2*day;
 const before=fresh(thirdDay-hour);
 assert.equal(advance({...before,apartment},thirdDay).health,100);
 const third=advance({...fresh(thirdDay),apartment},thirdDay+hour);
 assert.ok(Math.abs(third.health-(100-2/24))<1e-10);
 const maxDay=noon+6*day;
 const max=advance({...fresh(maxDay),apartment},maxDay+hour);
 assert.ok(Math.abs(max.health-(100-10/24))<1e-10);
 const pauses=[{start:noon+day,end:maxDay}];
 const pausedGame={...fresh(noon+day),apartment};
 assert.equal(advance(pausedGame,gameTime(maxDay,pauses),false,pauses).health,100);
 const resumed=advance(pausedGame,gameTime(maxDay+hour,pauses),false,pauses);
 assert.ok(Math.abs(resumed.health-(100-10/24))<1e-10);
});

test('платная уборка списывается один раз, переживает перезагрузку и заканчивается даже после полудня',()=>{
 const nextNoon=Date.UTC(2026,11,3,9),startedAt=nextNoon-5000,day=dailyDay(startedAt);
 const g={...fresh(startedAt),floorMess:{room:true as const,bathroom:true as const},apartment:{cleanDay:day-7}};
 const command={kind:'cleanApartment' as const,day};
 assert.equal(runGameCommand(g,command,startedAt,'hall').roomAction,null);
 const funded={...g,economy:{balance:2*apartmentCleanPrice,xp:0}};
 assert.equal(runGameCommand(funded,{kind:'activity',activity:'apartmentClean'},startedAt,'hall').roomAction,null);
 const started=runGameCommand(funded,command,startedAt,'hall');
 assert.equal(started.roomAction?.kind,'apartmentClean');
 assert.equal(started.roomAction?.ends,startedAt+60_000);
 assert.equal(started.economy.balance,apartmentCleanPrice);
 assert.deepEqual(runGameCommand(started,command,startedAt,'hall'),started);
 assert.equal(runGameCommand(started,{kind:'cancel'},startedAt+3000,'hall').roomAction?.kind,'apartmentClean');
 assert.equal(runGameCommand(started,{kind:'care',action:'sleep'},startedAt+4000,'hall').sleepUntil,null);
 const reloaded=parseSave(JSON.stringify(started),nextNoon);
 assert.equal(reloaded.roomAction?.kind,'apartmentClean');
 assert.deepEqual(reloaded.floorMess,g.floorMess);
 const previousSave={...started,roomAction:{...started.roomAction,ends:startedAt+32_000}};
 const previousCleaning=parseSave(JSON.stringify(previousSave),nextNoon);
 assert.equal(previousCleaning.roomAction?.kind,'apartmentClean');
 assert.equal(previousCleaning.roomAction?.ends,startedAt+32_000);
 assert.equal(runGameCommand(previousCleaning,{kind:'sync'},startedAt+32_000,'hall').economy.balance,apartmentCleanPrice);
 const done=runGameCommand(reloaded,{kind:'sync'},startedAt+apartmentCleanMs,'hall');
 assert.equal(done.roomAction,null);
 assert.equal(done.apartment?.cleanDay,day+1);
 assert.deepEqual(done.floorMess,{});
 assert.equal(done.economy.balance,apartmentCleanPrice);
});

test('за минуту Петрашка посещает четыре комнаты и постепенно убирает три участка в каждой',()=>{
 const started=Date.UTC(2026,11,2,9);
 const session={started,ends:started+apartmentCleanMs,cleanupLocation:'hall' as const};
 const locations=['hall','room','bathroom','hallway'];
 for(const [index,location] of locations.entries()){
  const roomStart=started+index*15_000;
  const positions=new Set<number>();
  for(let slot=0;slot<3;slot++){
   const stop=roomStart+slot*5000;
   const arrived=apartmentSweepAt(session,stop);
   assert.equal(arrived.location,location);
   assert.deepEqual(apartmentSweepAt(session,stop+3999),arrived);
   assert.equal(arrived.nextChange,stop+4000);
   assert.equal(clearedBySweep(arrived.x,arrived.cleared),false);
   const swept=apartmentSweepAt(session,stop+4000);
   assert.equal(clearedBySweep(arrived.x,swept.cleared),true);
   assert.equal(swept.x,arrived.x);
   assert.equal(swept.nextChange,stop+5000);
   positions.add(arrived.x);
  }
  assert.equal(positions.size,3);
  assert.equal(apartmentSweepAt(session,roomStart+14_000).cleared,allSweepZones);
 }
 assert.equal(apartmentSweepAt(session,session.ends-1).done,false);
 assert.equal(apartmentSweepAt(session,session.ends).done,true);
});

test('тараканы давятся только в текущей комнате и учитываются до следующего полудня',()=>{
 const now=Date.UTC(2026,11,2,9),day=dailyDay(now),g={...fresh(now),apartment:{cleanDay:day-7}};
 assert.deepEqual(apartmentRoaches.slice(4),[0,2,5,8]);
 const squash={kind:'squashApartmentRoach' as const,day,index:0};
 const squashed=runGameCommand(g,squash,now,'hall');
 assert.deepEqual(squashed.apartment?.roaches,{day,masks:{hall:1}});
 assert.deepEqual(runGameCommand(squashed,squash,now,'hall'),squashed);
 const otherRoom=runGameCommand(squashed,squash,now,'room');
 assert.deepEqual(otherRoom.apartment?.roaches?.masks,{hall:1,room:1});
 const later=nextDailyReset(now);
 const stale=runGameCommand(otherRoom,squash,later,'hall');
 assert.equal(stale.apartment?.roaches?.day,day);
 const next=runGameCommand(stale,{...squash,day:day+1,index:7},later,'hall');
 assert.deepEqual(next.apartment?.roaches,{day:day+1,masks:{hall:128}});
});

test('сытость собаки падает до нуля через 48 часов, ещё через сутки её забирают в приют',()=>{
 const initial=adoptDog({...fresh(0),economy:{balance:dogFoodPrice+dogReclaimPrice,xp:100}},'Шарик');
 assert.equal(runGameCommand({...initial,economy:{balance:0,xp:100}},{kind:'buyDogFood'},0,'room').dogFood,undefined);
 const stocked=runGameCommand(initial,{kind:'buyDogFood'},0,'room');
 assert.equal(stocked.dogFood,1);
 assert.equal(stocked.economy.balance,dogReclaimPrice);
 const sleeping=act(stocked,'sleep',0);
 const hungry=advance(sleeping,dogHungerLimit,true);
 assert.equal(dogSatiety(sleeping.dogCare!,dogHungerLimit-1),1);
 assert.equal(dogSatiety(hungry.dogCare!,dogHungerLimit),0);
 assert.equal(hungry.dog,true);

 const almostSheltered=advance(hungry,dogShelterAfter-1,true);
 assert.equal(almostSheltered.dog,true);
 const fed=runGameCommand(almostSheltered,{kind:'feedDog'},dogShelterAfter-1,'room');
 assert.equal(dogSatiety(fed.dogCare!,fed.updated),100);
 assert.equal(fed.dogFood,0);
 assert.equal(advance(fed,dogShelterAfter,true).dog,true);

 const sheltered=advance(almostSheltered,dogShelterAfter,true);
 assert.equal(sheltered.dog,false);
 assert.equal(sheltered.dogCare?.sheltered,true);
 assert.equal(sheltered.dogCare?.hungerShelterAt,dogShelterAfter);
 assert.equal(sheltered.dogCare?.diedAt,null);
 assert.deepEqual(advance(sleeping,dogShelterAfter,true).dogCare,sheltered.dogCare);
 const reloaded=parseSave(JSON.stringify(sheltered),dogShelterAfter+1000);
 assert.deepEqual(reloaded.dogCare,sheltered.dogCare);
 assert.equal(reloaded.dogFood,1);

 const returned=runGameCommand(reloaded,{kind:'reclaimDog'},reloaded.updated,'room');
 assert.equal(returned.dog,true);
 assert.equal(returned.dogCare?.name,'Шарик');
 assert.equal(returned.dogCare?.hungerShelterAt,undefined);
 assert.equal(dogSatiety(returned.dogCare!,returned.updated),100);
 assert.equal(returned.economy.balance,0);
});

test('у старого питомца начинается новый отсчёт сытости с первой загрузки, старые следы остаются',()=>{
 const now=12*dogHungerLimit;
 const saved={...fresh(10_000),dog:true,dogCare:{startedAt:0,seed:123,nextWindow:1,
  messes:[{at:1000,location:'room',x:.4,y:.75}]}};
 const loaded=parseSave(JSON.stringify(saved),now);
 assert.equal(loaded.dog,true);
 assert.equal(loaded.dogCare?.lastFedAt,now);
 assert.equal(loaded.dogCare?.nextMessAt,now+dogMessInterval);
 assert.equal(loaded.dogCare?.messes[0]?.kind,'poop');
});

test('старое расписание переводится на четырёхчасовые окна с сохранением даты кормления',()=>{
 const hour=3_600_000, now=6*hour;
 const legacy={...fresh(now),dog:true,dogCare:{name:'Шарик',startedAt:0,seed:123,nextMessAt:7*hour,lastFedAt:5*hour,diedAt:null,
  messes:Array.from({length:6},(_,index)=>({at:(index+1)*hour,location:'room' as const,x:.4,y:.75,kind:'pee' as const}))}};
 const loaded=parseSave(JSON.stringify(legacy),now);
 assert.deepEqual(advance(legacy,now).dogCare,loaded.dogCare);
 assert.equal(loaded.dog,true);
 assert.equal(loaded.dogCare?.name,'Шарик');
 assert.equal(loaded.dogCare?.lastFedAt,5*hour);
 assert.equal(loaded.dogCare?.nextMessAt,10*hour);
 assert.equal(loaded.dogCare?.messes.length,4);
 assert.deepEqual(parseSave(JSON.stringify(loaded),now).dogCare,loaded.dogCare);
});

test('при длительной госпитализации собака переходит в приют по обычному расписанию',()=>{
 const home=adoptDog(fresh(0),'Шарик');
 const hospital=advance({...home,health:0},0);
 assert.equal(advance(hospital,dogHungerLimit,true).dog,true);
 const after=advance(hospital,dogShelterAfter,true);
 assert.equal(after.hospital?.billedHours,73);
 assert.equal(after.dog,false);
 assert.equal(after.dogCare?.hungerShelterAt,dogShelterAfter);
 assert.equal(after.dogCare?.messes.length,4);
});

test('приют сохраняет собаку, а выкуп восстанавливает её за 5000 только один раз',()=>{
 const adopted=adoptDog({...fresh(0),dogFood:3,economy:{balance:dogReclaimPrice+25,xp:100}},'Шарик');
 const sleeping=act(adopted,'sleep',0);
 const shelter=runGameCommand(sleeping,{kind:'surrenderDog'},dogMessInterval,'room');
 assert.equal(shelter.dog,false);
 assert.equal(shelter.dogCare?.sheltered,true);
 const now=dogMessInterval+dogHungerLimit*2;
 const restored=parseSave(JSON.stringify(shelter),now);
 assert.deepEqual(restored.dogCare,shelter.dogCare);
 assert.equal(adoptDog(restored,'Другое имя'),restored);
 const poor={...restored,economy:{...restored.economy,balance:dogReclaimPrice-1}};
 assert.equal(runGameCommand(poor,{kind:'reclaimDog'},now,'room').dog,false);
 const returned=runGameCommand(restored,{kind:'reclaimDog'},now,'room');
 assert.equal(returned.dog,true);
 assert.equal(returned.dogCare?.name,'Шарик');
 assert.equal(returned.dogCare?.seed,adopted.dogCare?.seed);
 assert.equal(returned.dogCare?.sheltered,undefined);
 assert.equal(returned.dogCare?.lastFedAt,now);
 assert.equal(returned.dogCare?.nextMessAt,now+dogMessInterval);
 assert.deepEqual(returned.dogCare?.messes,shelter.dogCare?.messes);
 assert.equal(returned.dogFood,3);
 assert.equal(returned.economy.balance,25);
 assert.equal(runGameCommand(returned,{kind:'reclaimDog'},now,'room').economy.balance,25);
});


test('ручное обнуление здоровья отменяет защиту после выписки и госпитализирует',()=>{
 const now=3_600_000;
 const game={...fresh(now),protectedUntil:now+6*3_600_000,sleepUntil:-1};
 setAdminStat(game,'health',0);
 const result=advance(game,now);
 assert.equal(result.health,0);
 assert.equal(result.hospital?.startedAt,now);
 assert.equal(result.sleepUntil,null);
});

test('после нескольких дней отсутствия учитываются 12 часов истощения, затем расход продолжается онлайн',()=>{
 const hour=3_600_000;
 const game={...fresh(0),health:74,food:0,energy:0,hygiene:0,mood:0};
 const returned=advance(game,4*24*hour,true);
 assert.equal(returned.health,44);
 assert.equal(advance(returned,returned.updated+hour).health,41);
});

test('рублёвый номинал увеличен в пять раз без изменения покупательной способности сохранений',async()=>{
 const {displayMoney,storedMoney,rubles}=await import('./money');
 for(const amount of [0,20,55,80,100,150,350,700,3000,65000]){
  assert.equal(displayMoney(amount),amount*5);
  assert.equal(storedMoney(displayMoney(amount)),amount);
 }
 assert.equal(rubles(150),'750 ₽');
 const saved=fresh();saved.economy.balance=700;
 const restored=parseSave(JSON.stringify(saved),saved.updated,true);
 assert.equal(displayMoney(restored.economy.balance),3500);
 assert.equal(displayMoney(restored.economy.balance)/displayMoney(55),saved.economy.balance/55);
 assert.equal(displayMoney(saved.economy.balance-55),displayMoney(saved.economy.balance)-displayMoney(55));
});

test('еда без ожидания, включая сохранённый старый кулдаун',()=>{
 const base=fresh(0);
 const g={...base,food:0,cooldowns:{...base.cooldowns,feed:30_000},economy:{...base.economy,balance:10_000}};
 assert.equal(foodReason(g,'burger'),'');
 const first=feed(g,'burger',0),second=feed(first,'burger',0);
 assert.equal(second.cares,2);
 assert.equal(second.food,80);
 assert.equal(second.economy.balance,first.economy.balance-(g.economy.balance-first.economy.balance));
});
