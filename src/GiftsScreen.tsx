import {useEffect,useLayoutEffect,useRef,useState} from 'react';
import {GiftArtwork,premiumGiftPrice} from './GiftArtwork';
import {ErrorNotice} from './ErrorNotice';
import {PastelIcon} from './PastelIcon';
import {starPaymentsAvailable,starPaymentRequest,onTelegramLifecycle,openStarInvoice} from './telegram';
import {maxGiftWishLength} from './giftWish';
import './gifts.css';

type GiftItem = {id:string; name:string; icon:string; price:number; currency:'XTR'};
type Gift = GiftItem & {sender:string; receivedAt:number; wish?:string; priceRank?:number|null};
type GiftPage = {gifts:Gift[]; page:number; pages:number; total:number};
type Catalog = {catalog:GiftItem[]; paymentsEnabled:boolean};
type Modal = {kind:'details'; gift:Gift} | {kind:'catalog'} | {kind:'confirm'; gift:GiftItem};
const numbers = new Intl.NumberFormat('ru-RU');
const dates = new Intl.DateTimeFormat('ru-RU',{dateStyle:'long',timeStyle:'short'});
const pageSize = 15;

function Stars({price}:{price:number}) {
 return <span className="gifts-stars" aria-label={numbers.format(price) + ' Telegram Stars'}>
  <span aria-hidden="true">★</span> {numbers.format(price)}
 </span>;
}

export function GiftsScreen({active}:{active:boolean}) {
 const [page,setPage] = useState(1);
 const [wall,setWall] = useState<GiftPage|null>(null);
 const [wallError,setWallError] = useState(false);
 const [refresh,setRefresh] = useState(0);
 const [modal,setModal] = useState<Modal|null>(null);
 const [catalog,setCatalog] = useState<Catalog|null>(null);
 const [catalogError,setCatalogError] = useState(false);
 const [anonymous,setAnonymous] = useState(false);
 const [wish,setWish] = useState('');
 const [paying,setPaying] = useState(false);
 const paymentInProgress = useRef(false);
 const [pendingInvoice,setPendingInvoice] = useState<string|null>(null);
 const [notice,setNotice] = useState('');
 const [paymentError,setPaymentError] = useState('');
 const dialog = useRef<HTMLDialogElement>(null);
 const catalogRequest = useRef<AbortController|null>(null);
 const catalogScroll = useRef(0);

 useEffect(() => {
  if (!active) return;
  let request:AbortController|undefined;
  async function load() {
   if (document.hidden || request) return;
   const controller = new AbortController();
   request = controller;
   const timeout = window.setTimeout(() => controller.abort(),10_000);
   try {
    const response = await fetch('/api/gifts?page=' + page,{signal:controller.signal});
    if (!response.ok) throw new Error();
    const next:GiftPage = await response.json();
    if (controller.signal.aborted) return;
    setWall(next);
    setWallError(false);
    if (next.page !== page) setPage(next.page);
   } catch {
    if (!controller.signal.aborted) setWallError(true);
   } finally {
    if (controller.signal.aborted && request === controller) setWallError(true);
    window.clearTimeout(timeout);
    if (request === controller) request = undefined;
   }
  }
  const visibilityChanged = () => {if (!document.hidden) void load();};
  void load();
  const interval = window.setInterval(load,5000);
  document.addEventListener('visibilitychange',visibilityChanged);
  const unsubscribe = onTelegramLifecycle(visibilityChanged,() => {});
  return () => {
   const controller = request;
   request = undefined;
   controller?.abort();
   window.clearInterval(interval);
   document.removeEventListener('visibilitychange',visibilityChanged);
   unsubscribe?.();
  };
 },[active,page,refresh]);

 useEffect(() => {
  const element = dialog.current;
  if (active && modal && element && !element.open) element.showModal();
  if ((!active || !modal) && element?.open) element.close();
 },[active,modal]);

 useLayoutEffect(() => {
  if(dialog.current)dialog.current.scrollTop=modal?.kind==='catalog'?catalogScroll.current:0;
 },[modal?.kind]);

 useEffect(() => {
  if (active) return;
  setModal(null);
  catalogRequest.current?.abort();
 },[active]);

 async function openCatalog() {
  catalogScroll.current=0;
  setModal({kind:'catalog'});
  setAnonymous(false);
  setWish('');
  setNotice('');
  setPaymentError('');
  setCatalogError(false);
  catalogRequest.current?.abort();
  const controller = new AbortController();
  catalogRequest.current = controller;
  const timeout = window.setTimeout(() => controller.abort(),10_000);
  try {
   const response = await fetch('/api/gifts/catalog',{signal:controller.signal});
   if (!response.ok) throw new Error();
   const next:Catalog = await response.json();
   if (!controller.signal.aborted) setCatalog(next);
  } catch {
   if (catalogRequest.current === controller) setCatalogError(true);
  } finally {
   window.clearTimeout(timeout);
  }
 }

 async function checkPayment(id:string, attempts:number) {
  setNotice('Проверяем подтверждение Telegram…');
  for (let attempt = 0; attempt < attempts; attempt++) {
   const payment = await starPaymentRequest<{status:string}>('/api/gifts/status',{id});
   if (payment.status === 'paid' || payment.status === 'refunded') {
    setPendingInvoice(null);
    setNotice(payment.status === 'paid' ? 'Подарок появился на стенде.' : 'Платёж возвращён.');
    setRefresh(value => value + 1);
    return;
   }
   if (attempt + 1 < attempts) await new Promise<void>(done => window.setTimeout(done,1500));
  }
  setNotice('Telegram пока не подтвердил оплату. Если звёзды списались, проверьте статус этого платежа.');
 }

 async function recheckPayment() {
  if (!pendingInvoice || paymentInProgress.current) return;
  paymentInProgress.current = true;
  setPaying(true);
  setPaymentError('');
  try {
   await checkPayment(pendingInvoice,1);
  } catch (error) {
   setNotice('');
   setPaymentError(error instanceof Error ? error.message : 'Не удалось проверить платёж.');
  } finally {
   setPaying(false);
   paymentInProgress.current = false;
  }
 }

 async function pay(gift:GiftItem) {
  if (paymentInProgress.current || !catalog?.paymentsEnabled || !starPaymentsAvailable()) return;
  paymentInProgress.current = true;
  setPaying(true);
  setNotice('');
  setPaymentError('');
  try {
   const {id,url} = await starPaymentRequest<{id:string;url:string}>('/api/gifts/invoice',{giftId:gift.id,anonymous,wish:wish.trim()});
   const status = await openStarInvoice(url);
   if (status === 'cancelled') {setNotice('Оплата отменена.');return;}
   if (status === 'failed') {setPaymentError('Оплата не прошла. Попробуйте ещё раз.');return;}
   setModal(null);
   setPendingInvoice(id);
   await checkPayment(id,status === 'unconfirmed' ? 1 : 8);
  } catch (error) {
   setNotice('');
   setPaymentError(error instanceof Error ? error.message : 'Не удалось открыть оплату.');
  } finally {
   setPaying(false);
   paymentInProgress.current = false;
  }
 }

 const unavailable = !starPaymentsAvailable() ? 'Подарки можно отправлять в приложении Telegram.'
  : !catalog?.paymentsEnabled ? 'Оплата пока недоступна.' : '';
 const changingPage = Boolean(wall && wall.page !== page);
 return <section className="gifts-screen" aria-labelledby="gifts-title">
  <div className="gifts-header">
   <h1 id="gifts-title"><PastelIcon name="gifts"/>Подарки</h1>
   <button type="button" className="gold-button gifts-send" onClick={openCatalog} disabled={paying}><PastelIcon name="gifts"/>Подарить</button>
  </div>
  {!modal && (notice || pendingInvoice) && <div className="gifts-notice">
   {notice && <span role="status">{notice}</span>}
   {pendingInvoice && <button type="button" disabled={paying} onClick={() => void recheckPayment()}>Проверить оплату</button>}
  </div>}
  {!modal&&<ErrorNotice message={paymentError}/>}
  {!modal&&!paymentError&&wallError&&<ErrorNotice message="Стенд временно недоступен."
   retryLabel="Обновить" onRetry={()=>setRefresh(value=>value+1)}/>}
  <div className="gifts-wall" aria-label="Общий стенд подарков" aria-busy={(!wall || changingPage) && !wallError}>
   <div className="gifts-shelves">
    {Array.from({length:pageSize},(_,index) => {
     const gift = wall?.gifts[index];
     const place = gift?.priceRank===undefined&&(wall?.page??1)===1 ? index+1 : gift?.priceRank;
     const rank = place ? ['gold','silver','bronze'][place-1] : undefined;
     return <div className="gifts-slot" key={gift?.id ?? 'empty-' + index}>
      {gift && <button type="button" className="gifts-tile" data-rank={rank} onClick={() => setModal({kind:'details',gift})}>
       <GiftArtwork icon={gift.icon} price={gift.price}/>
       <span className="gifts-plaque">
        <strong>{gift.name}</strong>
        <span className="gifts-sender" dir="auto">{gift.sender}</span>
        <Stars price={gift.price}/>
       </span>
      </button>}
     </div>;
    })}
   </div>
   {wall?.total === 0 && <p className="gifts-empty">Здесь появятся подарки от зрителей</p>}
   {!wall && !wallError && <p className="gifts-empty" role="status">Загружаем стенд…</p>}
  </div>
  {wall && wall.pages > 1 && <nav className="gifts-pages" aria-label="Страницы подарков">
   <button type="button" aria-label="Предыдущая страница" disabled={changingPage || page <= 1} onClick={() => setPage(page - 1)}>←</button>
   <span aria-live="polite">{wall.page} / {wall.pages}</span>
   <button type="button" aria-label="Следующая страница" disabled={changingPage || page >= wall.pages} onClick={() => setPage(page + 1)}>→</button>
  </nav>}
  <dialog ref={dialog} className="gifts-dialog" data-kind={modal?.kind} aria-labelledby="gift-dialog-title"
   onClose={() => {if (!dialog.current?.open) setModal(null);}}
   onCancel={event => {if (paying) event.preventDefault();}}
   onClick={event => {if (event.target === dialog.current && !paying) setModal(null);}}>
   {modal && <div className="gifts-dialog-content">
    {modal.kind!=='catalog'&&<button type="button" className="gifts-dialog-close" aria-label="Закрыть" disabled={paying} onClick={() => setModal(null)}>×</button>}
    {modal.kind === 'details' && <>
     <div className="gifts-detail-art"><GiftArtwork icon={modal.gift.icon} price={modal.gift.price}/></div>
     <h2 id="gift-dialog-title">{modal.gift.name}</h2>
     <dl className="gifts-facts">
      <div><dt>Отправитель</dt><dd dir="auto">{modal.gift.sender}</dd></div>
      <div><dt>Стоимость</dt><dd><Stars price={modal.gift.price}/></dd></div>
      <div><dt>Получен</dt><dd><time dateTime={new Date(modal.gift.receivedAt).toISOString()}>{dates.format(modal.gift.receivedAt)}</time></dd></div>
     </dl>
     {modal.gift.wish && <div className="gifts-wish-display">
      <h3>Пожелание</h3>
      <p dir="auto">{modal.gift.wish}</p>
     </div>}
    </>}
    {modal.kind === 'catalog' && <>
     <div className="gifts-catalog-header">
      <h2 id="gift-dialog-title">Выбрать подарок</h2>
      <button type="button" className="gifts-dialog-close" aria-label="Закрыть" onClick={()=>setModal(null)}>×</button>
     </div>
     {catalogError && <ErrorNotice message="Не удалось загрузить каталог." onRetry={openCatalog}/>}
     {!catalog && !catalogError && <p role="status">Загружаем каталог…</p>}
     {catalog && <div className="gifts-catalog">{catalog.catalog.map(gift =>
      <button key={gift.id} type="button" data-gift={gift.icon} data-premium={gift.price>=premiumGiftPrice||undefined} onClick={()=>{
       catalogScroll.current=dialog.current?.scrollTop??0;
       setModal({kind:'confirm',gift});
      }}>
       <GiftArtwork icon={gift.icon} price={gift.price}/><strong>{gift.name}</strong><Stars price={gift.price}/>
      </button>)}</div>}
    </>}
    {modal.kind === 'confirm' && <>
     <div className="gifts-detail-art"><GiftArtwork icon={modal.gift.icon} price={modal.gift.price}/></div>
     <h2 id="gift-dialog-title">{modal.gift.name}</h2>
     <p className="gifts-confirm-price"><Stars price={modal.gift.price}/> Telegram Stars</p>
     <label className="gifts-wish-field">
      <span>Пожелание <small>{wish.length} / {maxGiftWishLength}</small></span>
      <textarea value={wish} onChange={event => setWish(event.target.value)} maxLength={maxGiftWishLength}
       placeholder="По желанию" rows={3} disabled={paying}/>
     </label>
     <label className="gifts-anonymous"><input type="checkbox" checked={anonymous} onChange={event => setAnonymous(event.target.checked)} disabled={paying}/>Подарить анонимно</label>
     {unavailable && <p>{unavailable}</p>}
     {notice && <p className="gifts-notice" role="status">{notice}</p>}
     <ErrorNotice message={paymentError}/>
     <div className="gifts-confirm-actions">
      <button type="button" disabled={paying} onClick={() => {setNotice('');setPaymentError('');setModal({kind:'catalog'});}}>Назад</button>
      <button type="button" className="gold-button" disabled={paying || Boolean(unavailable)} onClick={() => pay(modal.gift)}>{paying ? 'Открываем оплату…' : 'Подтвердить и оплатить'}</button>
     </div>
    </>}
   </div>}
  </dialog>
 </section>;
}
