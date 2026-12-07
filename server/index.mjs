import {createServer} from 'node:http';
import {createReadStream} from 'node:fs';
import {stat} from 'node:fs/promises';
import {extname, resolve, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {verifyTelegramProfile} from './telegram-auth.mjs';
import {createGiftsApi} from './gifts-api.mjs';
import {createGameApi} from './game-api.mjs';
import {issueGameSession} from './game-session.mjs';
import {createAdminApi} from './admin-api.mjs';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
const types = {
 '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
 '.css':'text/css; charset=utf-8', '.png':'image/png', '.jpg':'image/jpeg',
 '.webp':'image/webp', '.svg':'image/svg+xml', '.wav':'audio/wav', '.mp3':'audio/mpeg', '.m4a':'audio/mp4',
 '.woff2':'font/woff2', '.ico':'image/x-icon', '.json':'application/json',
};

function json(res, status, data) {
 res.writeHead(status, {'Content-Type':'application/json', 'Cache-Control':'no-store'});
 res.end(JSON.stringify(data));
}

export function createAppServer({
 botToken = process.env.TELEGRAM_BOT_TOKEN,
 adminIds = process.env.TELEGRAM_ADMIN_IDS ?? '',
 gifts:giftOptions,
 game:gameOptions,
} = {}) {
 const admins = new Set(adminIds.split(',').map(id => id.trim()).filter(id => /^[1-9]\d*$/.test(id)));
 const game = createGameApi({botToken,admins,...gameOptions});
 const gifts = createGiftsApi({botToken,...giftOptions,hospital:game.hospitalPayments,notifications:game.notifications,announceGift:game.announceGift});
 const admin = createAdminApi({botToken,admins,game,gifts});
 const server = createServer(async (req,res) => {
  res.setHeader('X-Content-Type-Options','nosniff');
  let path, url;
  try {
   url = new URL(req.url,'http://localhost');
   path = decodeURIComponent(url.pathname);
  } catch {return json(res,400,{error:'invalid_path'});}

  if(path==='/api/config'&&req.method==='GET'){
   const id=Number(process.env.TADS_BANNER_WIDGET_ID);
   return json(res,200,{tadsWidgetId:Number.isSafeInteger(id)&&id>0?id:null});
  }
  if (path === '/healthz' && req.method === 'GET') return json(res,200,{ok:true});
  if (path === '/api/game') return game.handle(req,res);
  if (path === '/api/hospital/ad-reward') return game.hospitalAdReward(req,res,url.searchParams);
  if (path.startsWith('/api/admin/')) return admin(req,res,path,url.searchParams);
  if (path === '/api/telegram/auth') {
   if (req.method !== 'POST') {
    res.setHeader('Allow','POST');
    return json(res,405,{error:'method_not_allowed'});
   }
   if (req.headers['content-type']?.split(';')[0] !== 'application/json') return json(res,415,{error:'expected_json'});
   if (!botToken) return json(res,503,{error:'telegram_auth_not_configured'});
   let size = 0;
   const chunks = [];
   try {
    for await (const chunk of req.iterator({destroyOnReturn:false})) {
     size += chunk.length;
     if (size > 16_384) {
      res.setHeader('Connection','close');
      return json(res,413,{error:'payload_too_large'});
     }
     chunks.push(chunk);
    }
    const {initData} = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const user = verifyTelegramProfile(initData,botToken);
    if (!user) return json(res,401,{error:'invalid_or_expired_init_data'});
    await game.rememberProfile(user).catch(error=>console.error('Player profile update failed',error.code??error.name));
    return json(res,200,{user:{id:user.id,isAdmin:admins.has(user.id),gameToken:issueGameSession(user.id,botToken)}});
   } catch {
    return json(res,400,{error:'invalid_json'});
   }
  }

  const giftRequest = gifts.handle(req,res,path,url.searchParams);
  if (giftRequest) return giftRequest;
  if (path === '/api' || path.startsWith('/api/')) return json(res,404,{error:'not_found'});
  if (req.method !== 'GET' && req.method !== 'HEAD') {
   res.setHeader('Allow','GET, HEAD');
   return json(res,405,{error:'method_not_allowed'});
  }
  const file = resolve(dist, '.' + (path === '/' ? '/index.html' : path));
  if (!file.startsWith(resolve(dist)+sep) || path.includes('\0') || path.includes('\\')) return json(res,404,{error:'not_found'});
  const info = await stat(file).catch(()=>null);
  if (!info?.isFile()) return json(res,404,{error:'not_found'});
  const headers={
   'Content-Type':types[extname(file)] ?? 'application/octet-stream',
   'Content-Length':info.size,
   'Cache-Control':extname(file)==='.html'?'no-cache':'public, max-age=3600',
  };
  let start=0,end=info.size-1,status=200;
  if(headers['Content-Type'].startsWith('audio/')){
   headers['Accept-Ranges']='bytes';
   if(req.headers.range){
    const match=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    const suffix=match&&match[1]==='';
    start=match?(suffix?Math.max(0,info.size-Number(match[2])):Number(match[1])):NaN;
    end=match&&!suffix&&match[2]!==''?Math.min(info.size-1,Number(match[2])):info.size-1;
    if(!match||!match[1]&&!match[2]||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||
     suffix&&Number(match[2])<=0||start>end||start>=info.size){
     res.writeHead(416,{'Content-Range':`bytes */${info.size}`,'Accept-Ranges':'bytes','Content-Length':0});
     return res.end();
    }
    status=206;
    headers['Content-Range']=`bytes ${start}-${end}/${info.size}`;
    headers['Content-Length']=end-start+1;
   }
  }
  res.writeHead(status,headers);
  if (req.method === 'HEAD') return res.end();
  createReadStream(file,{start,end:Math.max(start,end)}).on('error',()=>res.destroy()).pipe(res);
 });
 server.once('listening',()=>{void game.logStorage();game.notifications.start();game.startWeeklyRoad();});
 server.on('close',() => {gifts.close();game.close();});
 return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const index = await stat(resolve(dist,'index.html')).catch(()=>null);
 if (!index?.isFile()) {
  console.error('Missing dist/index.html. Run npm run build before npm start.');
  process.exitCode = 1;
 } else {
  const port = Number(process.env.PORT || 3000);
  createAppServer().listen(port,'0.0.0.0',()=>console.log(`Petrashka listening on ${port}`));
 }
}
