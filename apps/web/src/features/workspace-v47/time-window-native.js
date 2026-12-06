import {loadAmCharts,FINANCE_SERIES} from './amchart-runtime.js';
import {createCashScrollbar} from './cash-scrollbar.js';
import {windowPositions,positionWindow,dayIndex,resizeWindow,panWindow} from './time-window-model.js';

export {loadAmCharts};
export function createNativeWindow(element,{range,domain,rows,baseInterval,onPreview,onCommit,focusPart},library){
  const {am5,locale}=library,root=am5.Root.new(element);
  let ready=false,disposed=false,pressed=false,suppress=false,cancelled=false,timer,pending=null,part='pan',focus=focusPart;
  const abort=new AbortController();
  try{
    root.utc=true;if(locale)root.locale=locale;
    root.dateFormatter.setAll({dateFormat:'dd/MM/yyyy',utc:true});
    root.numberFormatter.setAll({numberFormat:'#,###.00'});
    root.container.setAll({paddingLeft:22,paddingRight:22,paddingTop:12,paddingBottom:20});
    const {scrollbar,series}=createCashScrollbar(root,{range:domain,specs:FINANCE_SERIES,baseInterval,settings:{width:am5.percent(100),height:82,animationDuration:0}},library);
    root.container.children.push(scrollbar);
    const parts={start:scrollbar.startGrip,end:scrollbar.endGrip,pan:scrollbar.thumb};
    const readable=date=>date.split('-').reverse().join('/');
    scrollbar.startGrip.adapters.add('ariaLabel',()=>`Início do intervalo: ${readable((pending||range).start)}. Setas ajustam um dia.`);
    scrollbar.endGrip.adapters.add('ariaLabel',()=>`Fim do intervalo: ${readable((pending||range).end)}. Setas ajustam um dia.`);
    scrollbar.startGrip.adapters.add('ariaValueText',()=>readable((pending||range).start));
    scrollbar.endGrip.adapters.add('ariaValueText',()=>readable((pending||range).end));
    scrollbar.thumb.setAll({focusable:true,role:'slider'});
    scrollbar.thumb.adapters.add('ariaLabel',()=>`Mover o intervalo: ${readable((pending||range).start)} a ${readable((pending||range).end)}. Setas movem um dia.`);
    // Grips remain distinguishable when the selected interval is a single day.
    scrollbar.startGrip.set('dy',-7);scrollbar.endGrip.set('dy',7);
    const same=r=>r.start===range.start&&r.end===range.end;
    function sync(r){suppress=true;scrollbar.setAll(windowPositions(r,domain));suppress=false;}
    function commit(){
      clearTimeout(timer);if(disposed||pressed||!pending||same(pending))return;
      const next=pending;pending=null;onCommit(next,{reason:part==='pan'?'pan':'resize',part});
    }
    function preview(r){if(!r)return;pending=r;onPreview(r);clearTimeout(timer);if(!pressed)timer=setTimeout(commit,160);}
    for(const [key,sprite] of Object.entries(parts))sprite.events.on('dragstart',()=>{part=key;});
    scrollbar.events.on('rangechanged',event=>{if(ready&&!suppress&&!disposed&&!cancelled)preview(positionWindow(domain,event.start,event.end));});
    const labelPart=target=>{
      const label=target.closest?.('[aria-label]')?.getAttribute('aria-label')||'';
      return label.startsWith('Início do intervalo')?'start':label.startsWith('Fim do intervalo')?'end':label.startsWith('Mover o intervalo')?'pan':null;
    };
    function cancel(){clearTimeout(timer);pending=null;cancelled=pressed;sync(range);onPreview(range);}
    element.addEventListener('pointerdown',e=>{pressed=true;cancelled=false;part=labelPart(e.target)||'pan';},{capture:true,signal:abort.signal});
    document.addEventListener('pointerup',()=>{if(pressed){pressed=false;clearTimeout(timer);if(cancelled){cancelled=false;sync(range);}else timer=setTimeout(commit,0);}},{signal:abort.signal});
    element.addEventListener('pointercancel',()=>{cancel();pressed=false;cancelled=false;},{signal:abort.signal});
    element.addEventListener('keydown',e=>{
      if(e.key==='Escape'){cancel();e.preventDefault();return;}
      const target=labelPart(e.target);if(!target||!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();e.stopImmediatePropagation();part=target;
      const current=pending||range,delta=(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?7:1);
      const next=part==='pan'?panWindow(current,domain,delta):resizeWindow(current,domain,part,dayIndex(current[part])+delta);
      sync(next);preview(next);
    },{capture:true,signal:abort.signal});
    root.events.on('frameended',()=>{
      if(!ready){sync(range);ready=true;}
      if(focus){const prefix=focus==='start'?'Início do intervalo':focus==='end'?'Fim do intervalo':'Mover o intervalo';const control=element.querySelector(`[aria-label^="${prefix}"]`);if(control){control.focus({preventScroll:true});focus=null;}}
    });
    const values=rows.map(row=>({timestamp:row.timestamp,...Object.fromEntries(FINANCE_SERIES.map(s=>[s.field,row[s.field]===null?null:row[s.field]/100]))}));
    for(const s of series)s.data.setAll(values);
    sync(range);
    return {dispose(){disposed=true;clearTimeout(timer);abort.abort();root.dispose();}};
  }catch(error){abort.abort();root.dispose();throw error;}
}
