import type {BoardSnapshot,DormMenuDay} from './types.js';
export function lunchOnly(m:DormMenuDay):DormMenuDay {
 return {id:m.id,date:m.date,dayOfWeek:m.dayOfWeek,lunch:Array.isArray(m.lunch)?m.lunch:[],lunchCalories:m.lunchCalories};
}
export function normalizeSnapshot(s:BoardSnapshot):BoardSnapshot {
 return {...s,content:{...s.content,dormMenus:(s.content.dormMenus??[]).map(lunchOnly)}};
}
