import {validDate,rangeDays,moveDate} from './range-model.js';

export const dayIndex=date=>Math.round(Date.parse(date+'T00:00:00Z')/86400000);
export const indexDate=day=>new Date(day*86400000).toISOString().slice(0,10);
const MIN=dayIndex('1900-01-01'),MAX=dayIndex('9999-12-31');
export const validWindow=r=>!!r&&validDate(r.start)&&validDate(r.end)&&r.start<=r.end;
// Scrollbar positions use exclusive end boundaries; financial dates stay inclusive.
export function windowPositions(r,domain){
  const min=dayIndex(domain.start),span=rangeDays(domain);
  return {start:(dayIndex(r.start)-min)/span,end:(dayIndex(r.end)-min+1)/span};
}
export function positionWindow(domain,start,end){
  if(!validWindow(domain)||!Number.isFinite(start)||!Number.isFinite(end))return null;
  const min=dayIndex(domain.start),span=rangeDays(domain);
  const lo=Math.max(0,Math.min(span-1,Math.round(Math.min(start,end)*span)));
  const hi=Math.max(lo+1,Math.min(span,Math.round(Math.max(start,end)*span)));
  return {start:indexDate(min+lo),end:indexDate(min+hi-1)};
}
export function windowDomain(r){
  const pad=Math.max(15,Math.ceil(rangeDays(r)/4));
  return {start:indexDate(Math.max(MIN,dayIndex(r.start)-pad)),end:indexDate(Math.min(MAX,dayIndex(r.end)+pad))};
}
export function moveWindow(r,direction,{mode='rolling',step='window'}={}){
  if(!validWindow(r)||![-1,1].includes(direction))return null;
  const shift=date=>step==='month'?moveDate(date,0,direction):step==='year'?moveDate(date,0,12*direction):moveDate(date,direction*(step==='day'?1:step==='week'?7:rangeDays(r)));
  let next={start:mode==='expanding'?r.start:shift(r.start),end:shift(r.end)};
  // Calendar-sized rolling windows retain complete months/years, including leap years.
  if(['month','year'].includes(step)&&moveDate(r.end,1).endsWith('-01'))next.end=moveDate(shift(moveDate(r.end,1)),-1);
  return validWindow(next)?next:null;
}
export function resizeWindow(r,domain,edge,value){
  if(!validWindow(r)||!validWindow(domain)||!Number.isFinite(value))return null;
  const lo=dayIndex(domain.start),hi=dayIndex(domain.end),n=Math.max(lo,Math.min(hi,Math.round(value)));
  return edge==='start'?{start:indexDate(Math.min(n,dayIndex(r.end))),end:r.end}:{start:r.start,end:indexDate(Math.max(n,dayIndex(r.start)))};
}
export function panWindow(r,domain,delta){
  const start=dayIndex(r.start),end=dayIndex(r.end),shift=Math.max(dayIndex(domain.start)-start,Math.min(dayIndex(domain.end)-end,Math.round(delta)));
  return {start:indexDate(start+shift),end:indexDate(end+shift)};
}
