import {useEffect,useRef,useState} from 'react';
import {useApp} from './context';
import {Modal} from './ui';
import {openRecord} from './actions';
import {day,money} from './api';

const normal=(v:string)=>v.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
export function WorkspaceSearch(){
  const {state}=useApp(),[open,setOpen]=useState(false),[text,setText]=useState('');
  const input=useRef<HTMLInputElement>(null);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setOpen(true);}};
    window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);},[]);
  useEffect(()=>{if(open)input.current?.focus();},[open]);
  const kinds=[['documents','document','Documento'],['charges','obligation','Obrigação'],['movements','transaction','Lançamento'],['tasks','task','Tarefa'],['assets','asset','Ativo'],['contracts','contract','Contrato'],['parties','party','Pessoa'],['forecasts','forecast','Previsão']];
  const terms=normal(text).split(/\s+/).filter(Boolean);
  const results=terms.length?kinds.flatMap(([table,kind,label])=>(state[table]||[]).filter(r=>terms.every(t=>normal([r.title,r.filename,r.name,r.description,r.identifier,r.external_id].filter(Boolean).join(' ')).includes(t))).map(r=>({r,kind,label}))):[];
  return <>
    <button className="workspace-search" onClick={()=>setOpen(true)} aria-label="Buscar documentos, lançamentos e cadastros"><span>⌕</span> Buscar na empresa <kbd>Ctrl K</kbd></button>
    {open&&<Modal title="Buscar na empresa" wide onClose={()=>setOpen(false)}>
      <input ref={input} className="workspace-search-input" placeholder="Documento, pessoa, lançamento, contrato…" value={text} onChange={e=>setText(e.target.value)} aria-label="Termos da busca"/>
      <p className="muted">{terms.length?`${results.length} resultado(s)`:'Pesquise os registros e suas fontes.'}</p>
      <div className="workspace-search-results">{results.slice(0,100).map(({r,kind,label})=><button className="record-link" key={kind+r.id} onClick={()=>{setOpen(false);openRecord(kind,r.id);}}><span><small>{label} · {day(r.happened_on||r.due_on||r.expected_on)}</small>{r.title||r.filename||r.name||r.description}</span>{r.amount_minor!=null&&<strong>{money(r.amount_minor)}</strong>}</button>)}</div>
    </Modal>}
  </>;
}
