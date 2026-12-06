import {createTimeWindow} from './time-window-ui.js';
import {financialHierarchy,CLASSIFICATION_STATES} from './financial-hierarchy.js';
import {statementOrder} from './statement-model.js';
import {MONTHS} from './data.js';
import {planningBook,planningSummary,planningHistoryRange} from './planning-book-model.js';
import {planningCoverageHTML} from './planning-book-ui.js';
import {presetRange,validDate,bucketCount,moveDate,rangeDays} from './range-model.js';
import {flowReconciliation} from './flow-reconciliation-model.js';

export function createPeriodSheet(a,context){
  const {esc,money,fullDate,icon,btn}=a;
  let period=a.state.dataset?.defaultCashbookPreset==='history'?'monthly':'daily',preset=a.state.dataset?.defaultCashbookPreset||(a.state.dataset?'month':'week'),range=null,draft=null,error='',historyCompany=null,historyAccount=null;
  const presets=[['today','Hoje'],['next30','Próximos 30 dias'],['day','Dia selecionado'],['week','Semana'],['month','Mês'],['quarter','Trimestre'],['semester','Semestre'],['year','Ano'],['twelve','Últimos 12 meses'],['history','Todos os registros'],['custom','Personalizado']];
  const expanded=new Set(['plan:incoming','plan:outgoing']);
  let includeInitial=true,renderedCells=null,settingsOpen=false,columnAnchor=null;
  const transactionSource=(t,amount=Math.abs(t.amount),note='')=>({kind:t.imported?'transaction':t.obligation?'obligation':'day',id:t.imported?t.id:t.obligation||t.date,date:t.date,label:t.description,amount,note,account:t.account});
  const allocationSource=e=>transactionSource(e.transaction,e.amount,[CLASSIFICATION_STATES[e.status],e.part?'Parcela '+e.index+'/'+e.parts:'',e.label].filter(Boolean).join(' · '));
  const navigationHistory=[];
  const rememberRange=()=>{const r=currentRange(),last=navigationHistory.at(-1);if(last?.company===a.company&&last.period===period&&last.range.start===r.start&&last.range.end===r.end)return;navigationHistory.push({company:a.company,range:{...r},period,preset,selected:context.selected,columnAnchor});if(navigationHistory.length>20)navigationHistory.shift();};
  const rangeName=r=>r.start===r.end?fullDate(r.start):r.start.slice(0,7)===r.end.slice(0,7)?(r.start.endsWith('-01')&&r.end===presetRange('month',r.start).end?'':r.start.slice(8)+'–'+r.end.slice(8)+' ')+MONTHS[Number(r.start.slice(5,7))-1]+' '+r.start.slice(0,4):r.start.endsWith('-01-01')&&r.end===r.start.slice(0,4)+'-12-31'?r.start.slice(0,4):fullDate(r.start)+' — '+fullDate(r.end);
  function restoreRange(index){const old=navigationHistory[index];if(!old||old.company!==a.company)return;navigationHistory.length=index;period=old.period;commit(old.range,old.preset);context.pick(old.selected);columnAnchor=old.columnAnchor;windowControl.reset();refresh('[data-sheet-rollup]');}
  const windowControl=createTimeWindow(a,{id:'sheet',native:true,range:currentRange,previewData(d){const grouping=rangeDays(d)<=730?'daily':bucketCount(d,'monthly')<=366?'monthly':'yearly';return {baseInterval:{timeUnit:grouping==='daily'?'day':grouping==='monthly'?'month':'year',count:1},rows:planningBook(a.state,a.company,d,grouping,a.account,a.NOW).map(p=>({timestamp:Date.parse(p.start+'T00:00:00Z'),incoming:p.incoming,outgoing:-p.outgoing,balance:p.closing}))};},refresh:()=>refresh('[data-window-mode]'),preview(next){for(const key of ['start','end']){const field=document.querySelector('[data-range-'+key+']');if(field)field.value=next[key];}},apply(next,meta){rememberRange();if(meta.reason==='resize')period=rangeDays(next)<=93?'daily':bucketCount(next,'monthly')<=36?'monthly':'yearly';commit(next);refresh('[data-range-start]');}});
  function path(){const entries=navigationHistory.map((x,i)=>({...x,index:i})).filter(x=>x.company===a.company).slice(-3);return `<nav class="sheet-path" aria-label="Caminho do período">${entries.map(x=>`<button data-sheet-ancestor="${x.index}" title="Restaurar ${esc(fullDate(x.range.start)+' — '+fullDate(x.range.end))}">${esc(rangeName(x.range))}</button><span aria-hidden="true">/</span>`).join('')}<span class="path-current">${esc(rangeName(currentRange()))}</span></nav>`;}
  const labels={daily:'Dia',monthly:'Mês',yearly:'Ano'};
  const format=n=>n==null?'—':money(n).replace('R$','').trim();
  const weekday=d=>new Intl.DateTimeFormat('pt-BR',{weekday:'short',timeZone:'UTC'}).format(new Date(d+'T12:00:00Z')).replace('.','');
  function currentRange(){
    if(!range||(preset==='history'&&(historyCompany!==a.company||historyAccount!==a.account))){
      const fallback=presetRange('month',context.selected);
      range=preset==='history'?planningHistoryRange(a.state,a.company,a.account,fallback):presetRange(preset,context.selected);
      historyCompany=a.company;historyAccount=a.account;
    }
    return range;
  }
  function periods(account=a.account){return planningBook(a.state,a.company,currentRange(),period,account,a.NOW);}
  function commit(next,nextPreset='custom'){
    if(!validDate(next.start)||!validDate(next.end)){error='Preencha as duas datas válidas (a partir de 1900).';return false;}
    if(next.start>next.end){error='A data final deve ser igual ou posterior à data inicial.';return false;}
    if(bucketCount(next,'yearly')>366){error='Reduza o intervalo para exibir até 366 anos.';return false;}
    let adjusted=false;
    if(period==='daily'&&bucketCount(next,period)>366){period='monthly';adjusted=true;}
    if(period==='monthly'&&bucketCount(next,period)>366){period='yearly';adjusted=true;}
    range={...next};preset=nextPreset;draft=null;error='';historyCompany=a.company;historyAccount=a.account;context.pick(range.start);columnAnchor=range.start;
    if(adjusted)a.toast('Agrupamento ajustado para manter a leitura do intervalo completo.');
    return true;
  }
  function applyDraft(){const ok=commit(draft||currentRange());if(ok){navigationHistory.length=0;windowControl.reset();}refresh(ok?'[data-sheet-apply]':'[data-range-start]');return ok;}
  function rangeFields(){
    const applied=currentRange(),values=draft||applied;
    return `<div class="range-fields"><label>Período<select data-range-preset aria-label="Atalho de período">${presets.map(([key,label])=>`<option value="${key}" ${preset===key?'selected':''}>${label}</option>`).join('')}</select></label><label>De<input type="date" min="1900-01-01" max="9999-12-31" value="${esc(values.start)}" data-range-start aria-label="Data inicial"></label><label>Até<input type="date" min="1900-01-01" max="9999-12-31" value="${esc(values.end)}" data-range-end aria-label="Data final"></label>${btn('Aplicar','data-sheet-apply="1"','primary')}</div>${error?`<p class="range-error" role="alert">${esc(error)}</p>`:''}`;
  }
  const timelineControls=()=>`<details class="sheet-period-settings" data-sheet-settings ${settingsOpen?'open':''}><summary>Ajustar intervalo pela linha do tempo</summary><div class="sheet-timeline">${windowControl.render()}${navigationHistory.length?path():''}</div></details>`;
  const rangeControls=()=>`<div class="sheet-range-controls">${rangeFields()}${timelineControls()}</div>`;
  const reconciliation=()=>flowReconciliation(a.state,a.company,currentRange(),a.account);
  const columnLabel=p=>period==='daily'?fullDate(p.key):period==='monthly'?MONTHS[Number(p.key.slice(5))-1]+' '+p.key.slice(0,4):p.key;
  const isTodayColumn=p=>Boolean(a.NOW&&p.start<=a.NOW&&a.NOW<=p.end);
  const columnClass=p=>[period==='daily'&&p.key===context.selected?'selected-col':'',isTodayColumn(p)?'today-col':''].filter(Boolean).join(' ');
  const todayLabel=()=>period==='daily'?'Hoje':period==='monthly'?'Mês atual':'Ano atual';
  function todayGuide(columns){
    if(!a.NOW)return '';
    const visible=columns.some(isTodayColumn);
    const note=visible?`${todayLabel()} em verde. O dia selecionado mantém a marca azul.`:'Hoje está fora do período exibido. Você pode ir para hoje mesmo sem extrato.';
    return `<div class="sheet-today-guide ${visible?'in-period':'outside-period'}"><div><span class="sheet-today-chip">Hoje · ${fullDate(a.NOW)}</span><span>${note}</span></div>${btn(visible?'Localizar hoje':'Ir para hoje','data-sheet-today="1"')}</div>`;
  }

  function rows(columns){
    const result=[];
    const section=(label,cls='')=>result.push({label,section:true,cls});
    const row=(label,key,cls='',roll='sum',source=columns,extra={})=>{
      const values=source.map(p=>p[key]);
      result.push({label,cls,values,sourceColumns:source,total:roll==='first'?values[0]:roll==='last'?values.at(-1):values.reduce((s,v)=>s+v,0),...extra});
    };
    function movementRows(label,key,source,bank='all',classify=true,omitTotal=false,hierarchy=null){
      const incoming=key==='incoming',id=`real:${bank}:${key}`;
      const tx=source.flatMap(p=>p.transactions).filter(t=>incoming?t.amount>0:t.amount<0).sort(statementOrder);
      if(!omitTotal)row(label,key,incoming?'entry-row':'exit-row','sum',source,{toggle:id,count:tx.length,scopeAccount:bank==='all'?a.account:bank,sources:tx.map(t=>transactionSource(t))});
      if(!omitTotal&&!expanded.has(id))return;
      if(!tx.length)return;
      if(!classify){
        for(const t of tx)result.push({label:t.description,sub:fullDate(t.date),cls:'sheet-detail '+(incoming?'entry-row':'exit-row'),detail:true,target:t.imported?{kind:'transaction',id:t.id}:{kind:'day',id:t.date},scopeAccount:bank,sources:[transactionSource(t)],values:columns.map(p=>t.date>=p.start&&t.date<=p.end?Math.abs(t.amount):0),total:Math.abs(t.amount)});
        return;
      }
      const direction=hierarchy||financialHierarchy(a.state,a.company,tx,{includeInitial}).find(d=>d.id===key);
      for(const family of direction.families){
        const familyId=id+':family:'+family.id;
        result.push({label:family.label,cls:'sheet-family '+(incoming?'entry-row':'exit-row'),family:true,classification:true,scopeAccount:bank==='all'?a.account:bank,toggle:familyId,count:family.count,
          sources:family.entries.map(allocationSource),sub:family.groups.length+' classificação(ões)',values:columns.map(p=>family.entries.filter(e=>e.transaction.date>=p.start&&e.transaction.date<=p.end).reduce((n,e)=>n+e.amount,0)),total:family.total});
        if(!expanded.has(familyId))continue;
        for(const group of family.groups){
        const groupId=id+':category:'+group.id;
        result.push({label:group.label,cls:'sheet-category '+(incoming?'entry-row':'exit-row'),classification:true,scopeAccount:bank==='all'?a.account:bank,toggle:groupId,count:group.count,
          sources:group.entries.map(allocationSource),sub:[group.initial?group.initial+' inicial(is)':'',group.reviewed?group.reviewed+' revisado(s)':''].filter(Boolean).join(' · '),
          values:columns.map(p=>group.entries.filter(e=>e.transaction.date>=p.start&&e.transaction.date<=p.end).reduce((n,e)=>n+e.amount,0)),total:group.total});
        if(!expanded.has(groupId))continue;
        for(const entry of group.entries){
          const t=entry.transaction,obligation=a.get('obligations',t.obligation),account=a.get('accounts',t.account);
          result.push({label:obligation?.party||t.description,sub:`${fullDate(t.date)} · ${account?.name||'Conta'} · ${CLASSIFICATION_STATES[entry.status]}${entry.part?' · Parcela '+entry.index+'/'+entry.parts+' de '+money(Math.abs(t.amount)):''}${entry.line?.competence?' · Competência '+entry.line.competence:''}${entry.line?.asset?' · Ativo: '+(a.get('assets',entry.line.asset)?.name||'Vínculo a conferir'):''}${entry.line?.contract?' · Contrato: '+(a.get('contracts',entry.line.contract)?.title||'Vínculo a conferir'):''}`,
            cls:'sheet-detail sheet-allocation '+(incoming?'entry-row':'exit-row'),detail:true,target:t.imported?{kind:'transaction',id:t.id}:obligation?{kind:'obligation',id:obligation.id}:{kind:'day',id:t.date},
            sources:[allocationSource(entry)],values:columns.map(p=>t.date>=p.start&&t.date<=p.end?entry.amount:0),total:entry.amount});
        }
        }
      }
      return direction;
    }

    const unit=period==='daily'?'dia':period==='monthly'?'mês':'ano';
    row('Saldo inicial','opening','balance-row','first');
    for(const account of a.scope('accounts').filter(x=>a.account==='all'||x.id===a.account)){
      const bankPeriods=periods(account.id);
      section('CONTA · '+account.name+(account.label&&a.scope('accounts').filter(x=>x.name===account.name).length>1?' · '+account.label:''));
      movementRows('Entradas','incoming',bankPeriods,account.id,false);
      movementRows('Saídas','outgoing',bankPeriods,account.id,false);
    }
    section('TOTAL DO CAIXA');
    row('Movimento do '+unit,'movement','movement-row');
    row('Saldo final','closing','closing-row','last');
    const planSources=[];
    const planTotal=(label,sources,cls,explanation,lineType,extra={})=>result.push({label,cls,classification:true,scopeAccount:a.account,sources,explanation,lineType,
      values:columns.map(p=>sources.filter(s=>s.date>=p.start&&s.date<=p.end).reduce((n,s)=>n+s.amount,0)),total:sources.reduce((n,s)=>n+s.amount,0),...extra});
    const planDirections=financialHierarchy(a.state,a.company,columns.flatMap(p=>p.transactions),{includeInitial});
    for(const [label,key,incoming] of [['Entradas','incoming',true],['Saídas','outgoing',false]]){
      const direction=planDirections.find(d=>d.id===key),toggle='plan:'+key;
      const sources=(direction?.entries||[]).map(allocationSource);
      planTotal('PLANO DE CONTAS · '+label.toLocaleUpperCase('pt-BR'),sources,'plan-direction '+(incoming?'entry-row':'exit-row'),
        'Soma dos valores listados neste recorte, incluindo os que estão em A classificar. Cada parcela entra uma única vez no subtotal.','Subtotal de '+label.toLocaleLowerCase('pt-BR'),{planDirection:true,toggle});
      if(expanded.has(toggle))movementRows(label,key,columns,'all',true,true,direction);
      planSources.push(...sources.map(s=>({...s,amount:incoming?s.amount:-s.amount,note:label+' · '+s.note})));
    }
    planTotal('Resultado do período',planSources,'plan-result','Entradas registradas no período menos saídas registradas no período. O saldo inicial não participa deste resultado.','Resultado do período');
    section('DIFERENÇAS A CONFERIR');
    for(const direction of reconciliation().directions){
      const incoming=direction.id==='incoming';
      const movementSources=direction.transactions.map(t=>transactionSource(t));
      const settledSources=direction.entries.map(e=>({kind:e.kind||'obligation',id:e.obligation.id,transactionId:e.transaction.id,date:e.transaction.date,account:e.transaction.account,label:e.obligation.title,amount:e.amount,note:(incoming?'Recebimento':'Pagamento')+' confirmado · '+(e.item.name||'Item da obrigação')}));
      const differenceSources=direction.unmatched.map(e=>({...transactionSource(e.transaction,e.amount,'Parte sem destinação válida a uma obrigação'),transactionId:e.transaction.id}));
      const sources=differenceSources,amount=sources.reduce((n,s)=>n+s.amount,0);
      result.push({label:incoming?'Entradas sem vínculo':'Saídas sem vínculo',cls:'difference-row'+(amount===0?' is-clear':''),
        explanation:'Parte dos movimentos ainda sem recebimento ou pagamento válido vinculado. Transferências e outras operações podem ter tratamento próprio.',
        comparison:{incoming,movements:movementSources,settled:settledSources,issues:direction.issues},scopeAccount:a.account,sources,
        paymentTransactions:direction.transactions.map(t=>t.id),values:columns.map(p=>sources.filter(s=>s.date>=p.start&&s.date<=p.end).reduce((n,s)=>n+s.amount,0)),total:amount});
    }
    return result;
  }
  function target(p){return period==='daily'?`data-open="day" data-id="${p.key}"`:`data-sheet-drill="${p.key}"`;}
  function widerHistory(){const r=currentRange(),rank={daily:0,monthly:1,yearly:2};return navigationHistory.findLastIndex(x=>x.company===a.company&&x.range.start<=r.start&&x.range.end>=r.end&&(x.range.start<r.start||x.range.end>r.end||rank[x.period]>rank[period]));}
  function headerZoom(direction){
    const r=currentRange();
    if(direction==='in'){
      const columns=periods(),anchor=columnAnchor||context.selected,chosen=columns.find(p=>p.start<=anchor&&p.end>=anchor)||columns[0];
      click(period==='daily'?{sheetDrillDay:chosen.key}:{sheetDrill:chosen.key});return;
    }
    const previous=widerHistory();if(previous>=0){restoreRange(previous);return;}
    if(period==='yearly')return;
    const next=rangeDays(r)===1&&period==='daily'?presetRange('month',r.start):{start:r.start.slice(0,4)+'-01-01',end:r.end.slice(0,4)+'-12-31'};
    period=rangeDays(r)===1&&period==='daily'?'daily':period==='daily'?'monthly':'yearly';
    commit(next,period==='daily'?'month':'custom');windowControl.reset();refresh('[data-sheet-zoom="out"]');
  }
  function fromHeader(action,selector){
    const before=document.querySelector('.sheet-grid-tools')?.getBoundingClientRect().top;
    action();
    const head=document.querySelector('.sheet-grid-tools');
    if(head&&before!==undefined)window.scrollBy({top:head.getBoundingClientRect().top-before,behavior:'instant'});
    document.querySelector(selector)?.focus({preventScroll:true});
  }
  function render(){
    const columns=periods(),data=rows(columns),title=period==='daily'?'Fluxo por dia':period==='monthly'?'Fluxo por mês':'Fluxo por ano';
    const help=period==='daily'?'Dias nas colunas · clique para abrir o dia':period==='monthly'?'Meses nas colunas · clique para abrir os dias do mês':'Anos nas colunas · clique para abrir os meses do ano';
    renderedCells={columns,data,company:a.company,account:a.account};
    let sectionKey='resumo';
    const cellAttrs=(col,label)=>`data-grid-cell data-grid-col="${col}" tabindex="-1" aria-label="${esc(label)}"`;
    const body=data.map((r,rowIndex)=>{
      if(r.section||r.planDirection)sectionKey=r.label;
      if(r.section)return `<tr class="sheet-section ${r.cls||''}"><th scope="row">${esc(r.label)}</th>${columns.map(p=>`<td class="${columnClass(p)}"></td>`).join('')}<td class="period-total"></td></tr>`;
      if(r.notice)return `<tr class="sheet-empty-detail"><td colspan="${columns.length+2}">${esc(r.label)}</td></tr>`;
      const attrs=r.target?`data-open="${r.target.kind}" data-id="${esc(r.target.id)}"`:'';
      const heading=r.toggle?`<button class="sheet-expand" data-sheet-toggle="${esc(r.toggle)}" aria-expanded="${expanded.has(r.toggle)}" aria-label="${expanded.has(r.toggle)?'Recolher':'Expandir'} ${esc(r.label)}${r.toggle.startsWith('real:all')?' · '+(a.account==='all'?'todas as contas':esc(a.get('accounts',a.account)?.name||'Conta')):r.toggle.startsWith('real:')?' · '+esc(a.get('accounts',r.toggle.split(':')[1])?.name||''):''}">${icon(expanded.has(r.toggle)?'down':'chevron')}<span>${esc(r.label)}${r.sub?`<small class="sheet-category-status">${esc(r.sub)}</small>`:''}</span>${r.count!=null?`<small>${r.count}</small>`:''}</button>`:r.detail?`<button class="sheet-detail-link" ${attrs} title="${esc(r.label+' · '+r.sub)}"><b>${esc(r.label)}</b><small>${esc(r.sub)}</small></button>`:esc(r.label);
      return `<tr role="row" data-grid-row="${esc(sectionKey+':'+(r.toggle||(r.target?r.target.id+':'+r.label+':'+r.sub:r.label)))}" class="${r.cls||''}"><th role="rowheader" ${cellAttrs(0,r.label)} scope="row" ${r.detail?'class="sheet-detail-label"':''}>${heading}</th>${columns.map((p,i)=>`<td role="gridcell" ${cellAttrs(i+1,r.label+' · '+columnLabel(p)+': '+(r.values[i]==null?'Sem saldo confirmado':money(r.values[i])))} class="money ${columnClass(p)}"><button data-open="sheet-cell" data-id="${rowIndex}:${i}" tabindex="-1">${r.values[i]==null?'<span class="unknown">—</span>':r.values[i]===0?'<span class="zero">'+format(0)+'</span>':format(r.values[i])}</button></td>`).join('')}<td role="gridcell" ${cellAttrs(columns.length+1,r.label+' · Total do intervalo: '+(r.total==null?'Sem saldo confirmado':money(r.total)))} class="money period-total"><button data-open="sheet-cell" data-id="${rowIndex}:total" tabindex="-1">${format(r.total)}</button></td></tr>`;
    }).join('');
    return `<section class="panel workbook-panel" data-grid-anchor="${esc(columnAnchor||currentRange().start)}" data-sheet-context="${esc([a.company,a.account,period,currentRange().start,currentRange().end].join('|'))}"><div class="sheet-caption"><div><span class="sheet-badge">LIVRO CAIXA</span><h2>${title}</h2><p>${help}</p></div><div class="sheet-legend"><span>Valores registrados · R$</span></div></div><div class="sheet-grid-tools" aria-label="Período, contas e colunas"><div class="sheet-query-fields">${rangeFields()}<label>Contas de movimento<select aria-label="Filtrar conta" data-account><option value="all">Todas as contas</option>${a.scope('accounts').map(x=>`<option value="${x.id}" ${a.account===x.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></label></div><div class="sheet-column-tools"><span class="sheet-column-label">Coluna</span><div class="grid-column-nav" role="group" aria-label="Navegar pelas colunas"><button type="button" data-grid-pan="-1" aria-label="Coluna anterior" title="Coluna anterior">‹</button><select data-grid-jump aria-label="Coluna selecionada">${columns.map(p=>`<option value="${p.key}">${esc(columnLabel(p))}</option>`).join('')}</select><button type="button" data-grid-pan="1" aria-label="Próxima coluna" title="Próxima coluna">›</button></div><div class="grid-scale" role="group" aria-label="Escala das colunas"><button type="button" class="grid-scale-zoom" data-sheet-zoom="out" aria-label="Menos detalhe: voltar à visão mais ampla" title="Voltar à visão mais ampla" ${period==='yearly'&&widerHistory()<0?'disabled':''}>−</button>${Object.entries(labels).map(([key,label])=>`<button data-sheet-period="${key}" class="${period===key?'active':''}" aria-pressed="${period===key}" ${bucketCount(currentRange(),key)>366?'disabled title="Reduza o intervalo para usar esta escala"':''}>${label}</button>`).join('')}<button type="button" class="grid-scale-zoom" data-sheet-zoom="in" aria-label="Mais detalhe: abrir período selecionado" title="${period==='yearly'?'Abrir meses do ano selecionado':period==='monthly'?'Abrir dias do mês selecionado':'Abrir o dia selecionado'}">+</button></div><div class="grid-drill-actions">${navigationHistory.length?`<button type="button" data-sheet-rollup="1">Voltar ao recorte anterior</button>`:''}</div><button type="button" data-grid-focus aria-pressed="false">Ampliar planilha</button>${btn('Exportar grade','data-book-export="1"','','download')}<span data-grid-visible aria-live="polite"></span></div>${timelineControls()}<div data-grid-rail aria-hidden="true" tabindex="-1"><div></div></div></div><div class="grid-formula-bar"><span data-grid-selection aria-live="polite">Selecione uma célula para conferir o valor e sua origem.</span><button type="button" data-grid-open disabled>Abrir detalhe</button></div><div class="sheet-scroll"><table class="cash-sheet" role="grid" aria-label="Fluxo de caixa por ${labels[period].toLowerCase()}" aria-describedby="grid-key-guide"><thead><tr role="row" data-grid-row="header"><th role="columnheader" ${cellAttrs(0,'Descrição / conta')} scope="col" class="sheet-label"><span>Descrição / conta</span></th>${columns.map((p,i)=>`<th role="columnheader" ${cellAttrs(i+1,columnLabel(p))} data-period-key="${p.key}" data-period-start="${p.start}" data-period-end="${p.end}" data-period-label="${esc(columnLabel(p))}" scope="col" class="${columnClass(p)}"><button class="sheet-column-open" ${period==='daily'?`data-sheet-drill-day="${p.key}" data-id="${p.key}"`:target(p)} ${isTodayColumn(p)?`data-sheet-current="1" aria-current="${period==='daily'?'date':'true'}"`: ''} aria-label="Abrir ${esc(columnLabel(p))}${isTodayColumn(p)?' · '+todayLabel():''}"><b>${period==='daily'?p.key.slice(8)+'/'+p.key.slice(5,7):period==='monthly'?MONTHS[Number(p.key.slice(5))-1].slice(0,3):p.key}</b><small>${period==='daily'?weekday(p.key)+' · '+p.key.slice(0,4):period==='monthly'?p.key.slice(0,4):'Ver meses'}</small>${!p.complete?'<small class="sheet-missing-tag">'+(p.coverage.some(c=>c.status==='full'||c.status==='partial')?'Extrato parcial':(a.state._v48?'Cobertura a conferir':'Sem extrato'))+'</small>':''}${isTodayColumn(p)?`<small class="sheet-today-tag">${todayLabel()}</small>`:''}${p.transactions.length||p.obligations.length||p.forecasts.length||p.tasks.length?'<i class="day-dot"></i>':''}<span class="sheet-header-cue" aria-hidden="true">+</span></button></th>`).join('')}<th role="columnheader" ${cellAttrs(columns.length+1,'Total do intervalo')} scope="col" class="period-total" title="Movimentos somados no intervalo. Saldos mostram a posição inicial ou final.">Total<small>do intervalo</small></th></tr></thead><tbody>${body}</tbody></table></div><div class="sheet-reading-line">— = saldo sem cobertura confirmada. ${includeInitial?'Inclui classificações iniciais a revisar.':'Classificações iniciais ficam em A classificar.'}</div><details class="sheet-reading-notes"><summary>Opções e informações de leitura</summary><div class="grid-key-guide" id="grid-key-guide">Clique para selecionar; Enter ou duplo clique abre a composição. Setas navegam pelas células.</div><label class="sheet-classification-option"><input type="checkbox" data-sheet-initial ${includeInitial?'checked':''}> Incluir classificações iniciais (a revisar)</label><div class="sheet-detail-guide"><span>Detalhamento do plano de contas</span><div class="sheet-depth-actions" role="group" aria-label="Nível das linhas">${[['groups','Grupos'],['categories','Classificações'],['entries','Lançamentos']].map(([key,label])=>btn(label,`data-sheet-depth="${key}"`)).join('')}${expanded.size?btn('Recolher tudo','data-sheet-collapse="1"'):''}</div></div>${todayGuide(columns)}${planningCoverageHTML(a,currentRange())}<p class="sheet-note">O plano gerencial usa as classificações do Indexador, sujeitas a revisão. Saldo inicial + movimento = saldo final. Obrigações pendentes permanecem em Obrigações.</p></details></section>`;
  }
  function dialog(kind,id){
    if(kind!=='sheet-cell'||!renderedCells)return null;
    const [rowToken,colToken]=String(id).split(':'),{columns,data,company,account}=renderedCells;
    if(company!==a.company||account!==a.account)return null;
    const r=data[Number(rowToken)],all=colToken==='total',p=all?{...currentRange(),key:'total'}:columns[Number(colToken)];
    if(!r||!p||r.section||r.notice)return null;
    const value=all?r.total:r.values[Number(colToken)],scopeAccount=r.scopeAccount||a.account;
    const source=r.sources?.filter(x=>x.date>=p.start&&x.date<=p.end);
    const hasPayments=r.paymentTransactions?.some(id=>{const t=a.get('transactions',id);return t&&t.date>=p.start&&t.date<=p.end;});
    const explain=r.explanation||(source?'Soma dos valores listados neste recorte. Parcelas mostram apenas o valor desta classificação. Abrir uma fonte não confirma classificação, pagamento ou conciliação.':r.cls==='movement-row'?'Entradas registradas menos saídas registradas no intervalo.':r.cls==='balance-row'?'Saldo de abertura da primeira data consultada. Não é a soma dos saldos diários.':r.cls==='reference-row'?'Última posição conhecida de cada conta até o fim consultado; as datas-base podem ser diferentes.':r.cls==='projection-row'?'Saldo de referência mais compromissos em aberto elegíveis após a base de cada conta. Previsões do histórico ficam fora.':'Saldo de fechamento da última data consultada. Não é a soma dos saldos diários.');
    const sourceColumns=r.sourceColumns||columns,scoped=all?planningSummary(sourceColumns):sourceColumns[Number(colToken)];
    const selectedSources=list=>(list||[]).filter(x=>x.date>=p.start&&x.date<=p.end),sum=list=>list.reduce((n,x)=>n+x.amount,0);
    const comparison=r.comparison,matched=comparison?selectedSources(comparison.settled):[];
    const equation=comparison?`<p class="cell-explanation">${comparison.incoming?'Entradas':'Saídas'}: ${money(sum(selectedSources(comparison.movements)))} − ${comparison.incoming?'recebimentos':'pagamentos'} vinculados: ${money(sum(matched))} = sem vínculo: ${money(value)}.</p>${matched.length?`<details><summary>${comparison.incoming?'Recebimentos':'Pagamentos'} vinculados</summary><div class="cell-sources">${matched.map(x=>`<button class="cell-source" data-open="obligation" data-id="${esc(x.id)}"><span>${esc(x.label)}<small>${fullDate(x.date)} · ${esc(x.note)}</small></span><strong>${money(x.amount)}</strong></button>`).join('')}</div></details>`:''}${comparison.issues.some(x=>x.transaction.date>=p.start&&x.transaction.date<=p.end)?'<p class="cell-explanation">Há destinações inválidas que precisam de revisão no histórico.</p>':''}`:'';

    return {heading:'Composição da célula',wide:true,body:`<div class="grid-cell-detail"><span class="eyebrow">${esc(a.get('companies',a.company)?.name)} · ${scopeAccount==='all'?'Todas as contas':esc(a.get('accounts',scopeAccount)?.name)}</span><h2>${esc(r.label)}</h2><p>${fullDate(p.start)} — ${fullDate(p.end)}</p><div class="cell-value">${value==null?'Sem saldo confirmado':money(value)}</div><p class="cell-explanation">${explain}</p>${equation}${source?`<div class="cell-sources">${source.map(x=>`<button class="cell-source" data-open="${x.kind}" data-id="${esc(x.id)}"><span>${esc(x.label)}<small>${fullDate(x.date)}${x.account?' · '+esc(a.get('accounts',x.account)?.name):''}${x.note?' · '+esc(x.note):''}</small><small>Fonte · ${esc(x.id)}</small></span><strong>${money(x.amount)}</strong></button>`).join('')||(r.comparison?'<p>Não há valor sem vínculo nos movimentos deste recorte.</p>':'<p>Nenhum item registrado nesta célula. Ausência de extrato não comprova movimento zero.</p>')}</div>`:`<p>Entradas registradas: ${money(scoped.incoming)} · Saídas registradas: ${money(scoped.outgoing)}</p>${(scoped.references||[]).map(x=>`<p>${esc(a.get('accounts',x.account)?.name)} · base ${x.date?fullDate(x.date):'desconhecida'} · ${x.amount==null?'Sem saldo confirmado':money(x.amount)}</p>`).join('')}<div class="cell-sources">${scoped.transactions.map(t=>`<button class="cell-source" data-open="${t.imported?'transaction':t.obligation?'obligation':'day'}" data-id="${esc(t.imported?t.id:t.obligation||t.date)}"><span>${esc(t.description)}<small>${fullDate(t.date)} · ${esc(a.get('accounts',t.account)?.name)} · ${esc(t.id)}</small></span><strong>${money(t.amount)}</strong></button>`).join('')}</div>`}${hasPayments?btn('Conferir pagamentos / recebimentos',`data-sheet-payments="${rowToken}:${colToken}"`,'primary'): limitNote(r)}${scoped.complete?'':planningCoverageHTML({...a,account:scopeAccount},p)}<p class="cell-explanation">Feche o painel para voltar à mesma célula. O intervalo, as contas e os totais da planilha são preservados.</p></div>`};
  }
  const limitNote=r=>r.classification?'<p class="cell-explanation">Classificação gerencial do movimento. Não confirma a baixa de uma obrigação.</p>':'';
  function refresh(selector){
    const panel=document.querySelector('.workbook-panel'),top=panel?.getBoundingClientRect().top,scroll=panel?.querySelector('.sheet-scroll'),left=scroll?.scrollLeft||0,y=scroll?.scrollTop||0,previousContext=panel?.dataset?.sheetContext;
    a.render();
    const next=document.querySelector('.workbook-panel'),nextScroll=next?.querySelector('.sheet-scroll');
    if(nextScroll&&previousContext===next?.dataset?.sheetContext){nextScroll.scrollLeft=left;nextScroll.scrollTop=y;}
    if(next&&top!==undefined)window.scrollBy({top:next.getBoundingClientRect().top-top,behavior:'instant'});
    next?.querySelector(selector)?.focus({preventScroll:true});
  }
  function click(d){
    if(windowControl.click(d))return true;
    if(d.sheetPayments&&renderedCells){
      const [rowToken,colToken]=d.sheetPayments.split(':'),r=renderedCells.data[Number(rowToken)],p=colToken==='total'?currentRange():renderedCells.columns[Number(colToken)];
      if(renderedCells.company!==a.company||renderedCells.account!==a.account||!r||!p)return true;
      const allowed=new Set(r.paymentTransactions||[]),ids=reconciliation().transactions.filter(t=>allowed.has(t.id)&&t.date>=p.start&&t.date<=p.end).map(t=>t.id);
      if(ids.length)a.openPaymentTransactions?.(ids,{cutoff:currentRange().end,label:'Conferência do Fluxo · '+fullDate(p.start)+' — '+fullDate(p.end)});
      return true;
    }
    if(d.sheetZoom){fromHeader(()=>headerZoom(d.sheetZoom),`[data-sheet-zoom="${d.sheetZoom}"]`);return true;}
    if(d.sheetHeaderShift){fromHeader(()=>windowControl.click({windowOwner:'sheet',windowAction:Number(d.sheetHeaderShift)>0?'next':'previous'}),`[data-sheet-header-shift="${d.sheetHeaderShift}"]`);return true;}
    if(d.sheetAncestor!==undefined){restoreRange(Number(d.sheetAncestor));return true;}
    if(d.sheetRollup){if(navigationHistory.at(-1)?.company===a.company){restoreRange(navigationHistory.length-1);return true;}const r=currentRange();if(rangeDays(r)===1){period='daily';commit(presetRange('month',r.start),'month');}else if(period==='daily'){period='monthly';commit(presetRange('year',r.start),'year');}else{period='yearly';commit({start:r.start.slice(0,4)+'-01-01',end:r.end.slice(0,4)+'-12-31'});}refresh('[data-sheet-rollup]');return true;}
    if(d.sheetDrillDay){const r=currentRange();if(r.start!==d.sheetDrillDay||r.end!==d.sheetDrillDay||period!=='daily'){rememberRange();period='daily';commit({start:d.sheetDrillDay,end:d.sheetDrillDay},'day');windowControl.reset();refresh('[data-sheet-rollup]');}a.open?.('day',d.sheetDrillDay);return true;}
    if(d.sheetToday){
      if(!periods().some(isTodayColumn)){period='daily';commit({start:a.NOW,end:a.NOW},'today');refresh('[data-sheet-current]');return true;}
      const scroll=document.querySelector('.workbook-panel .sheet-scroll'),button=scroll?.querySelector('[data-sheet-current]');
      if(scroll&&button){
        const box=scroll.getBoundingClientRect(),cell=button.getBoundingClientRect(),label=scroll.querySelector('.sheet-label')?.getBoundingClientRect().width||0,total=scroll.querySelector('thead .period-total');
        const end=total&&getComputedStyle(total).position==='sticky'?total.getBoundingClientRect().width:0;
        const center=box.left+label+(box.width-label-end)/2;
        scroll.scrollLeft+=cell.left+cell.width/2-center;
        button.focus({preventScroll:true});
      }
      return true;
    }
    if(d.sheetApply){applyDraft();return true;}
    if(d.rangeShift){
      const r=currentRange(),direction=Number(d.rangeShift),months={month:1,quarter:3,semester:6,year:12,twelve:12}[preset];
      let next;if(months){const anchor=moveDate(preset==='twelve'?r.end:r.start,0,direction*months);next=presetRange(preset,anchor);}else{const delta=direction*rangeDays(r);next={start:moveDate(r.start,delta),end:moveDate(r.end,delta)};}
      commit(next,preset==='history'?'custom':preset);refresh(`[data-range-shift="${d.rangeShift}"]`);return true;
    }
    if(d.sheetPeriod){if(draft&&!commit(draft)){refresh('[data-range-start]');return true;}if(bucketCount(currentRange(),d.sheetPeriod)>366){a.toast('Reduza o intervalo para usar este agrupamento.');return true;}period=d.sheetPeriod;refresh(`[data-sheet-period="${period}"]`);return true;}
    if(d.sheetDepth){
      expanded.clear();
      for(const bank of ['all']){
        const source=periods(bank),tx=source.flatMap(p=>p.transactions);
        for(const direction of financialHierarchy(a.state,a.company,tx,{includeInitial})){
          const id=`real:${bank}:${direction.id}`;expanded.add(id);expanded.add('plan:'+direction.id);
          if(d.sheetDepth==='groups')continue;
          for(const family of direction.families){expanded.add(id+':family:'+family.id);if(d.sheetDepth==='entries')for(const group of family.groups)expanded.add(id+':category:'+group.id);}
        }
      }
      refresh(`[data-sheet-depth="${d.sheetDepth}"]`);return true;
    }
    if(d.sheetToggle){expanded.has(d.sheetToggle)?expanded.delete(d.sheetToggle):expanded.add(d.sheetToggle);refresh(`[data-sheet-toggle="${CSS.escape(d.sheetToggle)}"]`);return true;}
    if(d.sheetCollapse){expanded.clear();refresh(`[data-sheet-period="${period}"]`);return true;}
    if(d.sheetDrill){const chosen=periods().find(p=>p.key===d.sheetDrill);if(chosen){rememberRange();period=d.sheetDrill.length===4?'monthly':'daily';commit({start:chosen.start,end:chosen.end});windowControl.reset();refresh(`[data-sheet-period="${period}"]`);const scroll=document.querySelector('.sheet-scroll');if(scroll){scroll.scrollLeft=0;scroll.scrollTop=0;}}return true;}
    if(d.bookExport){
      const columns=periods(),data=rows(columns),safe=v=>{let value=String(v);if(!/^-?\d+,\d{2}$/.test(value))value=value.replace(/^[=+@-]/,"'$&");return '"'+value.replaceAll('"','""')+'"';};
      const csv=[[a.state.dataset?'FLUXO DE CAIXA · MOVIMENTOS':'DEMONSTRAÇÃO · DADOS FICTÍCIOS'],[a.get('companies',a.company).name,a.account==='all'?'Todas as contas':a.get('accounts',a.account).name],['Período',fullDate(currentRange().start),fullDate(currentRange().end)],['Tipo de linha','Descrição / conta',...columns.map(columnLabel),'Período exibido'],['Informação','Cobertura',...columns.map(p=>p.complete?'Completa':p.coverage.some(c=>c.status==='full'||c.status==='partial')?'Parcial':(a.state._v48?'Cobertura a conferir':'Sem extrato')),'Saldos desconhecidos em branco'],...data.filter(r=>!r.notice).map(r=>r.section?['Seção',r.label]:[r.lineType||(r.detail?'Lançamento / parcela':r.family?'Subtotal do grupo':r.classification?'Subtotal da classificação':'Resumo / total'),r.label+(r.sub?' · '+r.sub:''),...r.values.map(v=>v==null?'':(v/100).toFixed(2).replace('.',',')),r.total==null?'':(r.total/100).toFixed(2).replace('.',',')])];
      a.download(`Livro-caixa-${period}-${columns[0].start}-${columns.at(-1).end}.csv`,'\ufeff'+csv.map(r=>r.map(safe).join(';')).join('\r\n'),'text/csv;charset=utf-8');a.toast('Grade exportada com o período, a conta e os detalhes exibidos.');return true;
    }
    return false;
  }
  function change(e){
    if(windowControl.change(e))return true;
    if(e.target.hasAttribute('data-sheet-initial')){includeInitial=e.target.checked;refresh('[data-sheet-initial]');return true;}
    if(e.target.hasAttribute('data-range-start')||e.target.hasAttribute('data-range-end')){draft??={...currentRange()};draft[e.target.hasAttribute('data-range-start')?'start':'end']=e.target.value;error='';return true;}
    if(e.target.hasAttribute('data-range-preset')){const nextPreset=e.target.value;navigationHistory.length=0;windowControl.reset();if(nextPreset==='custom'){preset='custom';draft={...currentRange()};refresh('[data-range-start]');return true;}const ids=new Set(a.scope('accounts').map(x=>x.id)),dates=[...a.state.transactions.filter(t=>ids.has(t.account)).map(t=>t.date),...a.scope('obligations').map(o=>o.due)];commit(nextPreset==='today'?{start:a.NOW,end:a.NOW}:nextPreset==='next30'?{start:a.NOW,end:moveDate(a.NOW,29)}:nextPreset==='history'?planningHistoryRange(a.state,a.company,a.account,presetRange('month',context.selected)):presetRange(nextPreset,context.selected,dates),nextPreset);refresh('[data-range-preset]');return true;}
    return false;
  }
  function snapshotContext(){
    const applied=currentRange();
    return structuredClone({version:1,company:a.company,account:a.account,period,preset,range:applied,draft,error,historyCompany,historyAccount,includeInitial,settingsOpen,columnAnchor,selected:context.selected,expanded:[...expanded],navigationHistory,window:windowControl.snapshotContext()});
  }
  function restoreContext(snapshot){
    if(snapshot?.version!==1||snapshot.company!==a.company||snapshot.account!==a.account||!['daily','monthly','yearly'].includes(snapshot.period)||!presets.some(([key])=>key===snapshot.preset))return false;
    const next=snapshot.range;
    if(!next||!validDate(next.start)||!validDate(next.end)||next.start>next.end||bucketCount(next,snapshot.period)>366||!validDate(snapshot.selected))return false;
    if(!Array.isArray(snapshot.expanded)||!Array.isArray(snapshot.navigationHistory)||!windowControl.restoreContext(snapshot.window))return false;
    const saved=structuredClone(snapshot);
    period=saved.period;preset=saved.preset;range=saved.range;draft=saved.draft;error=saved.error||'';
    historyCompany=saved.historyCompany;historyAccount=saved.historyAccount;
    includeInitial=!!saved.includeInitial;settingsOpen=!!saved.settingsOpen;columnAnchor=saved.columnAnchor;
    expanded.clear();saved.expanded.forEach(key=>expanded.add(key));
    navigationHistory.splice(0,navigationHistory.length,...saved.navigationHistory);
    renderedCells=null;context.pick(saved.selected);return true;
  }
  document.addEventListener('toggle',e=>{if(e.target.matches?.('[data-sheet-settings]'))settingsOpen=e.target.open;},true);
  document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('[data-range-start],[data-range-end]')){e.preventDefault();draft??={...currentRange()};draft[e.target.hasAttribute('data-range-start')?'start':'end']=e.target.value;applyDraft();}});
  return {render,dialog,snapshotContext,restoreContext,mount:windowControl.mount,dispose:windowControl.dispose,focusColumn(start,end=start){if(!columnAnchor||columnAnchor<start||columnAnchor>end)columnAnchor=start;},controls:()=>rangeControls(),get includeInitial(){return includeInitial},set includeInitial(value){includeInitial=!!value},query:()=>({...currentRange()}),buckets:(grouping='monthly')=>planningBook(a.state,a.company,currentRange(),grouping,a.account,a.NOW),drillRange(next){rememberRange();period='daily';if(commit(next)){windowControl.reset();}return range;},click,change,input:windowControl.input,pointer:windowControl.pointer,keydown:windowControl.keydown,setRange(next){navigationHistory.length=0;windowControl.reset();period=rangeDays(next)<=93?'daily':'monthly';return commit(next)},summary:()=>planningSummary(periods()),daily(window='week'){navigationHistory.length=0;windowControl.reset();period='daily';preset=window;range=null;draft=null;error='';}};
}
