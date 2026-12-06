import {transactionSettlement} from './record-presentation.js';
import {obligationSettlement} from './settlement-model.js';

// Read-only comparison of cash records and explicit, valid settlements on the
// movement date. Due dates, documents and classifications cannot create a payment.
export function flowReconciliation(state,company,range,account='all'){
  const accounts=new Set(state.accounts.filter(a=>a.company===company&&(account==='all'||a.id===account)).map(a=>a.id));
  const transactions=[...new Map(state.transactions.filter(t=>accounts.has(t.account)&&!t.archiveReason&&t.date>=range.start&&t.date<=range.end&&Number.isSafeInteger(t.amount)&&t.amount!==0).map(t=>[t.id,t])).values()];
  if(state._v48){
    const directions=['incoming','outgoing'].map((id,index)=>{
      const sign=index===0?1:-1,selected=transactions.filter(t=>Math.sign(t.amount)===sign);
      const entries=selected.flatMap(transaction=>transactionSettlement(state,transaction,range.end).included.map(allocation=>({
        transaction,allocation,amount:allocation.amount,
        obligation:{id:allocation.settlement_id,title:'Baixa registrada'},item:{name:'Fontes e parcelas da baixa'},kind:'settlement'
      })));
      const movements=selected.reduce((n,t)=>n+Math.abs(t.amount),0),settled=entries.reduce((n,e)=>n+e.amount,0);
      const unmatched=selected.map(transaction=>({transaction,amount:Math.abs(transaction.amount)-entries.filter(e=>e.transaction.id===transaction.id).reduce((n,e)=>n+e.amount,0)})).filter(e=>e.amount>0);
      return {id,transactions:selected,entries,movements,settled,difference:movements-settled,unmatched,issues:[]};
    });
    return {company,account,range:{...range},transactions,directions,issues:[]};
  }
  const byId=new Map(transactions.map(t=>[t.id,t])),allocations=[],issues=[];
  const examined=new Set();
  for(const obligation of state.obligations||[]){
    const result=obligationSettlement(state,obligation,range.end);
    for(const allocation of result.included){
      examined.add(allocation);
      const transaction=byId.get(allocation.transactionId);
      if(transaction&&obligation.company===company)allocations.push({allocation,transaction,obligation,item:result.items.find(i=>i.id===allocation.itemId),amount:allocation.amount});
    }
    for(const item of result.excluded){
      examined.add(item.allocation);
      if(item.allocation.status==='confirmed'&&byId.has(item.allocation.transactionId))issues.push({...item,transaction:byId.get(item.allocation.transactionId)});
    }
  }
  // Orphaned destinations must remain visible as a difference requiring review.
  for(const allocation of state.allocations||[]){
    if(allocation.status==='confirmed'&&!examined.has(allocation)&&byId.has(allocation.transactionId))issues.push({allocation,transaction:byId.get(allocation.transactionId),code:'obligation_missing',reason:'Obrigação vinculada indisponível; confira a destinação.'});
  }
  const directions=['incoming','outgoing'].map((id,index)=>{
    const sign=index===0?1:-1,selected=transactions.filter(t=>Math.sign(t.amount)===sign),entries=allocations.filter(e=>Math.sign(e.transaction.amount)===sign);
    const movements=selected.reduce((n,t)=>n+Math.abs(t.amount),0),settled=entries.reduce((n,e)=>n+e.amount,0);
    const unmatched=selected.map(transaction=>({transaction,amount:Math.abs(transaction.amount)-entries.filter(e=>e.transaction.id===transaction.id).reduce((n,e)=>n+e.amount,0)})).filter(e=>e.amount>0);
    return {id,transactions:selected,entries,movements,settled,difference:movements-settled,unmatched,issues:issues.filter(e=>Math.sign(e.transaction.amount)===sign)};
  });
  return {company,account,range:{...range},transactions,directions,issues};
}
