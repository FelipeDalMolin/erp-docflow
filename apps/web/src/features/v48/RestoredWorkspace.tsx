import {useEffect, useRef, useState} from 'react';
import {useApp} from './context';
import {today} from './api';
import type {Row} from './api';
import {ErrorBox, Modal} from './ui';
import {openRecord} from './actions';

export function RestoredWorkspace({view}:{view:'home'|'flow'|'activities'}) {
  const app=useApp(), root=useRef<HTMLDivElement>(null), controller=useRef<any>(null);
  const [error,setError]=useState(''),[detail,setDetail]=useState<Row|null>(null);
  const latest=useRef({state:app.state,company:app.company,companies:app.session.companies,view,today:today()});
  const callbacks=useRef(app);
  useEffect(()=>{
    latest.current={state:app.state,company:app.company,companies:app.session.companies,view,today:today()};
    callbacks.current=app;
  },[app,view]);
  useEffect(()=>{
    let live=true;
    import('../workspace-v47/bridge.js').then(module=>{
      if(!live||!root.current)return;
      controller.current=module.createWorkspace(root.current,latest.current,{
        navigate:(path:string)=>callbacks.current.navigate(path),
        notify:(message:string)=>callbacks.current.notify(message),open:openRecord,html:setDetail,
      });
    }).catch(e=>setError(e.message));
    return()=>{live=false;controller.current?.dispose();controller.current=null;};
  },[app.company]);
  useEffect(()=>{Promise.resolve().then(()=>controller.current?.update(latest.current)).catch(e=>setError(String(e)));},[app.state,view]);
  return <>
    <link rel="stylesheet" href="/v47/restored.css" />
    <ErrorBox error={error} />
    <div ref={root} className="v47-surface restored-workspace" />
    {detail&&<Modal title={detail.heading||'Composição'} wide onClose={()=>{setDetail(null);controller.current?.closeDialog();}}>
      <div className="v47-surface" data-v47-dialog dangerouslySetInnerHTML={{__html:detail.body}} />
    </Modal>}
  </>;
}
