import {defaultStatLimits} from '../src/adminTypes.ts';
import {TUTORIAL} from '../src/balance.ts';
import {parseSave} from '../src/game.ts';
import {gameTime,pollGiftAmount,pollGiftPrefix,pollGiftText} from '../src/world.ts';
import {addMoney,isMoneyAmount} from '../src/money.ts';

export const worldTables=`
 CREATE TABLE IF NOT EXISTS petrashka_stat_limits (
  id INTEGER PRIMARY KEY CHECK(id=1), limits TEXT NOT NULL
 );
 INSERT INTO petrashka_stat_limits(id,limits) VALUES(1,'{}') ON CONFLICT(id) DO NOTHING;
 CREATE TABLE IF NOT EXISTS petrashka_game_messages (
  id TEXT PRIMARY KEY, admin_id TEXT NOT NULL, text TEXT NOT NULL, created_at BIGINT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS petrashka_game_message_receipts (
  message_id TEXT NOT NULL REFERENCES petrashka_game_messages(id), player_id TEXT NOT NULL,
  read_at BIGINT, PRIMARY KEY(message_id,player_id)
 );
 CREATE INDEX IF NOT EXISTS petrashka_game_messages_unread ON petrashka_game_message_receipts(player_id,read_at,message_id);
 CREATE TABLE IF NOT EXISTS petrashka_pauses (started_at BIGINT PRIMARY KEY, ends_at BIGINT);
 CREATE TABLE IF NOT EXISTS petrashka_polls (
  id TEXT PRIMARY KEY, question TEXT NOT NULL, options TEXT NOT NULL, started_at BIGINT NOT NULL, ends_at BIGINT NOT NULL
 );
 CREATE TABLE IF NOT EXISTS petrashka_poll_control (
  poll_id TEXT PRIMARY KEY REFERENCES petrashka_polls(id), pause_started_at BIGINT, closed_at BIGINT
 );
 CREATE TABLE IF NOT EXISTS petrashka_removed_polls (
  poll_id TEXT PRIMARY KEY REFERENCES petrashka_polls(id)
 );
 CREATE TABLE IF NOT EXISTS petrashka_votes (
  poll_id TEXT NOT NULL, player_id TEXT NOT NULL, choice INTEGER NOT NULL,
  PRIMARY KEY(poll_id,player_id)
 );
 CREATE TABLE IF NOT EXISTS petrashka_manual_votes (
  poll_id TEXT NOT NULL REFERENCES petrashka_polls(id), choice INTEGER NOT NULL,
  votes INTEGER NOT NULL, admin_id TEXT NOT NULL, updated_at BIGINT NOT NULL,
  PRIMARY KEY(poll_id,choice)
 );
 CREATE TABLE IF NOT EXISTS petrashka_poll_gifts (
  poll_id TEXT PRIMARY KEY REFERENCES petrashka_polls(id), admin_id TEXT NOT NULL, recipients INTEGER NOT NULL
 )`;

export const readStatLimits='SELECT limits FROM petrashka_stat_limits WHERE id=1';
export const decodeStatLimits=limits=>({...defaultStatLimits,...JSON.parse(limits)});

const lastPoll=`SELECT p.*, c.poll_id AS control_id, c.pause_started_at, c.closed_at, r.poll_id AS removed_id
 FROM petrashka_polls p LEFT JOIN petrashka_poll_control c ON c.poll_id=p.id
 LEFT JOIN petrashka_removed_polls r ON r.poll_id=p.id
 ORDER BY p.started_at DESC, CASE WHEN c.closed_at IS NULL THEN 0 ELSE 1 END, p.id DESC LIMIT 1`;
const activePause='SELECT started_at FROM petrashka_pauses WHERE ends_at IS NULL';
const countVotes='SELECT choice, COUNT(*) AS votes FROM petrashka_votes WHERE poll_id=? GROUP BY choice';
const matchingVoters='SELECT player_id FROM petrashka_votes WHERE poll_id=? AND choice=? AND player_id<>?';
const pollGift='SELECT recipients FROM petrashka_poll_gifts WHERE poll_id=?';
const readPauses='SELECT started_at,ends_at FROM petrashka_pauses ORDER BY started_at';

function pausePeriods(rows){
 return rows.map(row=>({start:Number(row.started_at),end:row.ends_at===null?null:Number(row.ends_at)}));
}

const deadline=poll=>Number(poll.closed_at??poll.ends_at);
const sharesPause=(poll,pause)=>Boolean(poll&&!poll.removed_id&&pause&&(poll.control_id
 ?poll.pause_started_at!==null&&Number(poll.pause_started_at)===Number(pause.started_at)
 :Number(poll.started_at)>=Number(pause.started_at)));

function* closePause(pause,at){
 yield ['UPDATE petrashka_pauses SET ends_at=? WHERE started_at=?',at,pause.started_at];
}

function* settleWorld(now){
 const [poll]=yield [lastPoll];
 let [pause]=yield [activePause];
 if(sharesPause(poll,pause)&&poll.closed_at==null&&deadline(poll)<=now){
  // A poll's wall-clock deadline releases its pause even if nobody was online then.
  yield* closePause(pause,deadline(poll));
  pause=undefined;
 }
 return {poll,pause};
}

function* insertMessage(id,adminId,text,now){
 const [latest]=yield ['SELECT MAX(created_at) AS latest FROM petrashka_game_messages'];
 const at=Math.max(now,Number(latest.latest??-1)+1);
 yield ['INSERT INTO petrashka_game_messages VALUES (?,?,?,?)',id,adminId,text,at];
}

export function worldStore(transaction,lockPlayers=''){
 return {
  snapshot(clock,playerId,admin=false){
   return transaction(function* (){
    const now=clock();
    const world=yield* settleWorld(now);
    const rows=yield [readPauses];
    const snapshot={now,pauses:pausePeriods(rows),poll:null};
    if(playerId&&!admin){
     const [message]=yield [`SELECT m.id,m.text,m.created_at FROM petrashka_game_messages m
      JOIN petrashka_game_message_receipts r ON r.message_id=m.id
      WHERE r.player_id=? AND r.read_at IS NULL ORDER BY m.created_at,m.id LIMIT 1`,playerId];
     if(message)snapshot.message={id:message.id,text:message.text,createdAt:Number(message.created_at)};
    }
    const poll=world.poll;
    if(!poll||poll.removed_id||!playerId)return snapshot;
    const options=JSON.parse(poll.options);
    const [vote]=yield ['SELECT choice FROM petrashka_votes WHERE poll_id=? AND player_id=?',poll.id,playerId];
    const endsAt=deadline(poll);
    const counts=options.map(()=>0);
    for(const row of yield [countVotes,poll.id])counts[row.choice]=Number(row.votes);
    const manualCounts=options.map(()=>0);
    for(const row of yield ['SELECT choice,votes FROM petrashka_manual_votes WHERE poll_id=?',poll.id]){
     manualCounts[row.choice]=Number(row.votes);
     counts[row.choice]+=Number(row.votes);
    }
    snapshot.poll={id:poll.id,question:poll.question,options,endsAt,choice:vote?.choice??null,
     counts:admin||vote||endsAt<=now?counts:null,totalVotes:counts.reduce((sum,value)=>sum+value,0),...(admin?{manualCounts}:{})};
    if(admin){
     const [sent]=yield [pollGift,poll.id];
     if(sent)snapshot.poll.gift={recipients:Number(sent.recipients),sent:true};
     else if(vote){
      const [matches]=yield [`SELECT COUNT(*) AS recipients FROM (${matchingVoters}) AS matching`,poll.id,vote.choice,playerId];
      snapshot.poll.gift={recipients:Number(matches.recipients),sent:false};
     }
    }
    return snapshot;
   });
  },
  async createMessage(adminId,id,text,clock){
   return transaction(function*(){
    const [same]=yield ['SELECT admin_id,text FROM petrashka_game_messages WHERE id=?',id];
    if(same)return same.admin_id===adminId&&same.text===text;
    yield* insertMessage(id,adminId,text,clock());
    yield [`INSERT INTO petrashka_game_message_receipts (message_id,player_id)
     SELECT ?,id FROM petrashka_players`,id];
    return true;
   });
  },
  async rewardPollVoters(adminId,id,clock){
   return transaction(function*(){
    const now=clock();
    const [sent]=yield [pollGift,id];
    if(sent)return;
    const {poll}=yield* settleWorld(now);
    if(!poll||poll.id!==id||poll.removed_id)return 'poll_unavailable';
    const [vote]=yield ['SELECT choice FROM petrashka_votes WHERE poll_id=? AND player_id=?',id,adminId];
    if(!vote)return 'poll_gift_vote_required';
    const voters=[id,vote.choice,adminId];
    yield [`INSERT INTO petrashka_players (id,state)
     SELECT player_id,'' FROM (${matchingVoters}) AS matching WHERE 1=1 ON CONFLICT(id) DO NOTHING`,...voters];
    const recipients=yield [`SELECT p.id,p.state FROM petrashka_players p
     JOIN (${matchingVoters}) AS matching ON matching.player_id=p.id ORDER BY p.id${lockPlayers}`,...voters];
    if(!recipients.length)return 'poll_gift_no_recipients';

    const gameAt=gameTime(now,pausePeriods(yield [readPauses]));
    const awarded=[];
    for(const {id:playerId,state:raw} of recipients){
     const loaded=raw?JSON.parse(raw):null;
     const state=loaded?.version===4?loaded:parseSave(raw,gameAt,true);
     // Keep the gift apart from the balance that the care tutorial resets at its end.
     const trained=state.introCompleted&&state.tutorial>=TUTORIAL.done;
     const balance=addMoney(trained?state.economy.balance:state.pendingPollGift??0,pollGiftAmount);
     if(!isMoneyAmount(balance)){
      throw Object.assign(new Error('Poll gift balance overflow'),{status:409,code:'balance_limit'});
     }
     if(trained)state.economy.balance=balance;
     else state.pendingPollGift=balance;
     awarded.push([playerId,JSON.stringify(state)]);
    }
    for(let i=0;i<awarded.length;i+=100){
     const batch=awarded.slice(i,i+100);
     yield [`WITH awarded(id,state) AS (VALUES ${batch.map(()=>'(CAST(? AS TEXT),CAST(? AS TEXT))').join(',')})
      UPDATE petrashka_players SET state=awarded.state FROM awarded WHERE petrashka_players.id=awarded.id`,...batch.flat()];
    }
    const messageId=pollGiftPrefix+id;
    yield* insertMessage(messageId,adminId,pollGiftText,now);
    yield [`INSERT INTO petrashka_game_message_receipts (message_id,player_id) SELECT ?,player_id FROM (${matchingVoters}) AS matching`,messageId,...voters];
    yield ['INSERT INTO petrashka_poll_gifts VALUES (?,?,?)',id,adminId,recipients.length];
   });
  },
  async readMessage(playerId,id,clock){
   return transaction(function*(){
    yield ['UPDATE petrashka_game_message_receipts SET read_at=? WHERE player_id=? AND message_id=? AND read_at IS NULL',clock(),playerId,id];
   });
  },
  async setPause(paused,clock){
   // The adapter locks world mutations before any read or write.
   return transaction(function* (){
    const now=clock();
    const {poll,pause:active}=yield* settleWorld(now);
    if(paused&&!active){
     const [last]=yield ['SELECT MAX(ends_at) AS latest FROM petrashka_pauses'];
     const start=Math.max(now,Number(last.latest)||0);
     yield ['INSERT INTO petrashka_pauses (started_at) VALUES (?) ON CONFLICT(started_at) DO UPDATE SET ends_at=NULL',start];
    }
    if(!paused&&active){
     const resumedAt=Math.max(now,Number(active.started_at));
     if(sharesPause(poll,active)&&deadline(poll)>resumedAt){
      yield [`INSERT INTO petrashka_poll_control (poll_id,pause_started_at,closed_at) VALUES (?,?,?)
       ON CONFLICT(poll_id) DO UPDATE SET closed_at=excluded.closed_at`,poll.id,active.started_at,resumedAt];
     }
     yield* closePause(active,resumedAt);
    }
   });
  },
  async createPoll(command,clock){
   return transaction(function* (){
    const now=clock();
    const {poll,pause}=yield* settleWorld(now);
    const options=JSON.stringify(command.options);
    const [same]=yield ['SELECT question,options,started_at,ends_at FROM petrashka_polls WHERE id=?',command.id];
    if(same){
     return same.question===command.question&&same.options===options&&Number(same.ends_at)-Number(same.started_at)===command.duration;
    }
    if(poll&&!poll.removed_id&&deadline(poll)>now)return false;
    // Keep the new poll ahead of a predecessor removed or closed in the same millisecond.
    const startedAt=Math.max(now,Number(poll?.started_at??-1)+1);
    yield ['INSERT INTO petrashka_polls VALUES (?,?,?,?,?)',command.id,command.question,options,startedAt,startedAt+command.duration];
    yield ['INSERT INTO petrashka_poll_control (poll_id,pause_started_at) VALUES (?,?)',command.id,pause?.started_at??null];
    return true;
   });
  },
  async setManualVotes(id,counts,adminId,clock){
   return transaction(function* (){
    const now=clock();
    const {poll}=yield* settleWorld(now);
    if(!poll||poll.id!==id||poll.removed_id||deadline(poll)<=now||
     !Array.isArray(counts)||counts.length!==JSON.parse(poll.options).length||
     counts.some(value=>!Number.isSafeInteger(value)||value<0||value>1_000_000))return false;
    for(let choice=0;choice<counts.length;choice++){
     yield [`INSERT INTO petrashka_manual_votes VALUES (?,?,?,?,?)
      ON CONFLICT(poll_id,choice) DO UPDATE SET votes=excluded.votes,admin_id=excluded.admin_id,updated_at=excluded.updated_at`,
      id,choice,counts[choice],adminId,now];
    }
    return true;
   });
  },
  async removePoll(id,clock){
   return transaction(function* (){
    yield* settleWorld(clock());
    // Keep the newest poll as the record of what was published, so deleting it cannot reveal an older result.
    yield [`INSERT INTO petrashka_removed_polls (poll_id) SELECT id FROM petrashka_polls WHERE id=?
     ON CONFLICT(poll_id) DO NOTHING`,id];
   });
  },
  async vote(playerId,pollId,choice,clock){
   return transaction(function* (){
    const now=clock();
    const {poll}=yield* settleWorld(now);
    if(!poll||poll.removed_id||poll.id!==pollId||deadline(poll)<=now||choice>=JSON.parse(poll.options).length)return false;
    yield ['INSERT INTO petrashka_votes VALUES (?,?,?) ON CONFLICT(poll_id,player_id) DO NOTHING',pollId,playerId,choice];
    return true;
   });
  },
 };
}
