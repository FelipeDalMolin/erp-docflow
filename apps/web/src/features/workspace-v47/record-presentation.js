import {obligationDocuments} from './inventory-model.js';
import {classificationStatus,getClassification} from './classification-model.js';
import {obligationSettlement,settlementCutoff} from './settlement-model.js';

// Presentation only. Reading this status must never confirm a link, pay an obligation,
// review a document/classification, or create tasks. The source statement is not a receipt.
const active=o=>o&&!o.cancelled&&o.status!=='cancelled'&&o.monitoringKind!=='estimate';
function documentWarnings(state,o,transactions){
  const sources=new Set(transactions.flatMap(t=>[t.sourceDocument,...(t.additionalSources||[]).map(s=>s.document)]));
  const docs=new Map();
  if(o)for(const d of obligationDocuments(state,o))if(!sources.has(d.id))docs.set(d.id,d);
  for(const t of transactions){
    const r=getClassification(state,t.company,t.id);
    for(const line of r?.lines||[])for(const id of line.documents||[]){
      const d=state.documents.find(d=>d.id===id&&d.company===line.belongsTo);
      if(d&&!sources.has(d.id))docs.set(id,d);
    }
  }
  const warnings=[];
  if(o?.missing)warnings.push('Documentação pendente: '+o.missing);
  if(!docs.size)warnings.push('Documento da operação não vinculado');
  if([...docs.values()].some(d=>d.locked))warnings.push('Documento aguardando senha');
  if([...docs.values()].some(d=>d.status!=='Revisado'))warnings.push('Documentação a conferir');
  return warnings;
}
export function financialPresentation(state,kind,record,today){
  if(!record)return {complete:false,label:'A conciliar',warnings:[]};
  const cutoff=settlementCutoff(state,today);
  const result=kind==='obligation'?obligationSettlement(state,record,cutoff):transactionSettlement(state,record,cutoff);
  const o=kind==='obligation'?record:null;
  const amount=kind==='obligation'?result.total:Math.abs(record.amount),paid=result.paid;
  const tx=kind==='obligation'?state.transactions.filter(t=>result.included.some(a=>(a.transactionId===t.id||a.movementIds?.includes(t.id)))||result.legacyLinks.some(l=>l.transaction.id===t.id)):[record];
  const unresolved=result.excluded.filter(x=>!['allocation_cancelled','after_cutoff'].includes(x.code));
  const complete=Boolean((!o||active(o))&&Number.isSafeInteger(amount)&&amount>0&&paid===amount&&!unresolved.length);
  const warnings=kind==='transaction'&&result.obligations.length?result.obligations.flatMap(target=>documentWarnings(state,target,tx)):documentWarnings(state,o,tx);
  if(tx.some(t=>classificationStatus(state,t.company,t)!=='reviewed'))warnings.push('Classificação a conferir');
  if(result.legacyLinks.length)warnings.push('Vínculo anterior sem destinação de valor: a conferir');
  if(unresolved.length)warnings.push('Há destinação financeira que exige revisão');
  if(o&&result.included.some(a=>a.effectiveDate>(o.expectedDate||o.due)))warnings.push('Realização após a data prevista');
  if(paid>0&&paid<amount)warnings.push(kind==='obligation'?'Obrigação parcialmente paga':'Parte do movimento ainda sem destinação');
  return {complete,label:complete?(kind==='obligation'?'Financeiro conciliado':'Conciliado'):paid>0?'Conciliação parcial':'A conciliar',warnings:[...new Set(warnings)]};
}

export function transactionSettlement(state,transaction,cutoff){
  if(state._v48){
    cutoff=settlementCutoff(state,cutoff);
    const raw=state._v48, sources=raw.matches.filter(m=>m.movement_id===transaction.id);
    const included=[],excluded=[];
    for(const m of sources){const s=raw.settlements.find(s=>s.id===m.settlement_id);
      if(!s)throw Error('Baixa sem origem. Atualize os dados.');
      const allocation={...m,amount:m.amount_minor,transactionId:transaction.id,effectiveDate:s.happened_on};
      const reversed=raw.settlements.some(r=>r.reversal_of===s.id&&r.happened_on<=cutoff);
      if(s.happened_on>cutoff||reversed)excluded.push({allocation,code:reversed?'allocation_cancelled':'after_cutoff'});
      else included.push(allocation);
    }
    const ids=new Set(raw.allocations.filter(a=>included.some(m=>m.settlement_id===a.settlement_id)).map(a=>a.charge_id));
    return {cutoff,included,excluded,legacyLinks:[],paid:included.reduce((n,m)=>n+m.amount,0),obligations:state.obligations.filter(o=>ids.has(o.id))};
  }
  cutoff=settlementCutoff(state,cutoff);
  const related=state.obligations.filter(o=>o.company===transaction.company&&((state.allocations||[]).some(a=>a.transactionId===transaction.id&&a.obligationId===o.id)||transaction.obligation===o.id));
  const balances=related.map(o=>obligationSettlement(state,o,cutoff));
  const included=balances.flatMap(b=>b.included.filter(a=>a.transactionId===transaction.id));
  const excluded=balances.flatMap(b=>b.excluded.filter(x=>x.allocation.transactionId===transaction.id));
  const legacyLinks=balances.flatMap(b=>b.legacyLinks.filter(x=>x.transaction.id===transaction.id));
  return {cutoff,included,excluded,legacyLinks,paid:included.reduce((sum,a)=>sum+a.amount,0),obligations:related};
}
export const warningIcon='<svg class="record-warning-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 22 21H2Z"/><path d="M12 9v5m0 3v1"/></svg>';
export function presentationHTML(a,p,{compact=false}={}){
  if(!p)return '';
  return `<span class="record-status-line"><span class="record-reconciliation ${p.complete?'is-complete':''}">${p.complete?'✓ ':''}${a.esc(p.label)}</span>${p.warnings.length?`<span class="record-warning" title="${a.esc(p.warnings.join(' · '))}" aria-label="Atenção: ${a.esc(p.warnings.join(' · '))}">${warningIcon}<span>${compact?p.warnings.length+' pendência(s)':a.esc(p.warnings.join(' · '))}</span></span>`:''}</span>`;
}
