import test from 'node:test';
import assert from 'node:assert/strict';
import {getSoundContext,initializeSoundLifecycle,isSoundMuted,muteSound,playRangeShot,setSoundAppActive,soundEpoch,trackSoundSource} from './sound';

test('background events stop current audio, block new sounds and discard delayed playback',async()=>{
 const page=new EventTarget() as EventTarget&{hidden:boolean};
 page.hidden=false;
 const win=new EventTarget();
 const original={document:globalThis.document,window:globalThis.window,AudioContext:globalThis.AudioContext,fetch:globalThis.fetch};
 let resumes=0,suspends=0,created=0;
 class FakeContext {
  state='running';
  destination={};
  resume(){resumes++;this.state='running';return Promise.resolve();}
  suspend(){suspends++;this.state='suspended';return Promise.resolve();}
  decodeAudioData(){return Promise.resolve({});}
  createBufferSource(){created++;throw new Error('A cancelled sound must not create a source');}
 }
 Object.assign(globalThis,{document:page,window:win,AudioContext:FakeContext});
 const cleanup=initializeSoundLifecycle();
 try{
  assert.ok(getSoundContext());
  let stopped=0,disconnected=0;
  const source=Object.assign(new EventTarget(),{
   stop(){stopped++;},disconnect(){disconnected++;},
  }) as unknown as AudioBufferSourceNode;
  trackSoundSource(source);
  const epoch=soundEpoch();
  page.hidden=true;page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(stopped,1);assert.equal(disconnected,1);
  assert.ok(suspends>0);assert.ok(soundEpoch()>epoch);
  assert.equal(getSoundContext(),undefined);
  page.hidden=false;page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(isSoundMuted(),false);
  setSoundAppActive(false);
  assert.equal(getSoundContext(),undefined);
  // A page visibility event must not override Telegram's inactive state.
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(isSoundMuted(),true);
  setSoundAppActive(true);
  win.dispatchEvent(new Event('blur'));
  assert.equal(isSoundMuted(),true);
  win.dispatchEvent(new Event('focus'));
  assert.equal(isSoundMuted(),false);
  win.dispatchEvent(new Event('pagehide'));
  assert.equal(getSoundContext(),undefined);
  win.dispatchEvent(new Event('pageshow'));
  assert.ok(resumes>0);

  let finishDownload!:(value:Response)=>void;
  globalThis.fetch=()=>new Promise(resolve=>{finishDownload=resolve;});
  playRangeShot({} as AudioNode);
  setSoundAppActive(false);
  setSoundAppActive(true);
  finishDownload({ok:true,arrayBuffer:async()=>new ArrayBuffer(1)} as Response);
  for(let n=0;n<8;n++)await Promise.resolve();
  assert.equal(created,0);

  muteSound(true);
  page.dispatchEvent(new Event('visibilitychange'));
  assert.equal(isSoundMuted(),true);
  muteSound(false);
  assert.equal(isSoundMuted(),false);
 }finally{
  cleanup();
  Object.assign(globalThis,original);
 }
});
