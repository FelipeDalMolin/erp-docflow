// Isolated regression fixture. Never loaded by the application or deployed database.
export const company='00000000-0000-4000-8000-000000000001';
export const companies=[{id:company,name:'Validação isolada'}];
export const raw={
  accounts:[{id:'bank',name:'Conta de teste',bank_code:'237',company_id:company,opening_balance_minor:null,opening_on:null}],
  movements:[
    {id:'m1',company_id:company,account_id:'bank',happened_on:'2026-12-02',amount_minor:90000,balance_minor:null,description:'Entrada de teste',external_id:'source-1',row_number:1,available_minor:90000,batch_id:'import'},
    {id:'m2',company_id:company,account_id:'bank',happened_on:'2026-12-03',amount_minor:-40000,balance_minor:150000,description:'Saída de teste',external_id:'source-2',row_number:2,available_minor:0,batch_id:'import'},
    {id:'m3',company_id:company,account_id:'bank',happened_on:'2026-12-04',amount_minor:-10000,balance_minor:140000,description:'Pagamento parcial',external_id:'source-3',row_number:3,available_minor:0,batch_id:'import'},
  ],
  obligations:[{id:'ob',company_id:company,title:'Compromisso de teste',direction:'payable',competence:'2026-12-01',source_document_id:null,amount_minor:80000}],
  charges:[{id:'ch',company_id:company,obligation_id:'ob',title:'Compromisso de teste',direction:'payable',amount_minor:80000,due_on:'2026-12-06',balance_minor:30000,version:1}],
  settlements:[{id:'s',company_id:company,happened_on:'2026-12-04',amount_minor:50000,method:'bank',direction:'payable',reversal_of:null}],
  matches:[{id:'x1',settlement_id:'s',movement_id:'m2',amount_minor:40000},{id:'x2',settlement_id:'s',movement_id:'m3',amount_minor:10000}],
  allocations:[{id:'al',settlement_id:'s',charge_id:'ch',amount_minor:50000}],
  tasks:[{id:'task',title:'Conferir documento',due_on:'2026-12-07',status:'open',version:1,notes:''}],
  forecasts:[{id:'forecast',title:'Previsão de teste',direction:'receivable',amount_minor:20000,expected_on:'2026-12-10',notes:''}],
  parties:[],assets:[],contracts:[],documents:[],categories:[],splits:[],transfers:[],closings:[],links:[],
  imports:[{id:'import',filename:'regression.csv',status:'confirmed',row_count:3,error_count:0}],jobs:[],audit:[],capabilities:{native:true},role:'operator',
};
