import {financialPresentation} from './record-presentation.js';
import {flowDirection} from './visual-theme.js';
import {remaining,total} from './data.js';
import {monthDays} from './workbook-model.js';
import {obligationControl,taskControl} from './control-model.js';
import {forecastItems} from './forecast-model.js';

export function calendarCells(month) {
  const days=monthDays(month),first=new Date(days[0]+'T12:00:00Z');
  const offset=(first.getUTCDay()+6)%7;
  first.setUTCDate(first.getUTCDate()-offset);
  const count=Math.ceil((offset+days.length)/7)*7;
  return Array.from({length:count},(_,i)=>{
    const d=new Date(first);d.setUTCDate(d.getUTCDate()+i);
    const date=d.toISOString().slice(0,10);
    return {date,inMonth:date.startsWith(month),day:d.getUTCDate()};
  });
}

export function calendarEvents(state,company,month,filters={}) {
  return collectCalendarEvents(state,company,date=>date.startsWith(month),filters);
}
export function calendarRangeEvents(state,company,range,filters={}) {
  return collectCalendarEvents(state,company,date=>date>=range.start&&date<=range.end,filters);
}
function collectCalendarEvents(state,company,matches,filters) {
  const enabled={realized:true,obligation:true,task:true,forecast:true,completed:false,...filters};
  const events=[];
  if(enabled.realized)for(const t of state.transactions.filter(t=>t.company===company&&matches(t.date))) {
    const o=state.obligations.find(o=>o.id===t.obligation&&o.company===company),presentation=financialPresentation(state,'transaction',t,filters.asOf);
    events.push({id:'movement:'+t.id,date:t.date,type:'realized',title:o?.party||t.description,
      detail:o?.title||t.description,amount:t.amount,kind:t.imported?'transaction':'obligation',target:t.imported?t.id:t.obligation,sequence:t.sourceSequence||0,account:t.account,
      label:t.amount>=0?'Recebido':'Pago',done:presentation.complete,presentation,direction:flowDirection(t.amount)});
  }
  if(enabled.obligation)for(const o of state.obligations.filter(o=>o.company===company&&matches(o.due))) {
    const monitoring=filters.asOf?obligationControl(state,o,filters.asOf):null;
    if(filters.asOf&&!monitoring)continue;
    const balance=monitoring?monitoring.remaining:remaining(state,o),done=monitoring?monitoring.group==='resolved':balance===0;
    const presentation=financialPresentation(state,'obligation',o,filters.asOf);
    if(!enabled.completed&&done&&!presentation.warnings.length)continue;
    events.push({id:'due:'+o.id,date:o.due,type:'obligation',title:o.title,detail:o.party,
      amount:(balance||total(o))*(o.kind==='in'?1:-1),kind:'obligation',target:o.id,done,presentation,account:o.account,direction:o.kind==='in'?'incoming':'outgoing',urgency:monitoring?.group,
      label:monitoring?.label||(balance===0?'Liquidada':o.kind==='in'?'A receber':'A pagar')});
  }
  if(enabled.task)for(const t of state.tasks.filter(t=>t.company===company&&matches(t.due))) {
    if(!enabled.completed&&t.done)continue;
    events.push({id:'task:'+t.id,date:t.due,type:'task',title:t.title,detail:t.owner,
      kind:'task',target:t.id,done:t.done,urgency:filters.asOf?taskControl(t,filters.asOf).group:undefined,label:t.done?'Concluída':'Tarefa'});
  }
  if(enabled.forecast&&filters.asOf)for(const f of forecastItems(state,company,filters.asOf).filter(f=>matches(f.date)&&!f.hidden&&(enabled.completed||f.group!=='resolved'))){
    events.push({id:f.id,date:f.date,type:'forecast',title:f.title,detail:state._v48?f.detail:f.months+' meses de histórico · sem classificação',amount:f.amount*f.direction,kind:'forecast',target:f.id,done:f.group==='resolved',direction:f.direction>0?'incoming':'outgoing',account:f.accounts?.length===1?f.accounts[0]:null,urgency:f.group,label:f.label});
  }
  const order={realized:0,obligation:1,task:2,forecast:3};
  return events.sort((x,y)=>x.date.localeCompare(y.date)||order[x.type]-order[y.type]||(x.account||'').localeCompare(y.account||'')||(x.sequence||0)-(y.sequence||0)||x.title.localeCompare(y.title,'pt-BR'));
}
