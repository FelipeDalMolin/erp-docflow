import {obligationDocuments} from '../workspace-v47/inventory-model.js';
import {dailyBook} from '../workspace-v47/workbook-model.js';
import {flowReconciliation} from '../workspace-v47/flow-reconciliation-model.js';
import {classificationSummary} from '../workspace-v47/classification-model.js';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {projectState} from '../workspace-v47/projection.js';
import {obligationSettlement} from '../workspace-v47/settlement-model.js';
import {transactionSettlement} from '../workspace-v47/record-presentation.js';
import {planningBook,planningSummary} from '../workspace-v47/planning-book-model.js';
import {overviewData} from '../workspace-v47/overview-model.js';
import {withBalanceEvents} from '../workspace-v47/balance-events.js';
import {createWorkspace} from '../workspace-v47/bridge.js';
import {raw,company,companies} from './workspace-fixture.js';
const project=(data=raw)=>projectState(structuredClone(data),company,companies,'2026-12-05');
const range={start:'2026-12-01',end:'2026-12-31'};
beforeEach(()=>{vi.stubGlobal('ResizeObserver',class {observe(){}disconnect(){}});if(!CSS.escape)CSS.escape=s=>s;});
afterEach(()=>{document.body.innerHTML='';vi.unstubAllGlobals();});

it('preserves partial settlement and reversals at the selected cutoff without inventing source allocation pairs',()=>{
  const state=project(),ob=state.obligations[0];
  expect(obligationSettlement(state,ob,'2026-12-03').paid).toBe(0);
  const paid=obligationSettlement(state,ob,'2026-12-04');
  expect([paid.paid,paid.remaining]).toEqual([50000,30000]);
  expect(paid.included[0].transactionId).toBeUndefined();
  expect(paid.included[0].movementIds).toEqual(['m2','m3']);
  expect(transactionSettlement(state,state.transactions[1],'2026-12-05').paid).toBe(40000);
  state._v48.settlements.push({id:'r',method:'reversal',reversal_of:'s',happened_on:'2026-12-08'});
  expect(obligationSettlement(state,ob,'2026-12-07').paid).toBe(50000);
  expect(obligationSettlement(state,ob,'2026-12-08').paid).toBe(0);
});

it('keeps unknown balances null and shares movements, obligations and forecasts across daily and monthly views',()=>{
  const state=project();
  const daily=planningBook(state,company,range,'daily','all','2026-12-05');
  const month=planningSummary(planningBook(state,company,range,'monthly','all','2026-12-05'));
  const summary=planningSummary(daily);
  expect(summary.opening).toBeNull();expect(daily[1].closing).toBeNull();expect(daily[2].closing).toBe(150000);
  expect([month.incoming,month.outgoing,month.movement,month.closing]).toEqual([90000,50000,40000,140000]);
  expect(summary.transactions.map(t=>t.id)).toEqual(month.transactions.map(t=>t.id));
  expect(month.dueOut).toBe(80000);expect(month.pendingOut).toBe(30000);expect(month.forecastIn).toBe(20000);
  expect(month.complete).toBe(false);
  const graph=withBalanceEvents(overviewData(state,company,range,['bank']),state,company,range);
  expect(graph.points[0].total).toBeNull();
  expect(graph.points.find(p=>p.transaction?.id==='m1').total).toBeNull();
  expect(graph.points.find(p=>p.transaction?.id==='m2').total).toBe(150000);
  expect(graph.points.at(-1).total).toBe(140000);
});

it('opens all four cashbook views and a source detail through the original components',()=>{
  const root=document.createElement('div');root.className='v47-surface';document.body.append(root);
  const callbacks={notify:vi.fn(),navigate:vi.fn(),open:vi.fn(),html:vi.fn()};
  const workspace=createWorkspace(root,{state:structuredClone(raw),company,companies,view:'flow',today:'2026-12-05'},callbacks);
  try{
    expect(root.textContent).toContain('Fluxo de caixa');
    for(const view of ['ledger','compare','annual','daily']){
      const button=root.querySelector(`[data-book-view="${view}"]`);expect(button).not.toBeNull();button.click();
      expect(root.textContent).not.toContain('NaN');expect(root.textContent).not.toContain('undefined');
    }
    root.querySelector('[data-book-view="ledger"]').click();
    const source=root.querySelector('[data-open="transaction"]');expect(source).not.toBeNull();source.click();
    expect(callbacks.open).toHaveBeenCalledWith('transaction',expect.any(String));
  }finally{workspace.dispose();}
});

it('shows commitments, tasks, forecasts and the original calendar on Home',()=>{
  const root=document.createElement('div');root.className='v47-surface';document.body.append(root);
  const workspace=createWorkspace(root,{state:structuredClone(raw),company,companies,view:'home',today:'2026-12-05'},{notify:vi.fn(),navigate:vi.fn(),open:vi.fn(),html:vi.fn()});
  try{
    expect(root.textContent).toContain('Conferir documento');expect(root.textContent).toContain('Compromisso de teste');
    root.querySelector('[data-home-view="calendar"]').click();
    expect(root.querySelector('.calendar-shell')).not.toBeNull();expect(root.textContent).not.toContain('undefined');
  }finally{workspace.dispose();}
});


it('uses the same observed balance and explicit payment matches in the calendar and reconciliation',()=>{
  const state=project();
  const days=dailyBook(state,company,'2026-12','all','2026-12-05');
  expect(days.find(d=>d.date==='2026-12-02').closing).toBeNull();
  expect(days.find(d=>d.date==='2026-12-04').closing).toBe(140000);
  const flow=flowReconciliation(state,company,range);
  expect(flow.directions.find(d=>d.id==='outgoing').settled).toBe(50000);
  expect(flow.directions.find(d=>d.id==='outgoing').difference).toBe(0);
  expect(flow.directions.find(d=>d.id==='incoming').difference).toBe(90000);
});

it('reads reviewed item composition from server records without treating a draft as reviewed',()=>{
  const data=structuredClone(raw);
  data.categories=[{id:'cat',name:'Servi\u00e7os',family:'Opera\u00e7\u00e3o'}];
  data.movement_classifications=[{id:'classification',movement_id:'m1',status:'reviewed',version:1}];
  data.movement_classification_lines=[{id:'line',classification_id:'classification',amount_minor:90000,category_id:'cat',purpose:'revenue',competence:'2026-12-01'}];
  data.classification_documents=[{line_id:'line',document_id:'doc'}];
  let state=project(data),summary=classificationSummary(state,company,state.transactions);
  expect(summary.groups[0].incoming).toBe(90000);
  expect(summary.groups[0].transactions).toEqual(['m1']);
  expect(summary.unallocated).toBe(50000);
  expect(state.classification.records.m1.lines[0].competence).toBe('2026-12');
  expect(state.classification.records.m1.lines[0].documents).toEqual(['doc']);
  data.movement_classifications[0].status='draft';state=project(data);
  summary=classificationSummary(state,company,state.transactions);
  expect(summary.groups).toEqual([]);expect(summary.unallocated).toBe(140000);
});

it('creates a task in the selected calendar day and retains context on return',()=>{
  const root=document.createElement('div');document.body.append(root);
  const callbacks={notify:vi.fn(),navigate:vi.fn(),open:vi.fn(),html:vi.fn()};
  const config={state:structuredClone(raw),company,companies,view:'home',today:'2026-12-05'};
  let workspace=createWorkspace(root,config,callbacks);
  try{
    root.querySelector('[data-home-view="calendar"]').click();
    root.querySelector('[data-cal-day="2026-12-07"]').click();
    root.querySelector('[data-calendar-add="task"]').click();
    expect(callbacks.open).toHaveBeenCalledWith('newtask','date:2026-12-07');
    const previous=root.innerHTML;
    workspace.update({...config,state:{...config.state,audit:[{event:'unrelated'}],jobs:[{status:'running'}]}});
    expect(root.innerHTML).toBe(previous);
    workspace.dispose();workspace=createWorkspace(root,config,callbacks);
    expect(root.querySelector('[data-panel-day-date]').value).toBe('2026-12-07');
  }finally{workspace.dispose();}
});

it('retains document sources and confirmed links when projecting an obligation with parcels',()=>{
  const data=structuredClone(raw);
  data.documents=[{id:'source',filename:'source.pdf',review_state:'accepted'},{id:'support',filename:'support.pdf',review_state:'pending'}];
  data.obligations[0].source_document_id='source';
  data.links=[{document_id:'support',obligation_id:'ob'}];
  data.tasks[0].document_id='source';
  const state=project(data);
  expect(obligationDocuments(state,state.obligations[0]).map(d=>d.id)).toEqual(['source','support']);
  expect(state.tasks[0].doc).toBe('source');
});
