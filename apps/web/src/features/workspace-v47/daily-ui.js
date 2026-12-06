import {movementExportRows} from './settlement-export.js';
import {financialPresentation,presentationHTML} from './record-presentation.js';
import {obligationControl} from './control-model.js';
import {financialHierarchyHTML} from './financial-hierarchy-ui.js';
import {obligationCategory} from './financial-hierarchy.js';
import {planningBook,planningSummary,planningRemaining,planningPaid} from './planning-book-model.js';
import {planningCoverageHTML} from './planning-book-ui.js';
import {statementOrder} from './statement-model.js';
import {MONTHS,total} from './data.js';
import {bucketCount,validDate} from './range-model.js';
import {monthDays} from './workbook-model.js';
import {createPeriodSheet} from './period-ui.js';

export function createCashbook(a) {
  const {esc,money,date,fullDate,icon,btn,pill,link,panel,empty,stat}=a;
  let selected=a.state.dataset?.defaultDate||'2026-07-18',mode='daily',ledgerGrouped=true,paymentSelection=false,paymentContext='',paymentPage=1;
  const paymentIds=new Set();
  const periodSheet=createPeriodSheet(a,{get selected(){return selected},pick,controls});
  const rangeLabel=()=>{const r=periodSheet.query();return fullDate(r.start)+' — '+fullDate(r.end)};
  const book=()=>planningBook(a.state,a.company,{start:a.month+'-01',end:monthDays(a.month).at(-1)},'daily',a.account,a.NOW);
  const getDay=()=>{if(selected.slice(0,7)!==a.month)selected=a.month+'-01';return book().find(d=>d.date===selected)||book()[0]};
  const daysOptions=()=>monthDays(a.month).map(d=>`<option value="${d}" ${d===selected?'selected':''}>${fullDate(d)}</option>`).join('');
  const weekday=d=>new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')).replace('.','');
  function pick(value) {selected=value;a.setMonth(value.slice(0,7));}
  function controls(suffix='page'){return `<div class="day-picker"><button data-book-shift="-1" aria-label="Dia anterior">${icon('back')}</button><label class="sr-only" for="book-date-${suffix}">Dia selecionado</label><input id="book-date-${suffix}" type="date" value="${selected}" data-book-day><button data-book-shift="1" aria-label="Próximo dia">${icon('chevron')}</button></div>`}
  function homeDay(){const d=getDay();return `<section class="home-daily"><div><span class="eyebrow">Sua mesa de trabalho</span><h2>O dia em detalhe</h2><p>${weekday(d.date)} · ${fullDate(d.date)} · ${d.transactions.length} movimento(s), ${d.obligations.length} vencimento(s), ${d.tasks.filter(t=>!t.done).length} tarefa(s) abertas</p></div><div class="home-daily-actions">${controls()}${btn('Abrir dia',`data-open="day" data-id="${d.date}"`,'','chevron')}${btn('Ver planilha diária','data-book-go="daily"','','flow')}</div></section>`}
  const obligationStatus=o=>{const c=obligationControl(a.state,o,a.NOW);return {label:c?.label||'Cancelada',tone:({overdue:'red',deviation:'red',verify:'amber',due:'amber',planned:'blue',resolved:'green'})[c?.group]||'blue'};};
  const amount=value=>value==null?'—':money(value);
  function classificationOption(){return `<label class="fh-option"><input type="checkbox" data-book-initial ${periodSheet.includeInitial?'checked':''}> Incluir classificações iniciais (a revisar)</label>`;}
  function financialTotals(s){return `<div class="book-totals planning-totals"><div><span>Saldo inicial</span><strong>${amount(s.opening)}</strong></div><div class="income"><span>Total de entradas</span><strong>${money(s.incoming)}</strong></div><div class="expense"><span>Total de saídas</span><strong>${money(s.outgoing)}</strong></div><div class="closing"><span>Saldo final</span><strong>${amount(s.closing)}</strong></div></div>`;}
  function annual(){
    const grouping=bucketCount(periodSheet.query(),'monthly')<=366?'monthly':'yearly';
    return panel('Resumo do período','Abra uma linha para ver sua composição na planilha. Meses e anos parciais respeitam De/Até.',`<div class="table-wrap"><table class="annual"><thead><tr><th>Período / cobertura</th><th>Entradas registradas</th><th>Saídas registradas</th><th>A receber</th><th>A pagar</th><th>Saldo realizado</th><th>Referência</th><th>Projeção</th></tr></thead><tbody>${periodSheet.buckets(grouping).map(f=>`<tr><td><button class="textbtn" data-book-range-start="${f.start}" data-book-range-end="${f.end}">${grouping==='monthly'?MONTHS[Number(f.key.slice(5))-1]+' '+f.key.slice(0,4):f.key}</button><small>${fullDate(f.start)} — ${fullDate(f.end)} · ${f.complete?'Cobertura completa':f.coverage.some(c=>c.status==='full'||c.status==='partial')?'Extrato parcial':'Sem extrato'}</small></td><td class="money incoming">${money(f.incoming)}</td><td class="money outgoing">${money(f.outgoing)}</td><td class="money">${money(f.pendingIn)}</td><td class="money">${money(f.pendingOut)}</td><td class="money">${amount(f.closing)}</td><td class="money">${amount(f.reference)}</td><td class="money">${amount(f.projected)}</td></tr>`).join('')}</tbody></table></div>`);
  }
  function comparison(f){
    const directions=[['in','A receber'],['out','A pagar']];
    const body=directions.map(([kind,label])=>{
      const groups=new Map();
      for(const o of f.obs.filter(o=>o.kind===kind)){const category=obligationCategory(a.state,a.company,o);if(!groups.has(category.id))groups.set(category.id,{...category,items:[]});groups.get(category.id).items.push(o);}
      if(!groups.size)return '';
      return `<details class="fh-direction" open><summary>${label}</summary>${[...groups.values()].map(g=>`<details class="fh-category"><summary>${esc(g.label)} · ${g.items.length} obrigação(ões)</summary><div class="table-wrap"><table><thead><tr><th>Vencimento</th><th>Obrigação / origem</th><th>Previsto</th><th>Realizado</th><th>Em aberto</th><th>Situação</th></tr></thead><tbody>${g.items.sort((x,y)=>x.due.localeCompare(y.due)).map(o=>`<tr><td>${date(o.due)}</td><td><button class="textbtn" data-open="obligation" data-id="${esc(o.id)}">${esc(o.title)}</button><small>${esc(o.party)}</small></td><td class="money">${money(total(o))}</td><td class="money">${money(planningPaid(a.state,o,periodSheet.query().end))}</td><td class="money">${money(planningRemaining(a.state,o,periodSheet.query().end))}</td><td>${pill(obligationStatus(o).label,obligationStatus(o).tone)}</td></tr>`).join('')}<tr><th colspan="2">Subtotal</th><td class="money">${money(g.items.reduce((n,o)=>n+total(o),0))}</td><td class="money">${money(g.items.reduce((n,o)=>n+planningPaid(a.state,o,periodSheet.query().end),0))}</td><td class="money">${money(g.items.reduce((n,o)=>n+planningRemaining(a.state,o,periodSheet.query().end),0))}</td><td></td></tr></tbody></table></div></details>`).join('')}</details>`;
    }).join('');
    return panel('Previsto × realizado','A receber / A pagar · Classificação · Obrigações. A classificação da obrigação é própria; não é presumida a partir de um pagamento.',`<div class="financial-hierarchy"><p class="fh-note">Obrigações ainda sem classificação ficam em A classificar. Composições mistas e pagamentos parciais aguardam distribuição, sem rateio automático.</p>${body||empty('Sem obrigações no período','Crie uma obrigação a partir de um modelo.')}</div>`);
  }
  function paymentScope(view=periodSheet.summary()){
    const context=JSON.stringify([a.company,view.start,view.end,a.account]);
    if(paymentContext!==context){paymentIds.clear();paymentPage=1;paymentContext=context;}
    const rows=[...new Map(view.transactions.filter(t=>!t.archiveReason).map(t=>[t.id,t])).values()].sort(statementOrder),allowed=new Set(rows.map(t=>t.id));
    for(const id of paymentIds)if(!allowed.has(id))paymentIds.delete(id);
    const pages=Math.max(1,Math.ceil(rows.length/40));paymentPage=Math.max(1,Math.min(paymentPage,pages));
    return {rows,pages,visible:rows.slice((paymentPage-1)*40,paymentPage*40),cutoff:view.end};
  }
  function paymentList(view){
    const scope=paymentScope(view);
    return `<div class="ledger-payment-selection"><p class="annotation">Selecione os lançamentos e confira seus destinos. Cada movimento aparece uma vez, mesmo quando sua classificação tem várias parcelas.</p><div class="ledger-payment-toolbar"><span><strong>${paymentIds.size}</strong> de ${scope.rows.length} lançamento(s) selecionado(s)</span><div>${btn('Selecionar esta página','data-book-payment-all="1"')}${btn('Limpar seleção','data-book-payment-clear="1"')}${btn('Conciliar selecionados',`data-book-payment-confirm="1" ${paymentIds.size?'':'disabled'}`,'primary')}</div></div><div class="table-wrap"><table><thead><tr><th>Selecionar</th><th>Data / lançamento</th><th>Conta</th><th class="money">Valor bancário</th><th>Destinação</th><th>Ação</th></tr></thead><tbody>${scope.visible.map(t=>`<tr><td data-label="Selecionar"><input type="checkbox" data-book-payment-select="${esc(t.id)}" aria-label="Selecionar ${esc(t.description)}" ${paymentIds.has(t.id)?'checked':''}></td><td data-label="Lançamento"><button class="textbtn" data-open="transaction" data-id="${esc(t.id)}">${esc(t.description)}</button><small>${fullDate(t.date)}</small></td><td data-label="Conta">${esc(a.get('accounts',t.account)?.name||'Conta não identificada')}</td><td data-label="Valor bancário" class="money ${t.amount<0?'outgoing':'incoming'}">${money(t.amount)}</td><td data-label="Destinação">${presentationHTML(a,financialPresentation(a.state,'transaction',t,scope.cutoff),{compact:true})}</td><td>${btn('Conciliar pagamento',`data-book-payment-one="${esc(t.id)}"`)}</td></tr>`).join('')}</tbody></table>${scope.rows.length?'':empty('Sem lançamentos no período','Ajuste o intervalo ou a conta para consultar os extratos.')}</div>${scope.pages>1?`<nav class="ledger-payment-pagination" aria-label="Páginas dos lançamentos para conciliar">${btn('Anterior',`data-book-payment-page="${paymentPage-1}" ${paymentPage===1?'disabled':''}`)}<span>Página ${paymentPage} de ${scope.pages}</span>${btn('Próxima',`data-book-payment-page="${paymentPage+1}" ${paymentPage===scope.pages?'disabled':''}`)}</nav>`:''}</div>`;
  }
  function openPayments(ids){
    const scope=paymentScope(),allowed=new Set(scope.rows.map(t=>t.id)),chosen=[...new Set(ids)].filter(id=>allowed.has(id));
    if(!chosen.length){a.toast('Selecione um lançamento do período e da conta exibidos.');return;}
    a.openPaymentTransactions?.(chosen,{cutoff:scope.cutoff,label:'Fluxo de caixa · '+rangeLabel()});
  }
  function flow(){
    getDay();
    const view=periodSheet.summary(),includeInitial=periodSheet.includeInitial;
    paymentScope(view);
    const toolbar=`<div class="toolbar book-toolbar"><div class="segments" aria-label="Visualização do fluxo">${[['daily','Planilha'],['ledger','Lançamentos'],['compare','Previsto × realizado'],['annual','Resumo do período']].map(([key,label])=>`<button data-book-view="${key}" class="${mode===key?'active':''}" aria-pressed="${mode===key}">${label}</button>`).join('')}</div>${mode!=='daily'?`<div class="filters"><select aria-label="Filtrar conta" data-account><option value="all">Todas as contas</option>${a.scope('accounts').map(x=>`<option value="${x.id}" ${a.account===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select>${btn('Exportar lançamentos','data-book-export-ledger="1"','','download')}</div>`:''}</div>`;
    const content=mode==='daily'?periodSheet.render():mode==='ledger'?panel(rangeLabel(),'Entradas / Saídas · Grupo · Classificação · Lançamentos.',`<div class="ledger-payment-toolbar">${paymentSelection?'':btn(ledgerGrouped?'Ver lista cronológica':'Agrupar por classificação','data-book-ledger-layout="1"')}${btn(paymentSelection?'Voltar à consulta':'Selecionar pagamentos',`data-book-payment-mode="1" aria-pressed="${paymentSelection}"`,paymentSelection?'':'primary')}</div>`+(paymentSelection?paymentList(view):ledgerGrouped?financialHierarchyHTML(a,view.transactions,{includeInitial,paymentActions:true}):a.transactionTable([...view.transactions].sort(statementOrder),true))+classificationOption()):mode==='compare'?comparison({obs:view.obligations}):annual()+panel('Classificações do período',rangeLabel()+' · mesmo recorte e contas do resumo.',financialHierarchyHTML(a,view.transactions,{includeInitial})+classificationOption());
    return a.titleBlock('Fluxo de caixa','Saldo e movimentos, com a origem de cada valor.',btn('Adicionar','data-open="add"','primary','plus'),'Financeiro · livro caixa')+toolbar+(mode==='daily'?'':`<section class="panel workbook-panel">${periodSheet.controls()}</section>`)+(mode==='daily'?'':financialTotals(view))+content+(mode==='daily'?'':planningCoverageHTML(a,{start:view.start,end:view.end}));
  }
  function exportLedger(){
    const view=periodSheet.summary(),safe=v=>{let value=String(v??'');if(!/^-?\d+,\d{2}$/.test(value))value=value.replace(/^[=+@-]/,"'$&");return '"'+value.replaceAll('"','""')+'"';};
    const rows=[['FLUXO DE CAIXA · MOVIMENTOS REGISTRADOS'],['Período',view.start,view.end],['Conta',a.account==='all'?'Todas as contas':a.get('accounts',a.account)?.name],['ID','Data do extrato','Descrição','Conta','Valor bancário em reais','Obrigações com destinação','IDs das alocações','Destinado no corte em reais','Sem destinação em reais','Vínculo legado a conferir'],...movementExportRows(a.state,view.transactions.slice().sort(statementOrder),view.end).map(t=>[t.transactionId,t.date,t.description,a.get('accounts',t.accountId)?.name,(t.bankAmount/100).toFixed(2).replace('.',','),t.obligationIds.join(' | '),t.allocationIds.join(' | '),(t.allocatedAmount/100).toFixed(2).replace('.',','),(t.unallocatedAmount/100).toFixed(2).replace('.',','),t.legacyObligationId])];
    a.download(`Fluxo-${view.start}-${view.end}.csv`,'\ufeff'+rows.map(r=>r.map(safe).join(';')).join('\r\n'),'text/csv;charset=utf-8');a.toast('Exportado o mesmo período e as contas exibidas.');
  }
  function dayDetail(id){pick(id);a.render();const d=getDay();return {heading:'Visualização diária',wide:true,body:`<div class="day-detail-head"><div><span class="eyebrow">${esc(a.get('companies',a.company).name)} · ${a.account==='all'?'Todas as contas':esc(a.get('accounts',a.account).name)}</span><h2>${fullDate(d.date)} <small>${weekday(d.date)}</small></h2></div>${controls('dialog')}</div>${planningCoverageHTML(a,{start:d.date,end:d.date})}${financialTotals(d)}<div class="day-detail-grid"><div><div class="drawer-section"><h3>Movimentos realizados <span class="count-badge">${d.transactions.length}</span></h3>${financialHierarchyHTML(a,d.transactions,{includeInitial:periodSheet.includeInitial})}</div><div class="drawer-section"><h3>Previsões a confirmar <span class="count-badge">${d.forecasts.length}</span></h3><p class="annotation">Sugestões separadas dos saldos e das obrigações.</p>${d.forecasts.map(f=>link(f.title,'forecast',f.id,`${money(f.amount*f.direction)} · ${f.label}`,'calendar')).join('')||'<p class="annotation">Nenhuma previsão disponível nesta data.</p>'}</div><div class="drawer-section"><h3>Obrigações com vencimento no dia <span class="count-badge">${d.obligations.length}</span></h3>${d.obligations.map(o=>link(o.title,'obligation',o.id,`${money(total(o))} · ${obligationStatus(o).label} · em aberto ${money(planningRemaining(a.state,o,periodSheet.query().end))}`,'calendar')).join('')||'<p class="annotation">Nenhum vencimento cadastrado para esta data.</p>'}</div></div><div><div class="drawer-section"><h3>Tarefas do dia <span class="count-badge">${d.tasks.length}</span></h3>${d.tasks.map(t=>link(t.title,'task',t.id,`${t.owner} · ${t.done?'Concluída':'A fazer'}`,'task')).join('')||'<p class="annotation">Nenhuma tarefa com prazo nesta data.</p>'}</div><div class="callout">${icon('info')}<span>Vencimento, realização financeira e tarefa têm datas próprias. Os valores bancários só mudam quando existe um movimento.</span></div>${btn('Adicionar neste contexto','data-open="add"','primary','plus')}</div></div>`}}
  function redrawDay(){a.render();if(a.current?.kind==='day'){a.current.id=selected;a.draw()}}
  function click(d){
    if(d.bookPaymentMode){paymentSelection=!paymentSelection;a.render();return true;}
    if(d.bookPaymentAll){paymentScope().visible.forEach(t=>paymentIds.add(t.id));a.render();return true;}
    if(d.bookPaymentClear){paymentIds.clear();a.render();return true;}
    if(d.bookPaymentPage){paymentPage=Number(d.bookPaymentPage)||1;a.render();return true;}
    if(d.bookPaymentOne){openPayments([d.bookPaymentOne]);return true;}
    if(d.bookPaymentConfirm){paymentScope();openPayments([...paymentIds]);return true;}
    if(d.bookExportLedger){exportLedger();return true;}if(d.bookRangeStart&&d.bookRangeEnd){periodSheet.drillRange({start:d.bookRangeStart,end:d.bookRangeEnd});mode='daily';a.render();return true;}if(d.bookLedgerLayout){ledgerGrouped=!ledgerGrouped;a.render();return true;}if(periodSheet.click(d))return true;if(d.bookGo){mode=d.bookGo;if(mode==='daily')periodSheet.daily();a.navigate('flow');return true}if(d.bookView){mode=d.bookView;a.render();return true}if(d.bookMonth){a.setMonth(d.bookMonth);selected=d.bookMonth+'-01';mode='daily';periodSheet.daily('month');a.render();return true}if(d.bookShift){const dt=new Date(selected+'T12:00:00Z');dt.setUTCDate(dt.getUTCDate()+Number(d.bookShift));pick(dt.toISOString().slice(0,10));redrawDay();return true}return false}
  function change(e){
    if(e.target.dataset?.bookPaymentSelect){const id=e.target.dataset.bookPaymentSelect,scope=paymentScope();if(scope.rows.some(t=>t.id===id)){e.target.checked?paymentIds.add(id):paymentIds.delete(id);}a.render();return true;}
    if(e.target.hasAttribute('data-book-initial')){periodSheet.includeInitial=e.target.checked;a.render();return true;}if(periodSheet.change(e))return true;if(e.target.hasAttribute('data-book-day')){if(e.target.value){pick(e.target.value);redrawDay()}return true}return false}
  function captureContext(){
    paymentScope();
    return {version:1,company:a.company,month:a.month,account:a.account,selected,mode,ledgerGrouped,paymentSelection,paymentContext,paymentPage,paymentIds:[...paymentIds],period:periodSheet.snapshotContext()};
  }
  function restoreContext(snapshot){
    if(snapshot?.version!==1||snapshot.company!==a.company||!['daily','ledger','compare','annual'].includes(snapshot.mode)||!validDate(snapshot.selected)||!/^\d{4}-(0[1-9]|1[0-2])$/.test(snapshot.month)||!Array.isArray(snapshot.paymentIds))return false;
    if(snapshot.account!=='all'&&!a.scope('accounts').some(account=>account.id===snapshot.account))return false;
    const previousAccount=a.account;a.setAccount(snapshot.account);
    if(!periodSheet.restoreContext(snapshot.period)){a.setAccount(previousAccount);return false;}
    selected=snapshot.selected;a.setMonth(snapshot.month);mode=snapshot.mode;ledgerGrouped=!!snapshot.ledgerGrouped;
    paymentSelection=!!snapshot.paymentSelection;paymentContext=snapshot.paymentContext;paymentPage=snapshot.paymentPage;
    paymentIds.clear();snapshot.paymentIds.forEach(id=>paymentIds.add(id));paymentScope();return true;
  }
  return {captureContext,restoreContext,showLedger(){mode='ledger';paymentSelection=false;},queryRange:()=>periodSheet.query(),flow,homeDay,click,change,mount:periodSheet.mount,dispose:periodSheet.dispose,focusColumn:periodSheet.focusColumn,windowInput:periodSheet.input,windowPointer:periodSheet.pointer,windowKeydown:periodSheet.keydown,openRange(range,account){mode='daily';a.setAccount(account);periodSheet.setRange(range)},selectDate(value){pick(value)},get selectedDate(){return getDay().date},dialog:(kind,id)=>periodSheet.dialog(kind,id)||(kind==='day'?dayDetail(id):null)};
}
