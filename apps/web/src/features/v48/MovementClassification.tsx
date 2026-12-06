import {useState} from 'react';
import {useApp} from './context';
import {api,query,money,minor,literal} from './api';
import type {Row} from './api';
import {Modal,Field,ErrorBox} from './ui';

export function MovementClassification({movement,onClose}:{movement:Row;onClose:()=>void}){
  const {state,company,reload,notify}=useApp();
  const prior=(state.movement_classifications||[]).find(r=>r.movement_id===movement.id);
  const previous=(state.movement_classification_lines||[]).filter(l=>l.classification_id===prior?.id);
  const [lines,setLines]=useState<Row[]>(previous.length?previous.map(l=>({...l,amount:literal(l.amount_minor),document_ids:(state.classification_documents||[]).filter(d=>d.line_id===l.id).map(d=>d.document_id)})):[{id:crypto.randomUUID(),amount:literal(Math.abs(movement.amount_minor)),category_id:'',purpose:'',competence:movement.happened_on,cost_center:'',note:'',document_ids:[]}]);
  const [party,setParty]=useState(prior?.party_id||''),[complement,setComplement]=useState(prior?.complement||'');
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const update=(index:number,field:string,value:any)=>setLines(current=>current.map((line,i)=>i===index?{...line,[field]:value}:line));
  const sum=(()=>{try{return lines.reduce((n,l)=>n+minor(l.amount||'0'),0);}catch{return NaN;}})();
  async function save(status:string){setError('');setBusy(true);try{
    const payload={expected_version:prior?.version||0,status,party_id:party||null,complement,
      lines:lines.map(l=>({amount_minor:minor(l.amount),category_id:l.category_id||null,purpose:l.purpose||'',competence:l.competence||null,cost_center:l.cost_center||'',asset_id:l.asset_id||null,contract_id:l.contract_id||null,charge_id:l.charge_id||null,note:l.note||'',document_ids:l.document_ids||[]}))};
    await api('/movements/'+movement.id+'/classification'+query(company),{method:'POST',body:JSON.stringify(payload)});
    await reload();notify(status==='reviewed'?'Composição revisada. A conciliação financeira permanece independente.':'Rascunho salvo.');onClose();
  }catch(e){setError((e as Error).message);}finally{setBusy(false);}}
  const select=(index:number,field:string,label:string,rows:Row[])=> <Field label={label}><select value={lines[index][field]||''} onChange={e=>update(index,field,e.target.value)}><option value="">Não informado</option>{rows.map(r=><option key={r.id} value={r.id}>{r.name||r.title||r.filename}</option>)}</select></Field>;
  return <Modal title="Composição e classificação do lançamento" wide onClose={onClose}>
    <p>{movement.description} · <strong>{money(movement.amount_minor)}</strong></p>
    <p className="muted">Classificar organiza o movimento. Uma baixa exige conciliação própria com a obrigação.</p>
    <ErrorBox error={error}/>
    <div className="form-grid"><Field label="Pessoa relacionada"><select value={party} onChange={e=>setParty(e.target.value)}><option value="">Não informada</option>{state.parties.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></Field><Field label="Complemento"><input value={complement} maxLength={1000} onChange={e=>setComplement(e.target.value)}/></Field></div>
    {lines.map((line,index)=><section className="classification-line" key={line.id}>
      <div className="button-row"><h3>Item {index+1}</h3>{lines.length>1&&<button type="button" className="text-button" onClick={()=>setLines(rows=>rows.filter((_,i)=>i!==index))}>Remover item {index+1}</button>}</div>
      <div className="form-grid">
        <Field label="Valor"><input inputMode="decimal" value={line.amount} onChange={e=>update(index,'amount',e.target.value)}/></Field>
        {select(index,'category_id','Classificação',state.categories.filter(c=>c.direction==='both'||c.direction===(movement.amount_minor>0?'receivable':'payable')))}
        <Field label="Natureza"><select value={line.purpose} onChange={e=>update(index,'purpose',e.target.value)}><option value="">Selecionar</option>{Object.entries({revenue:'Receita própria',expense:'Despesa própria',passThrough:'Rateio / repasse / reembolso',transfer:'Transferência',capital:'Aporte / empréstimo / retirada',asset:'Investimento / ativo',other:'Outra natureza'}).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></Field>
        <Field label="Competência"><input type="date" value={line.competence||''} onChange={e=>update(index,'competence',e.target.value)}/></Field>
      </div>
      <details><summary>Contexto, fontes e observações</summary><div className="form-grid">
        <Field label="Centro de custo"><input value={line.cost_center||''} maxLength={160} onChange={e=>update(index,'cost_center',e.target.value)}/></Field>
        {select(index,'asset_id','Ativo',state.assets)}{select(index,'contract_id','Contrato',state.contracts)}{select(index,'charge_id','Parcela relacionada',state.charges)}
        <Field label="Documentos de origem"><select multiple value={line.document_ids} onChange={e=>update(index,'document_ids',Array.from(e.target.selectedOptions).map(o=>o.value))}>{state.documents.map(d=><option key={d.id} value={d.id}>{d.filename}</option>)}</select></Field>
        <Field label="Observação do item"><textarea maxLength={1000} value={line.note||''} onChange={e=>update(index,'note',e.target.value)}/></Field>
      </div></details>
    </section>)}
    <div className="classification-totals"><span>Composição <strong>{Number.isFinite(sum)?money(sum):'Valor inválido'}</strong></span><span>Movimento <strong>{money(Math.abs(movement.amount_minor))}</strong></span><span>Diferença <strong>{Number.isFinite(sum)?money(Math.abs(movement.amount_minor)-sum):'—'}</strong></span></div>
    <div className="button-row"><button type="button" disabled={busy||lines.length>=50} onClick={()=>setLines(rows=>[...rows,{id:crypto.randomUUID(),amount:'',purpose:'',competence:movement.happened_on,document_ids:[]}])}>+ Dividir composição</button><button type="button" disabled={busy} onClick={()=>save('draft')}>Salvar rascunho</button><button type="button" className="primary" disabled={busy} onClick={()=>save('reviewed')}>{busy?'Salvando…':'Confirmar composição revisada'}</button></div>
  </Modal>;
}
