// Stored amounts retain their original units; every ruble input/output uses this scale.
// This preserves purchasing power and avoids migrating live balances and purchase history.
export const moneyScale=5;
export const displayMoney=(amount:number)=>amount*moneyScale;
export const storedMoney=(amount:number)=>amount/moneyScale;
const format=new Intl.NumberFormat('ru-RU');
export const rubles=(amount:number)=>`${format.format(displayMoney(amount))} ₽`;
