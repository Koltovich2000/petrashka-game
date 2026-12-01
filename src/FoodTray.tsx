import {rubles} from './money';
import {useRef, useState, type CSSProperties, type PointerEvent} from 'react';
import {createPortal} from 'react-dom';
import {FOOD,TUTORIAL, type FoodId} from './balance';
import {foodReason, type Game} from './game';
import {PixelIcon} from './PixelIcon';
import bread from './assets/choices/bread.png';
import noodles from './assets/choices/noodles.png';
import burger from './assets/choices/burger.png';
import lunch from './assets/choices/lunch.png';
import restaurant from './assets/choices/restaurant.png';
import sandwich from './assets/choices/free.png';

const pictures:Record<FoodId,string>={bread,noodles,burger,lunch,restaurant,free:sandwich};
const foodEffects=[
 {stat:'food',label:'сытости'},
 {stat:'mood',label:'настроения'},
 {stat:'health',label:'здоровья'},
] as const;

type Drag = {id: FoodId; x: number; y: number};

function touchesMouth(button: HTMLButtonElement, x: number, y: number) {
 const mouth = button.closest('.photo-room')?.querySelector('.feed-mouth-target');
 const bounds = mouth?.getBoundingClientRect();
 return Boolean(bounds && Math.hypot(
  (x - bounds.left - bounds.width / 2) / (bounds.width / 2),
  (y - bounds.top - bounds.height / 2) / (bounds.height / 2),
 ) <= 1);
}

export function FoodPicture({id}: {id: FoodId}) {
 return <span className="food-picture" aria-hidden="true">
  <img src={pictures[id]} alt="" draggable={false}/>
 </span>;
}

export function FoodTray({game, onFeed}: {game: Game; onFeed: (id: FoodId) => void}) {
 const [drag, setDrag] = useState<Drag | null>(null);
 const pointer = useRef<number | null>(null);
 const foods = FOOD.filter(item => game.tutorial === 0 ? item.id === 'free'
  : game.tutorial === TUTORIAL.noodles ? item.id === 'noodles'
  : item.id !== 'free' || game.economy.balance < FOOD[0].price);

 function finish(event: PointerEvent<HTMLButtonElement>, id: FoodId) {
  if (pointer.current !== event.pointerId) return;
  pointer.current = null;
  setDrag(null);
  if (event.type === 'pointerup' && touchesMouth(event.currentTarget, event.clientX, event.clientY)) onFeed(id);
 }

 const draggedItem = drag && FOOD.find(item => item.id === drag.id);
 return <div className="scene-food scene-feeding" role="group" aria-label="Выбор еды. Перетащи еду к рту Петрашки">
  <div className="scene-food-grid" style={{'--food-rows':Math.ceil(foods.length/2)} as CSSProperties}>
   {foods.map(item => {
    const reason = foodReason(game, item.id);
    const price = item.id === 'free' ? '0 ₽' : rubles(game.tutorial === TUTORIAL.noodles ? TUTORIAL.noodlePrice : item.price);
    const effects = foodEffects.filter(({stat})=>item[stat]>0);
    const effectLabel = effects.map(({stat,label})=>`+${item[stat]} ${label}`).join(', ');
    return <button key={item.id} type="button" aria-label={`${item.name}, ${price}, ${effectLabel}`}
     title={reason || `${item.name}. ${item.description}`} disabled={Boolean(reason)}
     onClick={event => {if(event.detail===0)onFeed(item.id);}}
     onPointerDown={event => {
      if (event.button !== 0 || pointer.current !== null) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      pointer.current = event.pointerId;
      setDrag({id: item.id, x: event.clientX, y: event.clientY});
     }}
     onPointerMove={event => {
      if (pointer.current !== event.pointerId) return;
      if (touchesMouth(event.currentTarget,event.clientX,event.clientY)) {
       pointer.current=null;
       setDrag(null);
       onFeed(item.id);
       return;
      }
      setDrag({id: item.id, x: event.clientX, y: event.clientY});
     }}
     onPointerUp={event => finish(event, item.id)}
     onPointerCancel={event => finish(event, item.id)}
     onLostPointerCapture={event => finish(event, item.id)}>
     <FoodPicture id={item.id}/>
     <strong>{price}</strong>
     <small className="food-effects" aria-hidden="true">
      {effects.map(({stat})=><span key={stat}>+{item[stat]}<PixelIcon kind={stat}/></span>)}
     </small>
    </button>;
   })}
  </div>
  {drag && draggedItem && createPortal(
   <span className="food-drag"
    aria-hidden="true" style={{left: drag.x, top: drag.y}}><FoodPicture id={draggedItem.id}/></span>, document.body,
  )}
 </div>;
}
