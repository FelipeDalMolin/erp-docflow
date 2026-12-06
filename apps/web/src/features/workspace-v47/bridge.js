import {projectState} from './projection.js';
import {createCashbook} from './daily-ui.js';
import {createOverview} from './overview-ui.js';
import {createCalendar} from './calendar-ui.js';
import {createActivities} from './activities-ui.js';
import {createSheetNavigation} from './sheet-navigation.js';
import {installVisualTheme} from './visual-theme.js';
import {icon} from './icons.js';

const contexts=new Map();
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>v==null?'—':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(v/100);
const fullDate=v=>v?v.slice(0,10).split('-').reverse().join('/'):'—';
const date=v=>v?v.slice(8,10)+'/'+v.slice(5,7):'—';

export function createWorkspace(root,initial,callbacks){
  installVisualTheme();
  let config=initial, state, month=initial.today.slice(0,7),account='all',current=null;
  let home=contexts.get(initial.company)?.home||'pending',disposed=false;
  const routes={flow:'/flow',home:'/',activities:'/activities',documents:'/documents',
    obligations:'/obligations',tasks:'/planning',banking:'/banking',assets:'/assets',contracts:'/contracts',companies:'/companies'};
  function navigate(view){if(view==='home/calendar'){home='calendar';callbacks.navigate('/');render();return;}callbacks.navigate(routes[view]||'/'+view);}
  function open(kind,id){
    if(kind==='bank-account')kind='account';
    if(kind==='settle')kind=state._v48.charges.find(c=>c.id===id)?.balance_minor>0?'settle-charge':'obligation';
    if(kind==='control-item'){const parts=id.split(':');kind=parts.shift();id=parts.join(':');}
    if(kind==='control-task'){const parts=id.split(':');kind='newtask';id='context:'+parts.join(':');}
    if(kind==='about-import'||kind==='newtransaction'){navigate('banking');return;}

    if(['day','sheet-cell','period','sheet-period','book-cell'].includes(kind)){
      const detail=book.dialog(kind,id);if(detail){current={kind,id};callbacks.html(detail);return;}
    }
    const detail=book.dialog(kind,id);
    if(detail){current={kind,id};callbacks.html(detail);return;}
    callbacks.open(kind,id||(['add','newtask','newobligation'].includes(kind)?'date:'+book.selectedDate:undefined));
  }
  const a={
    get state(){return state},get company(){return config.company},get month(){return month},
    get account(){return account},get current(){return current},get NOW(){return config.today},
    get page(){return config.view==='flow'?'flow':'home'},get dateContext(){return book.selectedDate},
    setMonth(v){month=v},setAccount(v){account=v},getCutoff:()=>state.financialCutoff,
    get:(kind,id)=>(state[kind]||[]).find(r=>r.id===id),scope:kind=>(state[kind]||[]).filter(r=>r.company===config.company),
    esc,money,date,fullDate,icon,
    btn:(label,action,kind='',ico='')=>`<button type="button" class="btn ${kind}" ${action}>${ico?icon(ico):''}${label}</button>`,
    pill:(text,tone='')=>`<span class="pill ${tone}">${esc(text)}</span>`,
    link:(label,kind,id,sub='',ico='link')=>`<button class="linked" data-open="${esc(kind)}" data-id="${esc(id)}">${icon(ico)}<span>${esc(label)}${sub?`<small>${esc(sub)}</small>`:''}</span>${icon('chevron')}</button>`,
    empty:(title,desc='')=>`<div class="empty">${icon('file')}<strong>${esc(title)}</strong>${desc}</div>`,
    stat:(label,value,hint='',ico='flow',emphasis=false)=>`<div class="stat ${emphasis?'emphasis':''}"><div class="label">${label}${icon(ico)}</div><div class="value">${value}</div><div class="hint">${hint}</div></div>`,
    titleBlock:(title,sub,actions='',eyebrow='Sua operação, conectada')=>`<div class="page-head"><div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(title)}</h1><p class="subtitle">${esc(sub)}</p></div><div class="page-actions">${actions}</div></div>`,
    panel:(title,sub,body,action='')=>`<section class="panel"><div class="panel-head"><div><h2>${esc(title)}</h2>${sub?`<p>${esc(sub)}</p>`:''}</div>${action}</div>${body}</section>`,
    render,draw(){if(current){const d=book.dialog(current.kind,current.id);if(d)callbacks.html(d)}},
    navigate,open,toast:callbacks.notify,
    openCashbook(range,selection='all'){book.openRange(range,selection);navigate('flow')},
    openPaymentTransactions(ids){callbacks.open('payments',ids)},
    setCalendarFocus(v){book.selectDate(v)},selectDate(v){book.selectDate(v);calendar.externalDate(v)},
    forecastBanner:()=>'',controlBadge:()=>'',
    download(name,content,type='text/csv;charset=utf-8'){
      const url=URL.createObjectURL(new Blob([content],{type}));const link=document.createElement('a');
      link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    },
    transactionTable(rows){return `<div class="table-wrap"><table><thead><tr><th>Data</th><th>Lançamento</th><th>Conta</th><th>Valor</th></tr></thead><tbody>${rows.map(t=>`<tr><td>${fullDate(t.date)}</td><td>${a.link(t.description,'transaction',t.id)}</td><td>${esc(a.get('accounts',t.account)?.name)}</td><td class="money ${t.amount<0?'outgoing':'incoming'}">${money(t.amount)}</td></tr>`).join('')}</tbody></table></div>`},
  };
  state=projectState(config.state,config.company,config.companies,config.today);
  const book=createCashbook(a),overview=createOverview(a),calendar=createCalendar(a),activities=createActivities(a);
  const grid=createSheetNavigation({onColumn:(start,end)=>book.focusColumn(start,end)});
  const saved=contexts.get(config.company);
  if(saved?.book)book.restoreContext(saved.book);
  if(saved?.calendar)calendar.restoreContext(saved.calendar);
  if(saved?.overview)overview.restoreContext(saved.overview);
  const captureContext=()=>({home,book:book.captureContext(),calendar:calendar.captureContext(),overview:overview.captureContext()});
  function render(){
    if(disposed)return;
    grid.capture();overview.unmount();
    const tabs=`<div class="segments home-tabs" aria-label="Visões da Home">${[['pending','Pendências'],['calendar','Calendário'],['overview','Visão geral']].map(([id,label])=>`<button data-home-view="${id}" class="${home===id?'active':''}" aria-pressed="${home===id}">${label}</button>`).join('')}</div>`;
    let html;
    if(config.view==='flow') html=book.flow();
    else if(config.view==='activities')html=activities.render();
    else if(home==='calendar')html=calendar.render(tabs);
    else if(home==='overview')html=tabs+overview.render();
    else html=tabs+activities.render().replace('Obrigações e atividades','Home · Pendências');
    root.innerHTML=html+'<p class="workspace-balance-note">Saldos de referência usam somente as fontes e os movimentos registrados. A continuidade dos extratos precisa ser conferida; a tela não consulta o saldo atual no banco.</p>';
    if(config.view==='flow'){book.mount();grid.mount();}
    else if(home==='overview'&&config.view==='home')overview.mount();
    contexts.set(config.company,captureContext());
  }
  function inSurface(e){return root.contains(e.target)||!!e.target.closest('[data-v47-dialog]');}
  function click(e){
    if(!inSurface(e))return;
    const el=e.target.closest('button,[data-open],[data-month]');if(!el||el.disabled)return;
    const d=el.dataset;
    if(d.toggleTask){callbacks.open('toggle-task',d.toggleTask);return;}
    if(d.homeView){home=d.homeView;render();return;}
    if(activities.click(d)||calendar.click(d,e)||overview.click(d)||book.click(d))return;
    if(d.go)navigate(d.go);else if(d.open)open(d.open,d.id);else if(d.concileTransaction)callbacks.open('payments',[d.concileTransaction]);
  }
  function change(e){if(!inSurface(e))return;
    if(activities.change(e)||calendar.change(e)||overview.change(e)||book.change(e))return;
    if(e.target.hasAttribute('data-account')){account=e.target.value;render();}
  }
  function input(e){if(inSurface(e)){book.windowInput(e);calendar.input(e);}}
  function pointer(e){if(inSurface(e)){book.windowPointer(e);calendar.pointer(e);}}
  function keydown(e){if(inSurface(e)){book.windowKeydown(e);calendar.keydown(e);}}
  const abort=new AbortController();
  for(const [type,handler] of Object.entries({click,change,input,keydown,pointerdown:pointer,pointermove:pointer,pointerup:pointer,pointercancel:pointer}))document.addEventListener(type,handler,{signal:abort.signal});
  render();
  const fingerprintOf=raw=>JSON.stringify(Object.fromEntries(Object.entries(raw).filter(([key])=>!['jobs','audit','capabilities'].includes(key))));
  let last=fingerprintOf(config.state);
  return {
    update(next){const fingerprint=fingerprintOf(next.state);const changed=next.view!==config.view||fingerprint!==last;config=next;
      if(changed){last=fingerprint;state=projectState(next.state,next.company,next.companies,next.today);render();}},
    closeDialog(){current=null;grid.restoreFocus();},
    dispose(){contexts.set(config.company,captureContext());disposed=true;abort.abort();grid.capture();book.dispose();overview.dispose();root.innerHTML='';},
  };
}
