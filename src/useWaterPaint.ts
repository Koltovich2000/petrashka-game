import {useEffect,useRef,useState} from 'react';
import type {GameCommand} from './gameCommands';
import {activeHairPaint,hairPaintLife,surfacePaintLife,type HairPaint} from './waterPaint';
import type {WaterStain} from './WaterPaintContext';

export function useWaterPaint(saved: HairPaint | undefined, save: (command: GameCommand) => Promise<unknown>) {
 const [preview, setPreview] = useState<HairPaint>({});
 const [stains, setStains] = useState<WaterStain[]>([]);
 const [, refresh] = useState(0);
 const now = Date.now();
 const hair = {...activeHairPaint(saved, now)};
 for(const [cell,expires] of Object.entries(activeHairPaint(preview,now))){
  hair[Number(cell)]=Math.max(hair[Number(cell)]??0,expires);
 }
 const pending = useRef(new Map<number,number>());
 const timer = useRef<number>(undefined);
 const sending = useRef(false);
 const disposed = useRef(false);
 const saveRef = useRef(save);
 saveRef.current = save;

 function flush() {
  window.clearTimeout(timer.current);
  timer.current = undefined;
  if (disposed.current || sending.current || !pending.current.size) return;
  const now = Date.now();
  const batch = [...pending.current].filter(([,expires])=>expires>now);
  pending.current.clear();
  if(!batch.length)return;
  sending.current = true;
  function retry(){
   for(const [cell,expires] of batch)if(!pending.current.has(cell))pending.current.set(cell,expires);
  }
  void saveRef.current({kind:'rangeHairPaint',cells:batch.map(([cell])=>cell)}).then(result => {
   if(!result)retry();
  },retry).finally(() => {
   sending.current = false;
   if (!disposed.current && pending.current.size && timer.current === undefined) timer.current = window.setTimeout(flush, 1_000);
  });
 }

 function paintHair(cell: number) {
  const at = Date.now();
  setPreview(previous => ({...activeHairPaint(previous, at), [cell]:at + hairPaintLife}));
  pending.current.set(cell,at+hairPaintLife);
  if (timer.current === undefined) timer.current = window.setTimeout(flush, 700);
 }

 function paintSurface(layer: WaterStain['layer'], x: number, y: number) {
  const key = `${layer}:${Math.round(x / 4)}:${Math.round(y / 4)}`;
  setStains(previous => [...previous.filter(stain => stain.key !== key).slice(-35), {key,layer,x,y,expiresAt:Date.now() + surfacePaintLife}]);
 }

 const nextExpiry = Math.min(...Object.values(hair), ...stains.map(stain => stain.expiresAt));
 useEffect(() => {
  if (!Number.isFinite(nextExpiry)) return;
  const expire = () => {
   const at = Date.now();
   setStains(previous => previous.filter(stain => stain.expiresAt > at));
   setPreview(previous => activeHairPaint(previous, at));
   refresh(value => value + 1);
  };
  const timer = window.setTimeout(expire, Math.max(0,nextExpiry - Date.now()));
  return () => window.clearTimeout(timer);
 }, [nextExpiry]);

 useEffect(() => {
  disposed.current = false;
  return () => {
   disposed.current = true;
   window.clearTimeout(timer.current);
   timer.current = undefined;
  };
 }, []);

 return {value:{hair,stains},paintHair,paintSurface,flush};
}
