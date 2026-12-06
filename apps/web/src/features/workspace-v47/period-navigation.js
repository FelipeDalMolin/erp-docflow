import {validDate} from './range-model.js';

export function wholePeriod(anchor,unit='month'){
  if(!validDate(anchor))return null;
  const year=anchor.slice(0,4),month=anchor.slice(5,7),last=new Date(Date.UTC(Number(year),Number(month),0)).getUTCDate();
  return unit==='year'?{start:year+'-01-01',end:year+'-12-31'}:{start:year+'-'+month+'-01',end:year+'-'+month+'-'+last};
}
export function shiftPeriod(anchor,direction,unit='month'){
  if(!validDate(anchor)||!Number.isInteger(direction))return null;
  const index=Number(anchor.slice(0,4))*12+Number(anchor.slice(5,7))-1+direction*(unit==='year'?12:1),year=Math.floor(index/12),month=index%12+1;
  return year<1900||year>9999?null:String(year)+'-'+String(month).padStart(2,'0')+'-01';
}
