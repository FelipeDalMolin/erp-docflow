import {loadAmCharts,createNativeWindow} from './time-window-native.js';
import {dayIndex,windowDomain,moveWindow,resizeWindow,panWindow} from './time-window-model.js';
import {rangeDays,validDate} from './range-model.js';

// One interval, shared by the dates and the data view. Pointer previews never mutate records.
export function createTimeWindow(a,c){
  const states=new Map();let drag=null,preview=null,nativeRuntime=null,nativeObserver=null,epoch=0,pendingFocus=null;
  const state=()=>{if(!states.has(a.company))states.set(a.company,{mode:'rolling',step:'window',domain:null,advanced:false});return states.get(a.company);};
  const root=()=>document.querySelector(`[data-time-window="${c.id}"]`);
  function domain(){const s=state(),r=c.range();if(!s.domain||r.start<s.domain.start||r.end>s.domain.end)s.domain=windowDomain(r);return s.domain;}
  const attrs=key=>`data-window-owner="${c.id}" data-window-action="${key}"`;
  function render(){
    const s=state(),r=c.range(),d=domain(),min=dayIndex(d.start),max=dayIndex(d.end),span=max-min,left=(dayIndex(r.start)-min)/span*100,right=(dayIndex(r.end)-min)/span*100;
    return `<div class="time-window" data-time-window="${c.id}">${c.native?`<details class="time-window-options" data-window-options="${c.id}" ${s.advanced?'open':''}><summary>Opções de navegação${s.mode==='expanding'?' · janela acumulada':''}</summary>`:''}<div class="time-window-tools"><label>Janela<select data-window-owner="${c.id}" data-window-mode><option value="rolling" ${s.mode==='rolling'?'selected':''}>Móvel · deslocar início e fim</option><option value="expanding" ${s.mode==='expanding'?'selected':''}>Acumulada · manter o início</option></select></label><label>Passo<select data-window-owner="${c.id}" data-window-step>${[['window','Tamanho do intervalo'],['day','1 dia'],['week','1 semana'],['month','1 mês'],['year','1 ano']].map(([v,t])=>`<option value="${v}" ${s.step===v?'selected':''}>${t}</option>`).join('')}</select></label><div class="time-window-moves"><button ${attrs('previous')} aria-label="Recuar janela" ${moveWindow(r,-1,s)?'':'disabled'}>${a.icon('back')}</button><button ${attrs('next')} aria-label="Avançar janela" ${moveWindow(r,1,s)?'':'disabled'}>${a.icon('chevron')}</button></div><button class="textbtn" ${attrs('context')}>Ampliar faixa de navegação</button></div>${c.native?'</details><div class="time-window-native" data-window-native aria-label="Navegação do intervalo com miniatura do caixa"></div><p class="time-window-loading" data-window-loading>Carregando navegação…</p><div data-window-fallback>':''}<div class="time-window-track" data-window-track="${c.id}"><div class="time-window-band" style="left:${left}%;width:${Math.max(.15,right-left)}%" data-window-owner="${c.id}" data-window-pan tabindex="0" role="slider" aria-label="Mover intervalo selecionado" aria-valuemin="${min}" aria-valuemax="${max-(dayIndex(r.end)-dayIndex(r.start))}" aria-valuenow="${dayIndex(r.start)}" aria-valuetext="${a.fullDate(r.start)} a ${a.fullDate(r.end)}"></div><input type="range" min="${min}" max="${max}" value="${dayIndex(r.start)}" step="1" data-window-owner="${c.id}" data-window-edge="start" aria-label="Início da janela" aria-valuetext="${a.fullDate(r.start)}"><input type="range" min="${min}" max="${max}" value="${dayIndex(r.end)}" step="1" data-window-owner="${c.id}" data-window-edge="end" aria-label="Fim da janela" aria-valuetext="${a.fullDate(r.end)}"></div>${c.native?'</div>':''}<div class="time-window-scale"><span>${a.fullDate(d.start)}</span><output aria-live="polite" data-window-output>${a.fullDate(r.start)} — ${a.fullDate(r.end)} · ${rangeDays(r)} dias</output><span>${a.fullDate(d.end)}</span></div><p class="time-window-help">Arraste o centro para mover; as alças ajustam De/Até. ${c.native?'Miniatura: entradas, saídas e saldo confirmado. Setas do teclado ajustam um dia; Shift ajusta uma semana.':s.mode==='expanding'?'Nas setas, o início permanece fixo.':'Nas setas, o intervalo avança conforme o passo.'}</p></div>`;
  }
  function paint(r){
    const el=root();if(!el)return;
    const d=domain(),lo=dayIndex(d.start),span=dayIndex(d.end)-lo,band=el.querySelector('[data-window-pan]');
    if(band){band.style.left=(dayIndex(r.start)-lo)/span*100+'%';band.style.width=Math.max(.15,(dayIndex(r.end)-dayIndex(r.start))/span*100)+'%';}
    for(const edge of ['start','end']){const input=el.querySelector(`[data-window-edge="${edge}"]`);if(input){input.value=dayIndex(r[edge]);input.setAttribute('aria-valuetext',a.fullDate(r[edge]));}}
    const output=el.querySelector('[data-window-output]');if(output)output.textContent=a.fullDate(r.start)+' — '+a.fullDate(r.end)+' · '+rangeDays(r)+' dias';
    c.preview?.(r);
  }
  function apply(r,reason,focus){preview=null;drag=null;if(!r)return;c.apply(r,{reason});if(focus)document.querySelector(`[data-window-owner="${c.id}"][${focus}]`)?.focus({preventScroll:true});}
  function click(d){
    if(d.windowOwner!==c.id)return false;
    if(d.windowAction==='context'){const s=state(),old=domain();s.domain=windowDomain(old);c.refresh();return true;}
    if(['previous','next'].includes(d.windowAction)){const next=moveWindow(c.range(),d.windowAction==='next'?1:-1,state());apply(next,'step',`data-window-action="${d.windowAction}"`);return true;}
    return false;
  }
  function input(e){const t=e.target;if(t.dataset?.windowOwner!==c.id||!t.dataset.windowEdge)return false;preview=resizeWindow(c.range(),domain(),t.dataset.windowEdge,Number(t.value));if(preview)paint(preview);return true;}
  function change(e){const t=e.target;if(t.dataset?.windowOwner!==c.id)return false;
    if(t.dataset.windowEdge){const r=resizeWindow(c.range(),domain(),t.dataset.windowEdge,Number(t.value));apply(r,'resize',`data-window-edge="${t.dataset.windowEdge}"`);return true;}
    if(t.hasAttribute('data-window-mode')){state().mode=t.value==='expanding'?'expanding':'rolling';c.refresh();return true;}
    if(t.hasAttribute('data-window-step')){if(['window','day','week','month','year'].includes(t.value))state().step=t.value;c.refresh();return true;}return false;
  }
  function pointer(e){
    if(e.type==='pointerdown'){const el=e.target.closest?.('[data-window-pan]');if(el?.dataset.windowOwner!==c.id||e.button!==0)return false;const track=el.closest('[data-window-track]');drag={id:e.pointerId,company:a.company,startX:e.clientX,range:{...c.range()},domain:{...domain()},width:track.getBoundingClientRect().width,el};el.setPointerCapture?.(e.pointerId);e.preventDefault();return true;}
    if(!drag||drag.id!==e.pointerId)return false;
    if(e.type==='pointercancel'||drag.company!==a.company){drag=null;preview=null;paint(c.range());return true;}
    if(e.type==='pointermove'){const delta=(e.clientX-drag.startX)/drag.width*(dayIndex(drag.domain.end)-dayIndex(drag.domain.start));preview=panWindow(drag.range,drag.domain,delta);paint(preview);e.preventDefault();return true;}
    if(e.type==='pointerup'){const r=preview;drag.el.releasePointerCapture?.(e.pointerId);drag=null;if(r)apply(r,'pan','data-window-pan');return true;}return true;
  }
  function keydown(e){const t=e.target;if(t.dataset?.windowOwner!==c.id)return false;
    if(e.key==='Escape'&&(drag||preview)){drag?.el.releasePointerCapture?.(drag.id);drag=null;preview=null;paint(c.range());e.preventDefault();return true;}
    if(t.hasAttribute('data-window-pan')&&['ArrowLeft','ArrowRight'].includes(e.key)){const n=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?7:1);apply(panWindow(c.range(),domain(),n),'pan','data-window-pan');e.preventDefault();return true;}return false;
  }
  function dispose(){epoch++;nativeObserver?.disconnect();nativeObserver=null;nativeRuntime?.dispose();nativeRuntime=null;}
  function mount(){
    const container=root(),element=container?.querySelector('[data-window-native]');
    if(!c.native||!element||typeof document.createElement!=='function')return;
    const generation=++epoch;
    const start=async()=>{
      if(!element.isConnected||!element.clientWidth||!element.clientHeight)return;
      nativeObserver?.disconnect();nativeObserver=null;
      try{
        const library=await loadAmCharts();
        if(generation!==epoch||!element.isConnected)return;
        nativeRuntime=createNativeWindow(element,{range:{...c.range()},domain:{...domain()},...c.previewData(domain()),focusPart:pendingFocus,
          onPreview:paint,onCommit(next,meta){pendingFocus=meta.part;apply(next,meta.reason);}},library);
        pendingFocus=null;container.classList.add('native-ready');
      }catch(error){if(generation===epoch){container.classList.add('native-failed');const notice=container.querySelector('[data-window-loading]');if(notice)notice.textContent='Use as datas ou as alças abaixo para ajustar o intervalo.';}}
    };
    if(element.clientWidth&&element.clientHeight)start();
    else if(typeof ResizeObserver==='function'){nativeObserver=new ResizeObserver(start);nativeObserver.observe(element);}
  }
  document.addEventListener('toggle',e=>{if(e.target.dataset?.windowOptions===c.id)state().advanced=e.target.open;},true);
  function snapshotContext(){return {version:1,company:a.company,...structuredClone(state()),pendingFocus};}
  function restoreContext(snapshot){
    if(snapshot?.version!==1||snapshot.company!==a.company||!['rolling','expanding'].includes(snapshot.mode)||!['window','day','week','month','year'].includes(snapshot.step))return false;
    const nextDomain=snapshot.domain;
    if(nextDomain&&(!validDate(nextDomain.start)||!validDate(nextDomain.end)||nextDomain.start>nextDomain.end))return false;
    states.set(a.company,{mode:snapshot.mode,step:snapshot.step,domain:nextDomain?{...nextDomain}:null,advanced:!!snapshot.advanced});
    // Only applied navigation is restored. A pointer gesture belongs to its old DOM.
    drag=null;preview=null;pendingFocus=snapshot.pendingFocus??null;return true;
  }
  return {render,click,input,change,pointer,keydown,mount,dispose,snapshotContext,restoreContext,canMove:direction=>!!moveWindow(c.range(),direction,state()),reset(){state().domain=null;preview=null;drag=null;}};
}
