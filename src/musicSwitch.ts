export const musicSwitchSeconds=.65;

export function rampMusicGain(gain:AudioParam,target:number,at:number){
 if(typeof gain.cancelAndHoldAtTime==='function')gain.cancelAndHoldAtTime(at);
 else{
  const current=gain.value;
  gain.cancelScheduledValues(at);
  gain.setValueAtTime(current,at);
 }
 gain.linearRampToValueAtTime(target,at+musicSwitchSeconds);
}
