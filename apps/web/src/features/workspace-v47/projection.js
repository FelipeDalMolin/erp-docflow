// Read projection only. v48 remains the authority for every financial command.
const list = x => Array.isArray(x) ? x : [];
const day = x => x?.slice(0, 10) || null;
const sum = rows => rows.reduce((n, r) => n + r.amount_minor, 0);

export function projectState(raw, company, companies, today) {
  const parent = new Map(list(raw.obligations).map(o => [o.id, o]));
  const parties = new Map(list(raw.parties).map(p => [p.id, p]));
  const transactions = list(raw.movements).map(m => ({
    ...m, company, account: m.account_id, date: day(m.happened_on), amount: m.amount_minor,
    imported: true, sourceSequence: m.row_number, sourceImport: m.batch_id,
    reportedBalance: m.balance_minor, balance: m.balance_minor, fitid: m.external_id,
    details: [], history: m.description,
    internalTransfer: list(raw.transfers).some(t => t.debit_id === m.id || t.credit_id === m.id),
  }));
  const obligations = list(raw.charges).map(ch => {
    const o = parent.get(ch.obligation_id) || ch;
    return {...ch, company, parentId: o.id, title: o.title,
      kind: o.direction === 'receivable' ? 'in' : 'out', due: day(ch.due_on),
      competence: day(o.competence), party: parties.get(o.party_id)?.name || '',
      partyId: o.party_id, asset: o.asset_id, contract: o.contract_id,
      account: o.account_id || '', documents: o.source_document_id ? [o.source_document_id] : [],
      docs:o.source_document_id?[o.source_document_id]:[],
      items: [{id: ch.id, name: o.title, amount: ch.amount_minor, company}],
      _v48: true,
    };
  });
  const dates = transactions.map(t => t.date).sort();
  const forecasts = list(raw.forecasts).filter(f => !f.converted_obligation_id).map(f => ({
    ...f, company, kind:'forecast', target:f.id, date:day(f.expected_on),
    amount:f.amount_minor, expected:f.amount_minor, direction:f.direction === 'receivable' ? 1 : -1,
    accounts:[], sourceIds:[], candidateIds:[], windowStart:day(f.expected_on), windowEnd:day(f.expected_on),
    minAmount:f.amount_minor,maxAmount:f.amount_minor,group:'planned',label:'Previsão informada',
    detail:f.notes || 'Estimativa informada. Não reconhece uma obrigação.', next:'Revisar previsão', owner:'A definir',
  }));
  const catalog=list(raw.categories).map(c=>({...c,label:c.name,group:c.family||'Sem grupo',accountCode:c.account_code,active:true}));
  const records={};
  for(const c of list(raw.movement_classifications)){
    const movement=transactions.find(t=>t.id===c.movement_id);if(!movement)continue;
    records[c.movement_id]={...c,company,transaction:c.movement_id,bankAmount:movement.amount,bankDate:movement.date,
      party:parties.get(c.party_id)?.name||'',complement:c.complement,revision:c.version,
      lines:list(raw.movement_classification_lines).filter(l=>l.classification_id===c.id).map(l=>({
        ...l,amount:l.amount_minor,category:l.category_id,belongsTo:company,competence:l.competence?.slice(0,7)||'',
        costCenter:l.cost_center,asset:l.asset_id,contract:l.contract_id,obligation:l.charge_id,parcel:l.charge_id,
        documents:list(raw.classification_documents).filter(d=>d.line_id===l.id).map(d=>d.document_id)
      }))};
  }
  return {
    _v48: raw, companies, activeCompany:company, financialCutoff:today,
    dataset:{defaultDate:today,defaultCashbookPreset:'month',period:{start:dates[0] || today,end:dates.at(-1) || today}},
    accounts:list(raw.accounts).map(a => ({...a, company, bank:a.bank_code, opening:a.opening_balance_minor ?? 0,
      openingConfirmed:a.opening_balance_minor != null, openingOn:day(a.opening_on)})),
    transactions, obligations, forecasts, allocations:[],
    tasks:list(raw.tasks).map(t => ({...t,company,due:day(t.due_on),done:t.status === 'done',
      document:t.document_id, doc:t.document_id, contract:t.contract_id, asset:t.asset_id, obligation:t.charge_id, forecast:t.forecast_id, account:t.account_id, owner:'A definir'})),
    documents:list(raw.documents).map(d => ({...d,company,name:d.filename,title:d.filename,kind:d.document_type || 'document',status:d.review_state==='accepted'?'Revisado':'A revisar',
      references:list(raw.links).filter(l=>l.document_id===d.id).flatMap(l=>[
        ...(l.asset_id?[{kind:'asset',id:l.asset_id,purpose:'support'}]:[]),
        ...(l.contract_id?[{kind:'contract',id:l.contract_id,purpose:'support'}]:[]),
        ...obligations.filter(o=>o.parentId===l.obligation_id).map(o=>({kind:'obligation',id:o.id,purpose:'support'})),
      ])})),
    parties:list(raw.parties).map(p => ({...p,company})),
    assets:list(raw.assets).map(a => ({...a,company})),
    contracts:list(raw.contracts).map(c => ({...c,company,name:c.title,party:c.party_id,asset:c.asset_id})),
    closedPeriods:list(raw.closings).map(c => ({...c,company,status:c.state})),
    classification:{version:1,catalogs:{[company]:catalog},records},
  };
}

export function projectedSettlement(state, obligation, cutoff) {
  const raw = state._v48, items = obligation.items.map(i => ({...i,paid:0,remaining:i.amount}));
  const settlements = new Map(list(raw.settlements).map(s => [s.id,s]));
  const included=[], excluded=[];
  for (const a of list(raw.allocations).filter(a => a.charge_id === obligation.id)) {
    const s = settlements.get(a.settlement_id);
    if (!s) throw new Error('Baixa sem origem disponível. Atualize os dados.');
    const reversal = list(raw.settlements).find(r => r.reversal_of === s.id && day(r.happened_on) <= cutoff);
    const allocation = {...a, amount:a.amount_minor, effectiveDate:day(s.happened_on),
      obligationId:obligation.id,itemId:obligation.id,settlementId:s.id,
      // A settlement can have several bank sources. Never invent a pairwise allocation.
      movementIds:list(raw.matches).filter(m => m.settlement_id === s.id).map(m => m.movement_id)};
    if (day(s.happened_on) > cutoff || reversal) {
      excluded.push({allocation,code:reversal?'allocation_cancelled':'after_cutoff',reason:reversal?'Baixa estornada.':'Baixa posterior ao corte.'});
    } else included.push(allocation);
  }
  const paid=sum(included), total=obligation.amount_minor;
  items[0].paid=paid;items[0].remaining=total-paid;
  return {obligationId:obligation.id,company:obligation.company,cutoff,total,paid,
    remaining:total-paid,items,included,excluded,legacyLinks:[]};
}

export function accountBalance(state, account, date, inclusive=true) {
  const tx=state.transactions.filter(t=>t.account===account.id && (inclusive?t.date<=date:t.date<date))
    .sort((a,b)=>a.date.localeCompare(b.date)||a.sourceSequence-b.sourceSequence);
  // Prefer an actual statement observation; never replace a missing balance with zero.
  const index=tx.findLastIndex(t=>Number.isSafeInteger(t.reportedBalance));
  if(index>=0) return tx[index].reportedBalance+tx.slice(index+1).reduce((n,t)=>n+t.amount,0);
  if(!account.openingConfirmed || !account.openingOn || (inclusive?date<account.openingOn:date<=account.openingOn))return null;
  return account.opening+tx.filter(t=>t.date>=account.openingOn).reduce((n,t)=>n+t.amount,0);
}
