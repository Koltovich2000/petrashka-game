import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import pg from 'pg';
import {characterNameKey,parseCharacterName} from '../src/characterName.ts';
import {minimumStatLimit} from '../src/adminTypes.ts';
import {addMoney,isMoneyAmount} from '../src/money.ts';
import {nextRoadWeek,roadWeekStart,roadWeeklyPrize,roadWeeklyPrizePrefix,roadWeeklyPrizeText} from '../src/roadWeek.ts';
import {decodeStatLimits,readStatLimits,worldStore,worldTables} from './world-store.mjs';
import {notificationStore,notificationTables} from './notification-store.mjs';

const tables=`
 CREATE TABLE IF NOT EXISTS petrashka_players (id TEXT PRIMARY KEY, state TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS petrashka_road_records (
  player_id TEXT PRIMARY KEY REFERENCES petrashka_players(id),
  distance BIGINT NOT NULL, achieved_at BIGINT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS petrashka_road_weekly_records (
  week_start BIGINT NOT NULL, player_id TEXT NOT NULL REFERENCES petrashka_players(id),
  distance BIGINT NOT NULL, achieved_at BIGINT NOT NULL, PRIMARY KEY (week_start,player_id)
 );
 CREATE TABLE IF NOT EXISTS petrashka_medical_history (
  player_id TEXT NOT NULL, event_id TEXT NOT NULL, details TEXT NOT NULL,
  PRIMARY KEY(player_id,event_id)
 );
 CREATE TABLE IF NOT EXISTS petrashka_admin_actions (
  admin_id TEXT NOT NULL, operation_id TEXT NOT NULL, player_id TEXT NOT NULL,
  at BIGINT NOT NULL, request TEXT NOT NULL, details TEXT NOT NULL,
  PRIMARY KEY(admin_id,operation_id)
 );
 CREATE TABLE IF NOT EXISTS petrashka_suggestions (
  id TEXT PRIMARY KEY, player_id TEXT NOT NULL REFERENCES petrashka_players(id),
  player_name TEXT NOT NULL, body TEXT NOT NULL, created_at BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new','reviewing','done'))
 );${worldTables};${notificationTables}`;
const indexes=`
 CREATE INDEX IF NOT EXISTS petrashka_road_records_by_distance ON petrashka_road_records(distance DESC,achieved_at,player_id);
 CREATE INDEX IF NOT EXISTS petrashka_road_weekly_by_distance ON petrashka_road_weekly_records(week_start,distance DESC,achieved_at,player_id);
 CREATE INDEX IF NOT EXISTS petrashka_players_last_seen ON petrashka_players(last_seen_at DESC,id);
 CREATE INDEX IF NOT EXISTS petrashka_polls_date ON petrashka_polls(started_at DESC,id DESC);
 CREATE INDEX IF NOT EXISTS petrashka_admin_actions_date ON petrashka_admin_actions(at DESC,admin_id,operation_id);
 CREATE INDEX IF NOT EXISTS petrashka_suggestions_date ON petrashka_suggestions(created_at DESC,id);
 CREATE INDEX IF NOT EXISTS petrashka_suggestions_by_status ON petrashka_suggestions(status,created_at DESC,id)`;
const pageSize=20;
const roadPageSize=10;
const writeRoadRecord=`INSERT INTO petrashka_road_records(player_id,distance,achieved_at) VALUES(?,?,?)
 ON CONFLICT(player_id) DO UPDATE SET distance=excluded.distance,achieved_at=excluded.achieved_at
 WHERE excluded.distance>petrashka_road_records.distance`;
const writeWeeklyRoadRecord=`INSERT INTO petrashka_road_weekly_records(week_start,player_id,distance,achieved_at)
 SELECT CAST(? AS BIGINT),CAST(? AS TEXT),CAST(? AS BIGINT),CAST(? AS BIGINT)
 WHERE NOT EXISTS (SELECT 1 FROM petrashka_game_messages WHERE id=?)
 ON CONFLICT(week_start,player_id) DO UPDATE SET distance=excluded.distance,achieved_at=excluded.achieved_at
 WHERE excluded.distance>petrashka_road_weekly_records.distance`;

function weeklyRecordArgs(id,distance,at){
 const week=roadWeekStart(at);
 return [week,id,distance,at,roadWeeklyPrizePrefix+week];
}

const playerColumns='id, state, display_name, last_seen_at, character_name_key';
const readPlayer=`SELECT ${playerColumns} FROM petrashka_players WHERE id=?`;
const playerWithLimits=`SELECT ${playerColumns}, (${readStatLimits}) AS shared_limits FROM petrashka_players WHERE id=?`;
const writeStatLimits='UPDATE petrashka_stat_limits SET limits=? WHERE id=1';
const writePlayer=`UPDATE petrashka_players SET state=?, last_seen_at=
 CASE WHEN last_seen_at<? THEN ? ELSE last_seen_at END WHERE id=?`;
const nameIndex='petrashka_players_character_name_unique';
const characterNameIndex=`CREATE UNIQUE INDEX IF NOT EXISTS ${nameIndex} ON petrashka_players(character_name_key)`;
const claimCharacterName='UPDATE petrashka_players SET character_name_key=? WHERE id=?';
const addPlayer="INSERT INTO petrashka_players(id,state) VALUES(?,'') ON CONFLICT(id) DO NOTHING";
const logMedical='INSERT INTO petrashka_medical_history VALUES(?,?,?) ON CONFLICT DO NOTHING';
const readAction='SELECT request,player_id,details FROM petrashka_admin_actions WHERE admin_id=? AND operation_id=?';
const allPlayers='SELECT id,state FROM petrashka_players ORDER BY id';
const writeState='UPDATE petrashka_players SET state=? WHERE id=?';
const logAction='INSERT INTO petrashka_admin_actions(admin_id,operation_id,player_id,at,request,details) VALUES(?,?,?,?,?,?)';

function existingCharacterNames(rows){
 const named=[];
 for(const {id,state} of rows){
  try{
   const saved=JSON.parse(state);
   const name=saved?.introCompleted&&parseCharacterName(saved.characterName);
   if(name)named.push({id,key:characterNameKey(name),born:Number.isFinite(saved.born)?saved.born:Infinity});
  }catch{
   // Leave malformed saves for the normal game loader to handle.
  }
 }
 named.sort((a,b)=>(a.born-b.born)||a.id.localeCompare(b.id));
 const names=new Set();
 return named.filter(({key})=>{
  if(names.has(key))return false;
  names.add(key);
  return true;
 });
}

function nameConflict(){
 return Object.assign(new Error('Character name already taken'),{status:409,code:'character_name_taken'});
}

function alreadyApplied(action,row,audit){
 if(!audit)return false;
 if(audit.request!==action.request||audit.player_id!==row.id){
  throw Object.assign(new Error('Admin operation ID was reused'),{status:409,code:'operation_reused'});
 }
 return true;
}

function limitAdjustment(action,row){
 const {fields,delta}=JSON.parse(action.request);
 const previous=decodeStatLimits(row.limits);
 const limits={...previous};
 const changes={};
 for(const field of fields){
  const before=previous[field];
  const after=Math.max(minimumStatLimit,before+delta);
  if(!Number.isSafeInteger(after))throw Object.assign(new Error('Stat limit overflow'),{status:409,code:'stat_limit'});
  limits[field]=after;
  if(before!==after)changes[field]={before,after};
 }
 return {previous,limits,changed:Object.keys(changes).length>0,changes,fields,delta};
}

function bulkDetails({fields,delta,changes,changed},total){
 return {kind:'adjust',target:'limit',fields,delta,affected:changed?total:0,total,changes,changed};
}
function roadEntry(row,place,self){
 let name;
 try{name=parseCharacterName(JSON.parse(row.state).characterName);}catch{/* Allow a malformed legacy name. */}
 return {name:name??'Петрашка',place,distance:Number(row.distance),self};
}

function playerQueries(query,change,changeAll,close,world,notifications,transaction,sqlite=false){
 return {
  change,changeAll,close,world,notifications,
  async savedPlayerCount(){
   const [row]=await query("SELECT COUNT(*) AS total FROM petrashka_players WHERE state<>''",[]);
   return Number(row.total);
  },
  async rememberProfile(id,displayName,at){
   await query(`INSERT INTO petrashka_players(id,state,display_name,last_seen_at) VALUES(?,'',?,?)
    ON CONFLICT(id) DO UPDATE SET display_name=excluded.display_name,
     last_seen_at=CASE WHEN petrashka_players.last_seen_at<excluded.last_seen_at
      THEN excluded.last_seen_at ELSE petrashka_players.last_seen_at END`,[id,displayName,at]);
  },
  async player(id){return (await query(playerWithLimits,[id]))[0];},
  async addSuggestion({id,playerId,playerName,text,createdAt}){
   const [created]=await query(`INSERT INTO petrashka_suggestions(id,player_id,player_name,body,created_at)
    VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id`,[id,playerId,playerName,text,createdAt]);
   if(created)return true;
   const [previous]=await query('SELECT player_id,body FROM petrashka_suggestions WHERE id=?',[id]);
   return previous?.player_id===playerId&&previous.body===text;
  },
  async suggestions(page,status){
   const where=status?' WHERE status=?':'';
   const args=status?[status]:[];
   const [count]=await query('SELECT COUNT(*) AS total FROM petrashka_suggestions'+where,args);
   const pages=Math.max(1,Math.ceil(Number(count.total)/pageSize));
   page=Math.min(page,pages);
   const rows=await query(`SELECT id,player_name,body,created_at,status FROM petrashka_suggestions${where}
    ORDER BY created_at DESC,id LIMIT ? OFFSET ?`,[...args,pageSize,(page-1)*pageSize]);
   return {page,pages,entries:rows.map(row=>({id:row.id,playerName:row.player_name,text:row.body,
    createdAt:Number(row.created_at),status:row.status}))};
  },
  async deleteSuggestion(id){
   const [updated]=await query('DELETE FROM petrashka_suggestions WHERE id=? RETURNING id',[id]);
   return Boolean(updated);
  },
  async statLimits(){
   const [row]=await query(readStatLimits,[]);
   return decodeStatLimits(row.limits);
  },
  async roadRanking(id,page,week){
   const weekly=week!==undefined;
   const table=weekly?'petrashka_road_weekly_records':'petrashka_road_records';
   const where=weekly?'WHERE r.week_start=?':'';
   const args=weekly?[week]:[];
   const [count]=await query(`SELECT COUNT(*) AS total FROM ${table} r ${where}`,args);
   const pages=Math.max(1,Math.ceil(Number(count.total)/roadPageSize));
   page=Math.min(page,pages);
   const offset=(page-1)*roadPageSize;
   const [rows,own]=await Promise.all([
    query(`SELECT r.player_id,r.distance,p.state FROM ${table} r
     JOIN petrashka_players p ON p.id=r.player_id ${where}
     ORDER BY r.distance DESC,r.achieved_at,r.player_id LIMIT ? OFFSET ?`,[...args,roadPageSize,offset]),
    query(`SELECT r.distance,p.state,1+(SELECT COUNT(*) FROM ${table} a
      WHERE ${weekly?'a.week_start=r.week_start AND ':''}(a.distance>r.distance OR (a.distance=r.distance AND
       (a.achieved_at<r.achieved_at OR (a.achieved_at=r.achieved_at AND a.player_id<r.player_id))))) AS place
     FROM ${table} r JOIN petrashka_players p ON p.id=r.player_id WHERE r.player_id=?${weekly?' AND r.week_start=?':''}`,[id,...args]),
   ]);
   return {page,pages,entries:rows.map((row,i)=>roadEntry(row,offset+i+1,row.player_id===id)),
    own:own[0]?roadEntry(own[0],Number(own[0].place),true):null};
  },
  settleRoadWeeks(currentWeek){
   return transaction(function*(){
    const winners=yield [`SELECT week_start,player_id FROM (
     SELECT week_start,player_id,ROW_NUMBER() OVER (PARTITION BY week_start ORDER BY distance DESC,achieved_at,player_id) AS place
     FROM petrashka_road_weekly_records WHERE week_start<?
    ) AS ranked WHERE place=1 ORDER BY week_start`,currentWeek];
    for(const {week_start,player_id} of winners){
     const week=Number(week_start),messageId=roadWeeklyPrizePrefix+week;
     const [message]=yield [`INSERT INTO petrashka_game_messages(id,admin_id,text,created_at)
      VALUES(?,?,?,?) ON CONFLICT(id) DO NOTHING RETURNING id`,messageId,'road',roadWeeklyPrizeText,nextRoadWeek(week)];
     if(!message)continue;
     const [player]=yield [readPlayer+(sqlite?'':' FOR UPDATE'),player_id];
     const state=JSON.parse(player.state);
     const balance=addMoney(state.economy.balance,roadWeeklyPrize);
     if(!isMoneyAmount(balance))throw new Error('Weekly road prize balance overflow');
     state.economy.balance=balance;
     yield [writeState,JSON.stringify(state),player_id];
     yield ['INSERT INTO petrashka_game_message_receipts(message_id,player_id) VALUES(?,?)',messageId,player_id];
    }
    if(winners.length)yield ['DELETE FROM petrashka_road_weekly_records WHERE week_start<?',currentWeek];
   });
  },
  async players(search,page,since){
   const like='%'+search.toLowerCase().replace(/[!%_]/g,char=>'!'+char)+'%';
   const match=`id LIKE ? ESCAPE '!' OR ${sqlite?'petrashka_fold':'LOWER'}(display_name) LIKE ? ESCAPE '!'`;
   const [summary,matching]=await Promise.all([
    query('SELECT COUNT(*) AS total, SUM(CASE WHEN last_seen_at>=? THEN 1 ELSE 0 END) AS active FROM petrashka_players',[since]),
    query(`SELECT COUNT(*) AS matches FROM petrashka_players WHERE ${match}`,[like,like]),
   ]);
   const pages=Math.max(1,Math.ceil(Number(matching[0].matches)/pageSize));
   page=Math.min(page,pages);
   const players=await query(`SELECT id, state, display_name, last_seen_at FROM petrashka_players
    WHERE ${match} ORDER BY last_seen_at DESC,id LIMIT ? OFFSET ?`,[like,like,pageSize,(page-1)*pageSize]);
   return {players,page,pages,total:Number(summary[0].total),active:Number(summary[0].active)};
  },
  async journal(page){
   const [count]=await query('SELECT COUNT(*) AS total FROM petrashka_admin_actions',[]);
   const pages=Math.max(1,Math.ceil(Number(count.total)/pageSize));
   page=Math.min(page,pages);
   const entries=await query(`SELECT a.admin_id, a.operation_id, a.player_id, a.at, a.details, p.display_name
     FROM petrashka_admin_actions a LEFT JOIN petrashka_players p ON p.id=a.player_id
     ORDER BY a.at DESC,a.admin_id,a.operation_id LIMIT ? OFFSET ?`,[pageSize,(page-1)*pageSize]);
   return {page,pages,entries:entries.map(row=>({id:row.operation_id,adminId:row.admin_id,playerId:row.player_id,
    name:row.display_name,at:Number(row.at),...JSON.parse(row.details)}))};
  },
 };
}

function postgresParams(sql){
 let index=0;
 return sql.replace(/\?/g,()=>`$${++index}`);
}

async function openPostgres(url){
 const pool=new pg.Pool({connectionString:url});
 try{
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   await client.query('SELECT pg_advisory_xact_lock(641150389)');
   await client.query(tables);
   const {rows:columns}=await client.query(`SELECT column_name FROM information_schema.columns
    WHERE table_schema=current_schema() AND table_name='petrashka_players'`);
   await client.query(`ALTER TABLE petrashka_players ADD COLUMN IF NOT EXISTS display_name TEXT NOT NULL DEFAULT '';
    ALTER TABLE petrashka_players ADD COLUMN IF NOT EXISTS last_seen_at BIGINT NOT NULL DEFAULT 0;`);
   if(!columns.some(column=>column.column_name==='last_seen_at'))await client.query(`UPDATE petrashka_players SET last_seen_at=COALESCE((state::jsonb->>'updated')::bigint,0) WHERE state<>''`);
   if(!columns.some(column=>column.column_name==='character_name_key')){
    await client.query('ALTER TABLE petrashka_players ADD COLUMN character_name_key TEXT');
    const {rows}=await client.query(allPlayers);
    for(const {id,key} of existingCharacterNames(rows)){
     await client.query(postgresParams(claimCharacterName),[key,id]);
    }
   }
   await client.query(characterNameIndex);
   await client.query(indexes);
   await client.query('COMMIT');
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 }catch(error){await pool.end();throw error;}

 const query=async(sql,args)=>(await pool.query(postgresParams(sql),args)).rows;
 const lockWorld='SELECT pg_advisory_xact_lock(641150390)';
 const transaction=async steps=>{
  const client=await pool.connect();
  try{
   await client.query('BEGIN');
   await client.query(lockWorld);
   const operations=steps();
   let step=operations.next();
   while(!step.done){
    const [sql,...args]=step.value;
    step=operations.next((await client.query(postgresParams(sql),args)).rows);
   }
   await client.query('COMMIT');
   return step.value;
  }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
 };
 const world=worldStore(transaction,' FOR UPDATE OF p');
 const notifications=notificationStore(transaction);
 return playerQueries(query,
  async(id,change,{activeAt=0,action,existingOnly=false,roadClock}={})=>{
   const client=await pool.connect();
   const run=(sql,...args)=>client.query(postgresParams(sql),args);
   try{
    await client.query('BEGIN');
    // Close the weekly ranking under the same lock used to save a finished run.
    if(roadClock)await client.query(lockWorld);
    if(action){
     // Serialize retries by one administrator before locking the target profile.
     await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[action.adminId,action.id]);
    }
    // Take the limits lock first so a bulk change cannot race a player write.
    const [{limits}]=(await run(readStatLimits+' FOR SHARE')).rows;
    if(!action&&!existingOnly)await run(addPlayer,id);
    const row=(await run(readPlayer+' FOR UPDATE',id)).rows[0];
    if(!row||existingOnly&&!row.state){await client.query('COMMIT');return null;}
    if(action&&alreadyApplied(action,row,(await run(readAction,action.adminId,action.id)).rows[0])){
     await client.query('COMMIT');return row.state?JSON.parse(row.state):null;
    }
    const {state,events,details,nameKey,roadRecord}=change(row.state,row.character_name_key,decodeStatLimits(limits));
    if(nameKey){
     try{await run(claimCharacterName,nameKey,id);}
     catch(error){if(error.code==='23505'&&error.constraint===nameIndex)throw nameConflict();throw error;}
    }
    await run(writePlayer,JSON.stringify(state),activeAt,activeAt,id);
    if(roadRecord)await run(writeRoadRecord,id,roadRecord.distance,roadRecord.at);
    if(roadRecord&&roadClock)await run(writeWeeklyRoadRecord,...weeklyRecordArgs(id,roadRecord.distance,roadClock()));
    for(const {key,...event} of events)await run(logMedical,id,key,JSON.stringify(event));
    if(action)await run(logAction,action.adminId,action.id,id,action.at,action.request,JSON.stringify(details));
    await client.query('COMMIT');
    return state;
   }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  },async(action,change)=>{
   const client=await pool.connect();
   const run=(sql,...args)=>client.query(postgresParams(sql),args);
   try{
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[action.adminId,action.id]);
    const previous=(await run(readAction,action.adminId,action.id)).rows[0];
    if(alreadyApplied(action,{id:'*'},previous)){
     await client.query('COMMIT');return JSON.parse(previous.details);
    }
    const adjustment=limitAdjustment(action,(await run(readStatLimits+' FOR UPDATE')).rows[0]);
    let total;
    if(adjustment.changed){
     const {rows}=await client.query(allPlayers+' FOR UPDATE');
     for(const row of rows){
      if(!row.state)continue;
      const {state,events}=change(row.state,adjustment.previous,adjustment.limits);
      await run(writeState,JSON.stringify(state),row.id);
      for(const {key,...event} of events)await run(logMedical,row.id,key,JSON.stringify(event));
     }
     total=rows.length;
     await run(writeStatLimits,JSON.stringify(adjustment.limits));
    }else{
     const [count]=(await run('SELECT COUNT(*) AS total FROM petrashka_players')).rows;
     total=Number(count.total);
    }
    const result=bulkDetails(adjustment,total);
    await run(logAction,action.adminId,action.id,'*',action.at,action.request,JSON.stringify(result));
    await client.query('COMMIT');
    return result;
   }catch(error){await client.query('ROLLBACK');throw error;}finally{client.release();}
  },()=>pool.end(),world,notifications,transaction);
}

export async function openGameStore(path,url){
 if(url)return openPostgres(url);
 if(path!==':memory:')mkdirSync(dirname(path),{recursive:true});
 const db=new DatabaseSync(path);
 try{
  db.exec('PRAGMA busy_timeout=5000; PRAGMA journal_mode=WAL; BEGIN IMMEDIATE;'+tables);
  const columns=db.prepare('PRAGMA table_info(petrashka_players)').all();
  if(!columns.some(column=>column.name==='display_name'))db.exec("ALTER TABLE petrashka_players ADD COLUMN display_name TEXT NOT NULL DEFAULT ''");
  if(!columns.some(column=>column.name==='last_seen_at'))db.exec(`
   ALTER TABLE petrashka_players ADD COLUMN last_seen_at BIGINT NOT NULL DEFAULT 0;
   UPDATE petrashka_players SET last_seen_at=COALESCE(CAST(json_extract(state,'$.updated') AS INTEGER),0) WHERE json_valid(state)`);
  if(!columns.some(column=>column.name==='character_name_key')){
   db.exec('ALTER TABLE petrashka_players ADD COLUMN character_name_key TEXT');
   const claim=db.prepare(claimCharacterName);
   for(const {id,key} of existingCharacterNames(db.prepare(allPlayers).all()))claim.run(key,id);
  }
  db.exec(characterNameIndex);
  db.exec(indexes+'; COMMIT');
 }catch(error){db.close();throw error;}
 const read=db.prepare(readPlayer),add=db.prepare(addPlayer),write=db.prepare(writePlayer),log=db.prepare(logMedical);
 const readLimits=db.prepare(readStatLimits),writeLimits=db.prepare(writeStatLimits);
 const audit=db.prepare(readAction),logAdmin=db.prepare(logAction);
 const claimName=db.prepare(claimCharacterName);
 const saveRoadRecord=db.prepare(writeRoadRecord);
 const saveWeeklyRoadRecord=db.prepare(writeWeeklyRoadRecord);
 db.function('petrashka_fold',{deterministic:true},value=>value.toLowerCase());

 const query=(sql,args)=>db.prepare(sql).all(...args);
 const transaction=steps=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   const operations=steps();
   let step=operations.next();
   while(!step.done){
    const [sql,...args]=step.value;
    step=operations.next(query(sql,args));
   }
   db.exec('COMMIT');
   return step.value;
  }catch(error){db.exec('ROLLBACK');throw error;}
 };
 const world=worldStore(transaction);
 const notifications=notificationStore(transaction);
 return playerQueries(query,(id,change,{activeAt=0,action,existingOnly=false,roadClock}={})=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   if(!action&&!existingOnly)add.run(id);
   const row=read.get(id);
   if(!row||existingOnly&&!row.state){db.exec('COMMIT');return null;}
   if(action&&alreadyApplied(action,row,audit.get(action.adminId,action.id))){
    db.exec('COMMIT');return row.state?JSON.parse(row.state):null;
   }
   const {state,events,details,nameKey,roadRecord}=change(row.state,row.character_name_key,decodeStatLimits(readLimits.get().limits));
   if(nameKey){
    try{claimName.run(nameKey,id);}
    catch(error){if(error.errcode===2067)throw nameConflict();throw error;}
   }
   write.run(JSON.stringify(state),activeAt,activeAt,id);
   if(roadRecord)saveRoadRecord.run(id,roadRecord.distance,roadRecord.at);
   if(roadRecord&&roadClock)saveWeeklyRoadRecord.run(...weeklyRecordArgs(id,roadRecord.distance,roadClock()));
   for(const {key,...event} of events)log.run(id,key,JSON.stringify(event));
   if(action)logAdmin.run(action.adminId,action.id,id,action.at,action.request,JSON.stringify(details));
   db.exec('COMMIT');
   return state;
  }catch(error){db.exec('ROLLBACK');throw error;}
 },(action,change)=>{
  db.exec('BEGIN IMMEDIATE');
  try{
   const previous=audit.get(action.adminId,action.id);
   if(alreadyApplied(action,{id:'*'},previous)){
    db.exec('COMMIT');return JSON.parse(previous.details);
   }
   const adjustment=limitAdjustment(action,readLimits.get());
   let total;
   if(adjustment.changed){
    const rows=db.prepare(allPlayers).all();
    const save=db.prepare(writeState);
    for(const row of rows){
     if(!row.state)continue;
     const {state,events}=change(row.state,adjustment.previous,adjustment.limits);
     save.run(JSON.stringify(state),row.id);
     for(const {key,...event} of events)log.run(row.id,key,JSON.stringify(event));
    }
    total=rows.length;
    writeLimits.run(JSON.stringify(adjustment.limits));
   }else{
    total=db.prepare('SELECT COUNT(*) AS total FROM petrashka_players').get().total;
   }
   const result=bulkDetails(adjustment,total);
   logAdmin.run(action.adminId,action.id,'*',action.at,action.request,JSON.stringify(result));
   db.exec('COMMIT');
   return result;
  }catch(error){db.exec('ROLLBACK');throw error;}
 },()=>db.close(),world,notifications,transaction,true);
}
