import {useEffect,useState} from 'react';
import {useApp} from './context';
import {api,query,money,day,statusLabels} from './api';
import type {Row} from './api';
import {Modal,ErrorBox,Source,Badge,Empty} from './ui';
import {EntityForm} from './Registry';
import {ObligationForm,SettlementForm} from './Finance';
import {Upload} from './Documents';
import {MovementClassification} from './MovementClassification';

const collections:Record<string,string>={transaction:'movements',obligation:'charges',task:'tasks',forecast:'forecasts',asset:'assets',contract:'contracts',party:'parties',company:'companies',account:'accounts',settlement:'settlements'};

export function WorkspaceActions(){
  const {state,company,session,reload,notify,navigate}=useApp();
  const [record,setRecord]=useState<Row|null>(null),[error,setError]=useState('');
  const close=()=>{setRecord(null);setError('');};
  useEffect(()=>{const listener=(event:Event)=>{const next=(event as CustomEvent).detail;setError('');
    if(next.kind==='document'){setRecord(null);navigate('/documents/'+next.id);}
    else if(next.kind==='toggle-task'){const t=state.tasks.find(t=>t.id===next.id);if(t)api('/tasks/'+t.id+'/status'+query(company),{method:'POST',body:JSON.stringify({status:t.status==='done'?'open':'done',expected_version:t.version})}).then(reload).then(()=>notify('Tarefa atualizada.')).catch(e=>notify(e.message));}
    else setRecord(next);};
    window.addEventListener('v48:open-record',listener);return()=>window.removeEventListener('v48:open-record',listener);},[navigate,state.tasks,company,reload,notify]);
  if(!record)return null;
  const kind=record.kind,id=record.id;
  const go=(path:string)=>{close();navigate(path);};
  if(kind==='document')return null;
  if(kind==='newobligation')return <ObligationForm onClose={close} source={typeof id==='string'&&id.startsWith('date:')?{fields:{due_on:id.slice(5)}}:undefined}/>;
  if(kind==='upload')return <Upload onClose={close}/>;
  if(kind==='classification'){const movement=state.movements.find(m=>m.id===id);return movement?<MovementClassification movement={movement} onClose={close}/>:null;}
  if(kind==='payments')return <SettlementForm onClose={close} initialMovements={state.movements.filter(m=>(Array.isArray(id)?id:[id]).includes(m.id))}/>;
  if(kind==='settle-charge')return <SettlementForm onClose={close} initialCharge={state.charges.find(c=>c.id===id)}/>;
  if(kind.startsWith('new-')||kind==='newtask'){
    const initial:Row={};
    if(typeof id==='string'&&id.startsWith('date:'))initial.due_on=id.slice(5);
    if(typeof id==='string'&&id.startsWith('context:')){
      const [,type,target]=id.split(':');
      const charge=type==='obligation'?state.charges.find(c=>c.id===target):null;
      const obligation=state.obligations.find(o=>o.id===charge?.obligation_id);
      if(charge)Object.assign(initial,{title:'Acompanhar '+charge.title,charge_id:charge.id,document_id:obligation?.source_document_id,contract_id:obligation?.contract_id,asset_id:obligation?.asset_id,due_on:charge.due_on});
      if(type==='forecast'){const forecast=state.forecasts.find(f=>f.id===target);if(forecast)Object.assign(initial,{title:'Acompanhar '+forecast.title,forecast_id:forecast.id,due_on:forecast.expected_on});}
    }
    return <EntityForm kind={kind==='newtask'?'tasks':kind.slice(4)} onClose={close} initial={initial}/>;
  }
  if(kind==='add')return <Modal title="Adicionar à operação" onClose={close}>
    <p className="muted">Envie uma fonte ou registre uma ação. O vínculo com o documento permanece no registro.</p>
    <div className="workspace-quick-grid">{[
      ['upload','Enviar documento','PDF ou imagem para leitura e revisão'],
      ['newobligation','Reconhecer obrigação','Contas a pagar ou receber, com parcelas'],
      ['new-forecasts','Criar previsão','Estimativa separada dos compromissos'],
      ['newtask','Criar tarefa','Prazo e contexto da próxima ação'],
      ['new-assets','Cadastrar ativo','Imóvel, veículo ou equipamento'],
      ['new-contracts','Cadastrar contrato','Partes, ativo, vigência e recorrência'],
      ['new-parties','Cadastrar pessoa','Pessoa física ou jurídica'],
      ['new-accounts','Cadastrar conta','Conta e referência do saldo inicial'],
    ].map(([key,title,description])=><button key={key} onClick={()=>setRecord({kind:key,id})}><strong>{title}</strong><small>{description}</small></button>)}</div>
  </Modal>;
  const collection=collections[kind],item=(kind==='company'?session.companies:state[collection]||[]).find(r=>r.id===id);
  if(!item)return <Modal title="Registro" onClose={close}><Empty title="Registro não encontrado nesta empresa">Atualize a consulta e confira a origem selecionada.</Empty></Modal>;
  const obligation=kind==='obligation'?state.obligations.find(o=>o.id===item.obligation_id):null;
  const title=item.title||item.name||item.description||'Baixa registrada';
  const classification=(state.movement_classifications||[]).find(c=>c.movement_id===id);
  const classificationLines=new Set((state.movement_classification_lines||[]).filter(l=>l.classification_id===classification?.id).map(l=>l.id));
  const classifiedDocs=new Set((state.classification_documents||[]).filter(l=>classificationLines.has(l.line_id)).map(l=>l.document_id));
  const documents=state.documents.filter(d=>(kind==='transaction'&&classifiedDocs.has(d.id))||d.id===(obligation?.source_document_id||item.document_id)||
    (state.links||[]).some(l=>l.document_id===d.id&&(l.asset_id===id||l.contract_id===id||l.party_id===id||l.obligation_id===obligation?.id)));
  const relatedObligations=state.charges.filter(c=>{const o=state.obligations.find(o=>o.id===c.obligation_id);return o&&(o.asset_id===id||o.contract_id===id||o.party_id===id);});
  const matches=(state.matches||[]).filter(m=>kind==='transaction'?m.movement_id===id:kind==='settlement'?m.settlement_id===id:(state.allocations||[]).some(a=>a.charge_id===id&&a.settlement_id===m.settlement_id));
  const settlementIds=new Set(matches.map(m=>m.settlement_id));
  if(kind==='settlement')settlementIds.add(id);
  const taskContext=kind==='task'?[['obligation',item.charge_id,'Parcela'],['forecast',item.forecast_id,'Previsão'],['contract',item.contract_id,'Contrato'],['asset',item.asset_id,'Ativo'],['account',item.account_id,'Conta']].filter(([,target])=>target):[];
  const sources=state.movements.filter(m=>matches.some(s=>s.movement_id===m.id));
  const charges=state.charges.filter(c=>(state.allocations||[]).some(a=>a.charge_id===c.id&&settlementIds.has(a.settlement_id)));
  async function toggle(){try{await api('/tasks/'+id+'/status'+query(company),{method:'POST',body:JSON.stringify({status:item!.status==='done'?'open':'done',expected_version:item!.version})});await reload();notify('Tarefa atualizada.');}catch(e){setError(String(e));}}
  return <Modal title={title} wide onClose={close}>
    <ErrorBox error={error}/>
    <div className="record-summary">
      {item.amount_minor!=null&&<strong className="record-amount">{money(item.amount_minor)}</strong>}
      {item.status&&<Badge value={item.status}/>}
      <dl className="record-fields">
        {Object.entries({Data:day(item.happened_on||item.due_on||item.expected_on),Competência:obligation?day(obligation.competence):null,
          Direção:statusLabels[item.direction],Conta:state.accounts.find(a=>a.id===item.account_id)?.name,
          'Em aberto':kind==='obligation'?money(item.balance_minor):null,
          'Disponível para conciliar':kind==='transaction'?money(item.available_minor):null,
          'Origem do extrato':kind==='transaction'?state.imports.find(i=>i.id===item.batch_id)?.filename:null,
          'Identificador na fonte':item.external_id,Observações:item.notes,
        }).filter(([,v])=>v&&v!=='—').map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
    </div>
    <div className="button-row">
      {kind==='transaction'&&<button onClick={()=>setRecord({kind:'classification',id})}>Composição e classificação</button>}
      {kind==='transaction'&&item.available_minor>0&&<button className="primary" onClick={()=>setRecord({kind:'payments',id:[id]})}>Conciliar pagamento</button>}
      {kind==='obligation'&&item.balance_minor>0&&<button className="primary" onClick={()=>setRecord({kind:'settle-charge',id})}>Registrar baixa</button>}
      {kind==='task'&&<button onClick={toggle}>{item.status==='done'?'Reabrir tarefa':'Concluir tarefa'}</button>}
      {kind==='forecast'&&<button onClick={()=>go('/planning')}>Revisar previsão e reconhecimento</button>}
      {kind==='contract'&&<button onClick={()=>go('/contracts')}>Gerenciar contrato e recorrência</button>}
    </div>
    {taskContext.length>0&&<section className="record-section"><h3>Contexto da tarefa</h3>{taskContext.map(([targetKind,target,label])=><button className="record-link" key={targetKind} onClick={()=>setRecord({kind:targetKind,id:target})}>{label} · abrir registro relacionado</button>)}</section>}
    {documents.length>0&&<section className="record-section"><h3>Documentos de origem</h3>{documents.map(d=><div key={d.id}>{d.filename} <Source id={d.id}/></div>)}</section>}
    {sources.length>0&&kind!=='transaction'&&<section className="record-section"><h3>Fontes bancárias das baixas</h3>{sources.map(m=><button className="record-link" key={m.id} onClick={()=>setRecord({kind:'transaction',id:m.id})}>{day(m.happened_on)} · {m.description}<strong>{money(m.amount_minor)}</strong></button>)}</section>}
    {(['transaction','settlement'].includes(kind)?charges:relatedObligations).length>0&&<section className="record-section"><h3>Obrigações relacionadas</h3>{(['transaction','settlement'].includes(kind)?charges:relatedObligations).map(c=><button className="record-link" key={c.id} onClick={()=>setRecord({kind:'obligation',id:c.id})}>{c.title} · {day(c.due_on)}<strong>{money(c.amount_minor)}</strong></button>)}</section>}
    {kind==='transaction'&&charges.length>1&&<p className="muted">As obrigações participam da mesma baixa. Os valores por parcela estão registrados na baixa; não há rateio presumido entre cada movimento e parcela.</p>}
  </Modal>;
}
