// View state only. Never changes the report range or financial records.
export function nextGridPosition(row,col,key,rowCount,colCount,pageSize=10,ctrl=false){
  if(key==='ArrowLeft')col--; else if(key==='ArrowRight')col++;
  else if(key==='ArrowUp')row--; else if(key==='ArrowDown')row++;
  else if(key==='Home'){col=0;if(ctrl)row=0;}
  else if(key==='End'){col=colCount-1;if(ctrl)row=rowCount-1;}
  else if(key==='PageUp')row-=pageSize; else if(key==='PageDown')row+=pageSize;
  else return null;
  return {row:Math.max(0,Math.min(rowCount-1,row)),col:Math.max(0,Math.min(colCount-1,col))};
}

export function createSheetNavigation({onColumn=()=>{}}={}){
  let panel,scroll,table,rows=[],active=null,resizeObserver,abort,expanded=false,invoking=false,column=1;
  const snapshots=new Map();
  const key=()=>panel?.dataset.sheetContext;
  const cells=()=>rows.flatMap(r=>[...r.querySelectorAll('[data-grid-cell]')]);
  const state=()=>({row:active?.parentElement.dataset.gridRow,col:active?.dataset.gridCol,column,left:scroll.scrollLeft,top:scroll.scrollTop,focused:table.contains(document.activeElement)});
  function capture(){if(panel?.isConnected&&scroll){snapshots.set(key(),state());if(snapshots.size>24)snapshots.delete(snapshots.keys().next().value);}abort?.abort();resizeObserver?.disconnect();}
  function bounds(){
    const box=scroll.getBoundingClientRect(),label=table.querySelector('.sheet-label'),total=table.querySelector('thead .period-total');
    return {left:box.left+(label?.getBoundingClientRect().width||0),right:box.left+scroll.clientWidth-(total&&getComputedStyle(total).position==='sticky'&&getComputedStyle(total).right!=='auto'?total.getBoundingClientRect().width:0),top:box.top+(table.tHead?.getBoundingClientRect().height||0),bottom:box.top+scroll.clientHeight};
  }
  function reveal(cell){
    const b=bounds(),r=cell.getBoundingClientRect(),c=Number(cell.dataset.gridCol);
    if(c>0&&!(cell.classList.contains('period-total')&&getComputedStyle(cell).position==='sticky'&&getComputedStyle(cell).right!=='auto')){
      if(r.left<b.left)scroll.scrollLeft+=r.left-b.left;else if(r.right>b.right)scroll.scrollLeft+=r.right-b.right;
    }
    if(cell.closest('tbody')){if(r.top<b.top)scroll.scrollTop+=r.top-b.top;else if(r.bottom>b.bottom)scroll.scrollTop+=r.bottom-b.bottom;}
    else scroll.scrollTop=0;
  }
  function describe(){
    if(!active)return;
    const label=active.getAttribute('aria-label')||active.innerText;
    panel.querySelector('[data-grid-selection]').textContent=label;
    const action=active.querySelector('button:not(:disabled)');
    panel.querySelector('[data-grid-open]').disabled=!action;
  }
  function select(cell,{focus=true,show=true}={}){
    if(!cell)return;
    active?.classList.remove('grid-active');active?.removeAttribute('aria-selected');
    active?.parentElement.classList.remove('grid-active-row');if(active)active.tabIndex=-1;
    table.querySelector('.grid-active-heading')?.classList.remove('grid-active-heading');
    active=cell;active.tabIndex=0;active.classList.add('grid-active');active.setAttribute('aria-selected','true');active.parentElement.classList.add('grid-active-row');
    const head=table.tHead.rows[0].cells[Number(active.dataset.gridCol)];
    head?.classList.add('grid-active-heading');
    if(head?.dataset.periodKey){column=Number(head.dataset.gridCol);onColumn(head.dataset.periodStart,head.dataset.periodEnd);}
    if(focus)active.focus({preventScroll:true});if(show)reveal(active);describe();update();
  }
  function invoke(cell=active){
    const button=cell?.querySelector('button:not(:disabled)');if(!button)return;
    select(cell);invoking=true;try{button.click();}finally{invoking=false;}
  }
  function update(){
    if(!scroll?.isConnected)return;
    const all=table.querySelectorAll('thead [data-period-key]'),max=scroll.scrollWidth-scroll.clientWidth,head=all[column-1];
    panel.querySelector('[data-grid-visible]').textContent=`Coluna ${column} de ${all.length}`;
    const picker=panel.querySelector('[data-grid-jump]');if(head)picker.value=head.dataset.periodKey;
    for(const b of panel.querySelectorAll('[data-grid-pan]'))b.disabled=Number(b.dataset.gridPan)<0?column<=1:column>=all.length;
    const rail=panel.querySelector('[data-grid-rail]');rail.hidden=max<2;rail.firstElementChild.style.width=`${Math.max(rail.clientWidth,rail.clientWidth+max)}px`;if(Math.abs(rail.scrollLeft-scroll.scrollLeft)>1)rail.scrollLeft=scroll.scrollLeft;
  }
  function jump(index,focus=false){
    const heads=[...table.querySelectorAll('thead [data-period-key]')],head=heads[Math.max(0,Math.min(heads.length-1,index))];if(!head)return;
    const currentRow=active?.parentElement||rows[1]||rows[0];select(currentRow.querySelector(`[data-grid-col="${head.dataset.gridCol}"]`)||head,{focus});
  }
  function focusMode(value){expanded=value;panel.classList.toggle('sheet-focused',expanded);panel.querySelector('[data-grid-focus]').textContent=expanded?'Voltar à página':'Ampliar planilha';panel.querySelector('[data-grid-focus]').setAttribute('aria-pressed',String(expanded));update();}
  function mount(){
    panel=document.querySelector('[data-sheet-context]');scroll=panel?.querySelector('.sheet-scroll');table=scroll?.querySelector('.cash-sheet');if(!table){panel=null;return;}
    abort=new AbortController();const on=(el,type,fn,options={})=>el.addEventListener(type,fn,{...options,signal:abort.signal});
    rows=[...table.querySelectorAll('tr[data-grid-row]')];
    for(const button of table.querySelectorAll('button'))button.tabIndex=-1;
    const saved=snapshots.get(key());active=null;
    const anchor=panel.dataset.gridAnchor,anchorHead=[...table.querySelectorAll('thead [data-period-key]')].find(h=>h.dataset.periodStart<=anchor&&anchor<=h.dataset.periodEnd);
    column=anchorHead?Number(anchorHead.dataset.gridCol):saved?.column||1;
    let cell=saved&&cells().find(c=>c.parentElement.dataset.gridRow===saved.row&&c.dataset.gridCol===saved.col);
    const changed=anchorHead&&saved&&saved.column!==column;
    if(!cell||changed)cell=(cell?.parentElement||rows[1])?.querySelector(`[data-grid-col="${column}"]`)||cells()[0];
    if(saved){scroll.scrollLeft=saved.left;scroll.scrollTop=saved.top;}
    select(cell,{focus:!!saved?.focused,show:!saved||!!changed});focusMode(expanded);
    on(scroll,'scroll',update,{passive:true});
    on(panel.querySelector('[data-grid-rail]'),'scroll',e=>{if(Math.abs(scroll.scrollLeft-e.target.scrollLeft)>1)scroll.scrollLeft=e.target.scrollLeft;},{passive:true});
    on(panel.querySelector('[data-grid-jump]'),'change',e=>jump([...table.querySelectorAll('thead [data-period-key]')].findIndex(c=>c.dataset.periodKey===e.target.value)));
    on(panel,'click',e=>{
      const pan=e.target.closest('[data-grid-pan]');if(pan){jump(column-1+Number(pan.dataset.gridPan));return;}
      if(e.target.closest('[data-grid-focus]')){focusMode(!expanded);return;}
      if(e.target.closest('[data-grid-open]')){invoke();return;}
    });
    on(table,'click',e=>{
      const cell=e.target.closest('[data-grid-cell]');if(!cell)return;select(cell);
      // Single click selects numeric cells. Enter, double click, or the action bar opens them.
      if(cell.matches('tbody td')&&!invoking){e.preventDefault();e.stopImmediatePropagation();}
    },{capture:true});
    on(table,'dblclick',e=>{const cell=e.target.closest('tbody td[data-grid-cell]');if(cell){e.preventDefault();invoke(cell);}});
    on(table,'focusin',e=>{const cell=e.target.closest('[data-grid-cell]');if(cell&&cell!==active)select(cell,{focus:false});});
    on(table,'keydown',e=>{
      const cell=e.target.closest('[data-grid-cell]');if(!cell)return;
      if(e.key==='Escape'&&e.target!==cell){e.preventDefault();for(const b of cell.querySelectorAll('button'))b.tabIndex=-1;cell.focus({preventScroll:true});return;}
      if(e.key==='F2'){const buttons=[...cell.querySelectorAll('button:not(:disabled)')];if(buttons.length){e.preventDefault();buttons.forEach(b=>b.tabIndex=0);buttons[0].focus({preventScroll:true});}return;}
      if(e.target!==cell&&e.target.tabIndex===0)return;
      if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();invoke(cell);return;}
      const position=nextGridPosition(rows.indexOf(cell.parentElement),Number(cell.dataset.gridCol),e.key,rows.length,table.tHead.rows[0].cells.length,Math.max(1,Math.floor((scroll.clientHeight-table.tHead.offsetHeight)/42)),e.ctrlKey||e.metaKey);
      if(position){e.preventDefault();e.stopPropagation();if(e.key==='Home')scroll.scrollLeft=0;if(e.key==='End')scroll.scrollLeft=scroll.scrollWidth-scroll.clientWidth;select(rows[position.row].querySelector(`[data-grid-col="${position.col}"]`));}
    });
    on(table,'focusout',e=>{if(!e.target.closest('[data-grid-cell]')?.contains(e.relatedTarget))for(const b of e.target.closest('[data-grid-cell]')?.querySelectorAll('button')||[])b.tabIndex=-1;});
    on(panel,'keydown',e=>{
      if(!expanded||e.defaultPrevented||document.querySelector('[role="dialog"]'))return;
      if(e.key==='Escape'){e.preventDefault();focusMode(false);panel.querySelector('[data-grid-focus]').focus({preventScroll:true});}
      if(e.key==='Tab'){
        const stops=[...panel.querySelectorAll('button:not(:disabled),select,[tabindex="0"]')].filter(x=>x.tabIndex>=0&&x.getClientRects().length),first=stops[0],last=stops.at(-1);
        if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}
        else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}
      }
    });
    resizeObserver=new ResizeObserver(update);resizeObserver.observe(scroll);update();
  }
  function restoreFocus(){if(panel?.isConnected&&active){select(active);return true;}return false;}
  return {capture,mount,restoreFocus};
}
