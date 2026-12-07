import {Fragment,useState,type FormEvent} from 'react';
import {ErrorNotice} from './ErrorNotice';
import {TUTORIAL} from './balance';
import {furnitureCatalog,activities,locationIds,locationLabels,type FurnitureId} from './activities';
import {maxCharacterNameLength,parseCharacterName} from './characterName';
import {playerLevel,rubles} from './economy';
import type {Game} from './game';
import {ShopFurnitureArt} from './ShopFurnitureArt';
import {dogFoodPrice,dogReclaimPrice} from './dogSchedule';
import {DogArt} from './Dog';
import {formatDuration} from './duration';
import {GameIcon} from './GameIcon';
import {PixelIcon} from './PixelIcon';
import './shop.css';

const locationIcons={bathroom:'🛁',hallway:'🚪',hall:'🪴'};

interface Props {
 game: Game;
 onBuy: (id: FurnitureId) => Promise<boolean>;
 onAdoptDog: (name: string) => Promise<boolean>;
 onSurrenderDog: () => Promise<boolean>;
 onReclaimDog: () => Promise<boolean>;
 onBuyDogFood: () => void;
}

export function Shop({game,onBuy,onAdoptDog,onSurrenderDog,onReclaimDog,onBuyDogFood}:Props) {
 const [buying,setBuying]=useState<FurnitureId|null>(null);
 const [purchaseMessage,setPurchaseMessage]=useState('');
 const [purchaseError,setPurchaseError]=useState('');
 async function purchase(id:FurnitureId){
  if(buying)return;
  const item=furnitureCatalog.find(item=>item.id===id);
  if(!item)return;
  setBuying(id);setPurchaseMessage('');setPurchaseError('');
  try{
   const bought=await onBuy(id);
   if(bought)setPurchaseMessage(`Куплено: ${item.name}. Комната: ${locationLabels[item.location]}.`);
   else setPurchaseError('Не удалось купить предмет. Проверь соединение и попробуй ещё раз.');
  }catch{setPurchaseError('Не удалось купить предмет. Попробуй ещё раз.');}
  finally{setBuying(null);}
 }
 const [dogName,setDogName]=useState('');
 const [dogPending,setDogPending]=useState(false);
 const [confirmSurrender,setConfirmSurrender]=useState(false);
 const name=parseCharacterName(dogName);
 const level=playerLevel(game.economy.xp);
 const canShop=game.health>0&&game.tutorial>=TUTORIAL.done;
 const sheltered=game.dogCare?.sheltered===true;
 const canReclaim=game.economy.balance>=dogReclaimPrice;

 async function updateDog(action:()=>Promise<boolean>){
  if(!canShop||dogPending)return false;
  setDogPending(true);
  try{return await action();}
  finally{setDogPending(false);}
 }

 async function adopt(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  if(!name||game.dog||sheltered)return;
  if(await updateDog(()=>onAdoptDog(name)))setDogName('');
 }

 const petSection=<section className="shop-room" aria-labelledby="shop-pet-title">
  <h2 id="shop-pet-title" className="shop-section-heading"><span aria-hidden="true">🐾</span>Питомец</h2>
  <div className="furniture-catalog">
   <article className="dog-adoption">
    <DogArt preview/>
    <h3>{(game.dog||sheltered)&&game.dogCare?.name ? <bdi>{game.dogCare.name}</bdi> : 'Собака'}</h3>
    {game.dog ? <>
     <p>Собака дома</p>
     {confirmSurrender?<div className="dog-shelter-actions" role="group" aria-label="Подтверждение возврата">
      <p>Забрать собаку обратно можно за {rubles(dogReclaimPrice)}.</p>
      <button type="button" disabled={!canShop||dogPending} onClick={async()=>{if(await updateDog(onSurrenderDog))setConfirmSurrender(false);}}>Подтвердить возврат</button>
      <button type="button" disabled={dogPending} onClick={()=>setConfirmSurrender(false)}>Отмена</button>
     </div>:<button type="button" disabled={!canShop} onClick={()=>setConfirmSurrender(true)}>Сдать в приют</button>}
    </> : sheltered ? <>
     <p>Собака в приюте</p>
     <button type="button" disabled={!canShop||!canReclaim||dogPending} onClick={()=>void updateDog(onReclaimDog)}>Выкупить · {rubles(dogReclaimPrice)}</button>
    </> : <form onSubmit={adopt}>
     <label htmlFor="dog-name">Имя собаки</label>
     <input id="dog-name" type="text" value={dogName} onChange={event=>setDogName(event.target.value)} maxLength={maxCharacterNameLength} autoComplete="off" disabled={!canShop||dogPending} required/>
     <button type="submit" disabled={!name||!canShop||dogPending}>Приютить бесплатно</button>
    </form>}
   </article>
   {game.dog&&<article>
    <h3>Корм для собаки</h3>
    <p>Одна порция восстанавливает сытость до 100%. Через 48ч без еды сытость падает до нуля. Ещё через 24ч собаку заберут в приют.</p>
    <p>Порций дома: {game.dogFood??0}</p>
    <button type="button" disabled={!canShop||game.economy.balance<dogFoodPrice} onClick={onBuyDogFood}>Купить корм · {rubles(dogFoodPrice)}</button>
   </article>}
  </div>
 </section>;

 return <section className="shop-screen" aria-labelledby="shop-title">
  <h1 id="shop-title" className="shop-visually-hidden">Магазин</h1>
  {purchaseMessage&&<p className="shop-feedback" role="status">{purchaseMessage}</p>}
  <ErrorNotice message={purchaseError}/>
  {locationIds.map(location=><Fragment key={location}>
   <section className="shop-room" aria-labelledby={`shop-room-${location}`}>
    <h2 className="shop-section-heading" data-location={location} id={`shop-room-${location}`}>
     {location==='room'?<GameIcon name="room"/>:<span aria-hidden="true">{locationIcons[location]}</span>}
     {locationLabels[location]}
    </h2>
   <div className="furniture-catalog">{furnitureCatalog.filter(item=>item.location===location).map(item=>{
    const owned=Boolean(game.furniture[item.id]);
    const needsPet=item.id==='tray'&&!game.dog;
    const locked=level<item.level;
    const poor=game.economy.balance<item.price;
    const activity='art' in item ? null : activities[item.id];
    const label=owned ? '✓ Куплено'
     : needsPet ? 'Сначала приютите питомца'
     : locked ? `С уровня ${item.level} · ${rubles(item.price)}`
     : poor ? `Нужно ${rubles(item.price)}`
     : `Купить · ${rubles(item.price)}`;
    return <article key={item.id} data-owned={owned||undefined}>
     <ShopFurnitureArt kind={item.id}/>
     <h3>{item.name}</h3>
     {item.id==='hallSpeaker'&&<p>Случайный плейлист с плавными переходами. Нажми колонку в зале, чтобы включить или выключить музыку.</p>}
     {activity&&<p>{formatDuration(activity.minutes*60_000)} ·{' '}
      <span className="stat-inline" title="Энергия"><PixelIcon kind="energy"/>−{activity.energy}</span> ·{' '}
      <span className="stat-inline" title="Сытость"><PixelIcon kind="food"/>−{activity.food}</span> ·{' '}
      <span className="stat-inline" title="Гигиена"><PixelIcon kind="hygiene"/>−{activity.hygiene}</span> ·{' '}
      <span className="stat-inline" title="Настроение"><PixelIcon kind="mood"/>+{activity.mood}</span>
      {activity.fitness>0&&` · Физподготовка +${activity.fitness} XP`}
     </p>}
     <button type="button" disabled={!canShop||buying!==null||owned||needsPet||locked||poor} onClick={()=>void purchase(item.id)}>{buying===item.id?'Покупаем…':label}</button>
    </article>;
   })}</div>
   </section>
   {location==='room'&&petSection}
  </Fragment>)}
  <p className="muted">Физподготовка: {game.fitnessXP} XP. Первые 3 тренировки за день дают полный опыт, следующие — половину. Новый день начинается в 00:00 по Москве.</p>
 </section>;
}
