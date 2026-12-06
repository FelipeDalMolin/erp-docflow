import {transactionSettlement} from './record-presentation.js';

// One bank movement remains one row; allocation rows are a separate projection.
export function movementExportRows(state,transactions,cutoff){
  return transactions.map(transaction=>{
    const read=transactionSettlement(state,transaction,cutoff);
    return {transactionId:transaction.id,date:transaction.date,description:transaction.description,
      accountId:transaction.account,bankAmount:transaction.amount,
      obligationIds:[...new Set(read.obligations.map(o=>o.id))],
      allocationIds:read.included.map(a=>a.id),allocatedAmount:read.paid,
      unallocatedAmount:Math.max(0,Math.abs(transaction.amount)-read.paid),
      legacyObligationId:read.legacyLinks.length?transaction.obligation||'':'',cutoff};
  });
}
export function allocationExportRows(state,transactions,cutoff){
  if(state._v48){
    const sources=transactions.flatMap(t=>transactionSettlement(state,t,cutoff).included.map(m=>({
      relation:'bank-source',allocationId:m.id,settlementId:m.settlement_id,transactionId:t.id,
      obligationId:'',itemId:'',effectiveDate:m.effectiveDate,allocatedAmount:m.amount,
      company:t.company,accountId:t.account,recordedAt:m.created_at,actor:'',cutoff
    })));
    const ids=new Set(sources.map(s=>s.settlementId));
    const destinations=state._v48.allocations.filter(a=>ids.has(a.settlement_id)).map(a=>({
      relation:'charge-destination',allocationId:a.id,settlementId:a.settlement_id,transactionId:'',
      obligationId:a.charge_id,itemId:a.charge_id,allocatedAmount:a.amount_minor,
      effectiveDate:state._v48.settlements.find(s=>s.id===a.settlement_id).happened_on,
      company:a.company_id,accountId:'',recordedAt:'',actor:'',cutoff
    }));
    return [...sources,...destinations];
  }
  return transactions.flatMap(transaction=>transactionSettlement(state,transaction,cutoff).included.map(allocation=>({
    allocationId:allocation.id,transactionId:transaction.id,obligationId:allocation.obligationId,itemId:allocation.itemId,
    effectiveDate:allocation.effectiveDate,allocatedAmount:allocation.amount,company:allocation.company,
    accountId:transaction.account,recordedAt:allocation.recordedAt,actor:allocation.actor,cutoff
  })));
}
