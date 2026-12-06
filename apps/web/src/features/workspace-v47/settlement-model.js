import {projectedSettlement} from './projection.js';
// Private development Site: explicit allocations, in integer cents. No bank mutation.
// Local actor labels are an audit aid, not authenticated server permissions.
const list = value => Array.isArray(value) ? value : [];
const fail = (code, message) => { const error = new Error(message); error.code = code; throw error; };
const today = () => new Intl.DateTimeFormat('sv-SE', {timeZone:'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date());
export const settlementDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= '1900-01-01' && value <= '9999-12-31' && !Number.isNaN(Date.parse(value + 'T12:00:00Z')) && new Date(value + 'T12:00:00Z').toISOString().slice(0,10) === value;
export const settlementCutoff = (state, value) => value ?? state.financialCutoff ?? today();
const active = allocation => allocation.status === 'confirmed';
const cancelled = obligation => obligation.cancelled || obligation.status === 'cancelled';
const currencyOf = (record, account) => record?.currency || account?.currency || 'BRL'; // Existing preview financial context is BRL; this does not fill extraction observations.
const accountOf = (state, transaction) => list(state.accounts).find(account => account.id === transaction.account);
const transactionOf = (state, id) => list(state.transactions).find(transaction => transaction.id === id);
const obligationOf = (state, id) => list(state.obligations).find(obligation => obligation.id === id);
const allocationsOf = state => list(state.allocations);
const safeSum = values => values.reduce((sum,value) => { if (!Number.isSafeInteger(value) || !Number.isSafeInteger(sum + value)) fail('unsafe_amount','Os valores devem ser centavos inteiros dentro do limite permitido.'); return sum + value; },0);

export function settlementItems(obligation) {
  return list(obligation.items).map((item,index) => ({...item,id:item.id || obligation.id + ':item:' + index}));
}
export function transactionVersion(state, transaction) {
  const account = accountOf(state,transaction);
  return JSON.stringify([transaction.id,transaction.company,transaction.account,transaction.date,transaction.amount,currencyOf(transaction,account),transaction.fitid||null,transaction.bankDocument||null,transaction.sourceDocument||null,transaction.description||null,account?.company||null]);
}
export function obligationVersion(obligation) {
  // Documents, planned account, due date and notes may change without undoing a real payment.
  return JSON.stringify([obligation.id,obligation.company,obligation.kind,currencyOf(obligation),settlementItems(obligation).map(item=>[item.id,item.name||'',item.amount,item.company||obligation.company])]);
}
function closedMonth(state, company, date) {
  return [...list(state.closedPeriods),...list(state.periodCloses)].some(period => period.company === company && (period.period || period.month) === date.slice(0,7) && period.status !== 'reopened' && period.status !== 'draft');
}
function sourceError(state, transaction, obligation, itemId, {command=false}={}) {
  if (!transaction) return ['transaction_missing','Movimento bancário não encontrado.'];
  if (!obligation) return ['obligation_missing','Obrigação não encontrada.'];
  if (transaction.archiveReason) return ['transaction_archived','O movimento foi substituído ou arquivado; confira a origem ativa.'];
  if (list(state.transactions).filter(value=>value.id===transaction.id).length !== 1) return ['transaction_duplicate','O identificador do movimento está duplicado; confira a origem.'];
  if (list(state.obligations).filter(value=>value.id===obligation.id).length !== 1) return ['obligation_duplicate','O identificador da obrigação está duplicado; confira a origem.'];
  if (cancelled(obligation)) return ['obligation_cancelled','A obrigação está cancelada; reveja a destinação do pagamento.'];
  if (obligation.monitoringKind === 'estimate') return ['estimate_not_obligation','Uma estimativa precisa ser reconhecida como compromisso antes da baixa.'];
  if (!obligation.company || !transaction.company) return ['company_missing','Identifique a empresa da obrigação e do movimento antes de confirmar.'];
  const account = accountOf(state,transaction);
  if (!account) return ['account_missing','A conta bancária do movimento não existe no cadastro.'];
  if (list(state.accounts).filter(value=>value.id===account.id).length !== 1) return ['account_duplicate','O identificador da conta está duplicado; confira o cadastro.'];
  if (!account.company || account.company !== transaction.company) return ['account_company','A empresa do movimento difere da titular da conta.'];
  if (transaction.company !== obligation.company) return ['intercompany_review','Pagamento entre empresas exige relação e revisão próprias.'];
  if (!['in','out'].includes(obligation.kind)) return ['direction_missing','Informe se a obrigação é a pagar ou a receber.'];
  if (!Number.isSafeInteger(transaction.amount) || !transaction.amount) return ['invalid_transaction_amount','O movimento precisa ter valor válido em centavos.'];
  if (Math.sign(transaction.amount) !== (obligation.kind === 'in' ? 1 : -1)) return ['direction_mismatch','O sentido do movimento é incompatível com a obrigação.'];
  if (!settlementDate(transaction.date)) return ['invalid_date','A data bancária é inválida.'];
  if (currencyOf(transaction,account) !== currencyOf(obligation) || currencyOf(obligation) !== 'BRL') return ['currency_mismatch','Confira a moeda do movimento e da obrigação. Este piloto trabalha em BRL.'];
  if (transaction.internalTransfer || transaction.kind === 'transfer' || transaction.type === 'transfer') return ['internal_transfer','Transferência interna exige tratamento próprio, sem baixa desta cobrança.'];
  const items = settlementItems(obligation);
  if (!items.length || items.some(item => !Number.isSafeInteger(item.amount) || item.amount <= 0) || new Set(items.map(item=>item.id)).size !== items.length) return ['invalid_items','A composição da obrigação precisa ter itens identificados e valores positivos em centavos.'];
  if (!items.some(item=>item.id === itemId)) return ['item_missing','O item selecionado não pertence à obrigação.'];
  if (items.find(item=>item.id === itemId).company && items.find(item=>item.id === itemId).company !== obligation.company) return ['intercompany_review','A empresa econômica deste item exige revisão própria.'];
  if (command && closedMonth(state,obligation.company,transaction.date)) return ['closed_period','O mês do movimento está fechado; a correção exige revisão do fechamento.'];
  try { safeSum(items.map(item=>item.amount)); } catch { return ['unsafe_amount','O total da obrigação ultrapassa o limite de centavos.']; }
  return null;
}
function financialError(state, allocation) {
  if (!Number.isSafeInteger(allocation.amount) || allocation.amount <= 0) return ['invalid_allocation_amount','O valor alocado deve ser positivo e inteiro em centavos.'];
  const transaction = transactionOf(state,allocation.transactionId), obligation = obligationOf(state,allocation.obligationId);
  const error = sourceError(state,transaction,obligation,allocation.itemId);
  if (error) return error;
  if (allocation.effectiveDate !== transaction.date) return ['effective_date_changed','A data efetiva deve corresponder à data bancária conferida.'];
  if (!allocation.transactionVersion || allocation.transactionVersion !== transactionVersion(state,transaction)) return ['transaction_changed','O movimento mudou desde a confirmação. Confira ou cancele a alocação anterior.'];
  if (!allocation.obligationVersion || allocation.obligationVersion !== obligationVersion(obligation)) return ['obligation_changed','A composição da obrigação mudou desde a confirmação. Confira a alocação anterior.'];
  return null;
}
// Reservations include active allocations that now require review. Otherwise an edited
// source could silently release money and allow it to be allocated for a second time.
function reserved(state, predicate) {
  const matching = allocationsOf(state).filter(allocation=>active(allocation)&&predicate(allocation));
  if (matching.some(allocation=>!Number.isSafeInteger(allocation.amount)||allocation.amount<=0)) return Number.MAX_SAFE_INTEGER;
  try { return safeSum(matching.map(allocation=>allocation.amount)); } catch { return Number.MAX_SAFE_INTEGER; }
}
export function transactionAvailable(state, transaction) {
  if(state._v48){const id=typeof transaction==='string'?transaction:transaction?.id;return state._v48.movements.find(m=>m.id===id)?.available_minor??0;}
  if (typeof transaction === 'string') transaction = transactionOf(state,transaction);
  if (!transaction || !Number.isSafeInteger(transaction.amount)) return 0;
  return Math.max(0,Math.abs(transaction.amount)-reserved(state,allocation=>allocation.transactionId===transaction.id));
}
export function obligationSettlement(state, obligation, cutoff) {
  cutoff = settlementCutoff(state,cutoff);
  if(state._v48)return projectedSettlement(state,obligation,cutoff);
  const items = settlementItems(obligation).map(item=>({...item,paid:0,remaining:item.amount}));
  let total;
  try { total = safeSum(items.map(item=>item.amount)); } catch { total = 0; }
  const included=[],excluded=[],seen=new Set();
  const all = allocationsOf(state).filter(allocation=>allocation.obligationId===obligation.id);
  for (const allocation of all) {
    let error = !active(allocation) ? allocation.status==='cancelled' ? ['allocation_cancelled','Alocação cancelada; o movimento bancário permanece.'] : ['allocation_unconfirmed','Destinação ainda não confirmada.'] : !settlementDate(cutoff) ? ['invalid_cutoff','Data de corte inválida.'] : financialError(state,allocation);
    if (!error && allocation.effectiveDate > cutoff) error = ['after_cutoff','Pagamento posterior à data de corte.'];
    if (!error && (!allocation.id || seen.has(allocation.id))) error = ['duplicate_allocation','Identidade de alocação ausente ou duplicada.'];
    if (!error && reserved(state,a=>a.transactionId===allocation.transactionId)>Math.abs(transactionOf(state,allocation.transactionId).amount)) error = ['transaction_overallocated','O movimento tem destinações acima do valor disponível; confira o conjunto.'];
    if (!error && reserved(state,a=>a.obligationId===obligation.id&&a.itemId===allocation.itemId)>items.find(item=>item.id===allocation.itemId).amount) error = ['item_overallocated','O item tem alocações acima do seu valor; confira o conjunto.'];
    if (error) { excluded.push({allocation,code:error[0],reason:error[1]}); continue; }
    seen.add(allocation.id); included.push(allocation);
    const item=items.find(item=>item.id===allocation.itemId); item.paid+=allocation.amount; item.remaining=item.amount-item.paid;
  }
  const paid=safeSum(included.map(allocation=>allocation.amount));
  const legacyLinks=list(state.transactions).filter(transaction=>transaction.obligation===obligation.id&&!all.some(allocation=>allocation.transactionId===transaction.id)).map(transaction=>({transaction,code:'legacy_link',reason:'Vínculo anterior sem valor destinado por item. Conferir antes de baixar.'}));
  return {obligationId:obligation.id,company:obligation.company,cutoff,total,paid,remaining:Math.max(0,total-paid),items,included,excluded,legacyLinks};
}
export function settlementCandidates(state, transaction, {cutoff,company}={}) {
  if (typeof transaction === 'string') transaction=transactionOf(state,transaction);
  if (!transaction) return [];
  return list(state.obligations).filter(obligation=>!cancelled(obligation)&&obligation.company===(company||transaction.company)).map(obligation=>{
    const result=obligationSettlement(state,obligation,cutoff),items=result.items.filter(item=>!sourceError(state,transaction,obligation,item.id,{command:true})&&item.amount-reserved(state,a=>a.obligationId===obligation.id&&a.itemId===item.id)>0);
    return {obligation,items,remaining:result.remaining,legacy:transaction.obligation===obligation.id,reason:transaction.obligation===obligation.id?'Vínculo anterior a conferir':'Mesma empresa, moeda e direção; confirme a origem e a destinação.'};
  }).filter(candidate=>candidate.items.length).sort((a,b)=>Number(b.legacy)-Number(a.legacy)||(a.obligation.due||'').localeCompare(b.obligation.due||''));
}
export function previewAllocationBatch(state, {company,allocations}={}) {
  const errors=[],normalized=[],txAdded=new Map(),itemAdded=new Map();
  if (!company) errors.push({index:-1,code:'company_missing',message:'Selecione a empresa da confirmação.'});
  if (!list(allocations).length) errors.push({index:-1,code:'empty_batch',message:'Selecione ao menos uma destinação para confirmar.'});
  list(allocations).forEach((draft,index)=>{
    const transaction=transactionOf(state,draft.transactionId),obligation=obligationOf(state,draft.obligationId);
    let error=sourceError(state,transaction,obligation,draft.itemId,{command:true});
    if (!error&&obligation.company!==company) error=['scope_mismatch','A obrigação não pertence à empresa selecionada.'];
    if (!error&&(!Number.isSafeInteger(draft.amount)||draft.amount<=0)) error=['invalid_allocation_amount','Informe um valor positivo em centavos.'];
    if (!error&&draft.transactionVersion&&draft.transactionVersion!==transactionVersion(state,transaction)) error=['transaction_changed','O movimento mudou depois da proposta. Reabra a conferência.'];
    if (!error&&draft.obligationVersion&&draft.obligationVersion!==obligationVersion(obligation)) error=['obligation_changed','A obrigação mudou depois da proposta. Reabra a conferência.'];
    if (!error) {
      const txAmount=(txAdded.get(transaction.id)||0)+draft.amount,itemKey=JSON.stringify([obligation.id,draft.itemId]),itemAmount=(itemAdded.get(itemKey)||0)+draft.amount,item=settlementItems(obligation).find(value=>value.id===draft.itemId);
      if (!Number.isSafeInteger(txAmount)||txAmount>transactionAvailable(state,transaction)) error=['transaction_exhausted','A soma das destinações supera o disponível no movimento.'];
      else if (!Number.isSafeInteger(itemAmount)||itemAmount+reserved(state,a=>a.obligationId===obligation.id&&a.itemId===draft.itemId)>item.amount) error=['item_exhausted','A soma das destinações supera o pendente do item.'];
      else { txAdded.set(transaction.id,txAmount);itemAdded.set(itemKey,itemAmount); }
    }
    if (error) { errors.push({index,code:error[0],message:error[1]}); return; }
    normalized.push({transactionId:transaction.id,obligationId:obligation.id,itemId:draft.itemId,amount:draft.amount,currency:'BRL',effectiveDate:transaction.date,transactionVersion:transactionVersion(state,transaction),obligationVersion:obligationVersion(obligation)});
  });
  return {ok:errors.length===0,errors,allocations:normalized};
}
function commandPayload(company, actor, allocations) {
  return JSON.stringify({company,actor,allocations:list(allocations).map(a=>[a.transactionId,a.obligationId,a.itemId,a.amount,a.transactionVersion||null,a.obligationVersion||null]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)))});
}
function recordedTime(value) {
  if (value === undefined) return new Date().toISOString();
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) fail('invalid_recorded_at','Instante do registro inválido.');
  return new Date(value).toISOString();
}
export function confirmAllocationBatch(state, {idempotencyKey,key,company,actor,recordedAt,allocations}={}) {
  idempotencyKey=idempotencyKey||key;
  if (typeof idempotencyKey!=='string'||!idempotencyKey.trim()) fail('key_missing','Informe a identidade da operação.');
  if (typeof actor!=='string'||!actor.trim()) fail('actor_missing','Identifique quem está confirmando o pagamento.');
  const payload=commandPayload(company,actor,allocations),existing=list(state.settlementCommands).find(command=>command.key===idempotencyKey);
  if (existing) {
    if (existing.payload!==payload) fail('idempotency_conflict','A identidade desta operação já foi usada com outro conteúdo.');
    return {replayed:true,allocations:allocationsOf(state).filter(a=>existing.allocationIds.includes(a.id))};
  }
  if (list(allocations).some(a=>!a.transactionVersion||!a.obligationVersion)) fail('review_required','Prepare e confira a proposta antes de confirmar o lote.');
  const preview=previewAllocationBatch(state,{company,allocations});
  if (!preview.ok) { const error=new Error(preview.errors.map(item=>item.message).join(' '));error.code=preview.errors[0].code;error.errors=preview.errors;throw error; }
  const at=recordedTime(recordedAt),created=preview.allocations.map((draft,index)=>({...draft,id:'allocation:'+idempotencyKey+':'+index,status:'confirmed',company,actor:actor.trim(),recordedAt:at,commandKey:idempotencyKey}));
  if (created.some(createdAllocation=>allocationsOf(state).some(old=>old.id===createdAllocation.id))) fail('allocation_id_conflict','A identidade de uma alocação já existe.');
  // Commit only after every validation succeeded. Bank records remain byte-for-byte intact.
  state.allocations=[...allocationsOf(state),...created];
  state.settlementCommands=[...list(state.settlementCommands),{key:idempotencyKey,payload,company,actor:actor.trim(),recordedAt:at,allocationIds:created.map(a=>a.id)}];
  state.settlementEvents=[...list(state.settlementEvents),{kind:'confirmed',commandKey:idempotencyKey,company,actor:actor.trim(),recordedAt:at,allocationIds:created.map(a=>a.id)}];
  return {replayed:false,allocations:created};
}
export function cancelAllocation(state, id, {reason,actor,recordedAt}={}) {
  const allocation=allocationsOf(state).find(item=>item.id===id);
  if (!allocation) fail('allocation_missing','Alocação não encontrada.');
  if (allocation.status==='cancelled') return allocation;
  if (typeof reason!=='string'||!reason.trim()) fail('reason_missing','Informe o motivo para desfazer a destinação.');
  if (typeof actor!=='string'||!actor.trim()) fail('actor_missing','Identifique quem está desfazendo a destinação.');
  if (closedMonth(state,allocation.company,allocation.effectiveDate)) fail('closed_period','O mês está fechado; encaminhe a correção para revisão do fechamento.');
  const at=recordedTime(recordedAt);
  allocation.status='cancelled';allocation.cancelledAt=at;allocation.cancelledBy=actor.trim();allocation.cancellationReason=reason.trim();
  state.settlementEvents=[...list(state.settlementEvents),{kind:'cancelled',allocationId:id,company:allocation.company,actor:actor.trim(),reason:reason.trim(),recordedAt:at,effectiveDate:allocation.effectiveDate}];
  return allocation;
}
