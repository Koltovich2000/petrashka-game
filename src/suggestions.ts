export const suggestionTitle='Ваши замечания и предложения по игре';
export const maxSuggestionLength=1500;
export const suggestionStatuses={new:'Новое',reviewing:'В работе',done:'Готово'} as const;
export type SuggestionStatus=keyof typeof suggestionStatuses;
export type GameSuggestion={id:string;playerName:string;text:string;createdAt:number;status:SuggestionStatus};

export function isSuggestionStatus(value:unknown):value is SuggestionStatus{
 return typeof value==='string'&&Object.hasOwn(suggestionStatuses,value);
}

export function isSuggestionId(value:unknown):value is string{
 return typeof value==='string'&&/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(value);
}

export function parseSuggestionText(value:unknown){
 if(typeof value!=='string')return;
 const text=value.trim();
 if(text&&text.length<=maxSuggestionLength&&!text.includes('\0'))return text;
}
