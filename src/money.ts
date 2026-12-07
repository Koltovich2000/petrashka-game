// Stored amounts retain their original units; every ruble input/output uses this scale.
// This preserves purchasing power and avoids migrating live balances and purchase history.
export const moneyScale=5;
export const displayMoney=(amount:number)=>Math.round(amount*moneyScale);
export const storedMoney=(amount:number)=>amount/moneyScale;
export function isMoneyAmount(amount:unknown):amount is number{
 if(typeof amount!=='number'||amount<0)return false;
 const inRubles=displayMoney(amount);
 return Number.isSafeInteger(amount)||Number.isSafeInteger(inRubles)&&storedMoney(inRubles)===amount;
}

export function addMoney(balance:number,amount:number){
 if(Number.isInteger(balance)&&Number.isInteger(amount))return balance+amount;
 return storedMoney(displayMoney(balance)+displayMoney(amount));
}
const format=new Intl.NumberFormat('ru-RU');
export const rubles=(amount:number)=>`${format.format(displayMoney(amount))} ₽`;
