import {obligationSettlement} from './settlement-model.js';
export const MONTHS = ['Janeiro','Fevereiro','Mar\u00e7o','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
export const total = o => o.items.reduce((n,i)=>n+i.amount,0);
export const paid = (state,o,cutoff) => obligationSettlement(state,o,cutoff).paid;
export const remaining = (state,o,cutoff) => obligationSettlement(state,o,cutoff).remaining;
export function figures(state,company,month,account='all',cutoff) {
  cutoff ??= new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0,12)).toISOString().slice(0,10);
  const accounts=state.accounts.filter(a=>a.company===company&&(account==='all'||a.id===account));
  const ids=new Set(accounts.map(a=>a.id));
  const tx=state.transactions.filter(t=>ids.has(t.account));
  const current=tx.filter(t=>t.date.slice(0,7)===month);
  const opening=accounts.reduce((n,a)=>n+a.opening,0)+tx.filter(t=>t.date.slice(0,7)<month).reduce((n,t)=>n+t.amount,0);
  const incoming=current.filter(t=>t.amount>0).reduce((n,t)=>n+t.amount,0),outgoing=-current.filter(t=>t.amount<0).reduce((n,t)=>n+t.amount,0);
  const obs=state.obligations.filter(o=>o.company===company&&o.due.slice(0,7)===month&&ids.has(o.account));
  const toReceive=obs.filter(o=>o.kind==='in').reduce((n,o)=>n+remaining(state,o,cutoff),0),toPay=obs.filter(o=>o.kind==='out').reduce((n,o)=>n+remaining(state,o,cutoff),0);
  return {opening,incoming,outgoing,balance:opening+incoming-outgoing,toReceive,toPay,projected:opening+incoming-outgoing+toReceive-toPay,current,obs};
}
