import { spawn } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { randomUUID } from 'node:crypto';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'..');
const persistReal=process.argv.includes('--supabase-homologacao');
const localFileIndex=process.argv.indexOf('--arquivo-local');
if(persistReal&&localFileIndex!==-1)throw Error('Teste de arquivo privado deve ser exclusivamente local.');
async function persistirResultados(resultados, snapshots) {
  const env=Object.fromEntries(fs.readFileSync(path.join(root,'.env.homologacao'),'utf8').trim().split(/\r?\n/).map(line=>line.split(/=(.*)/s).slice(0,2)));
  if(env.SUPABASE_URL!=='https://kzbbbhafygyvydmppvan.supabase.co'||!env.SUPABASE_SERVICE_ROLE?.startsWith('sb_secret_')) throw Error('Credencial exclusiva de homologação obrigatória.');
  const id='teste-operacoes-'+randomUUID();
  const endpoint=env.SUPABASE_URL+'/rest/v1/orcamento';
  const headers={apikey:env.SUPABASE_SERVICE_ROLE,'Content-Type':'application/json',Prefer:'return=representation'};
  async function request(suffix,method='GET',body){
    const response=await fetch(endpoint+suffix,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
    if(!response.ok)throw Error('Supabase homologação: HTTP '+response.status);
    return response.json();
  }
  const [initial]=await request('','POST',{id,dados:snapshots[0]});
  let version=initial.versao;
  for(let i=0;i<resultados.length;i++){
    const filter='?id=eq.'+id;
    const [updated]=await request(filter+'&versao=eq.'+version,'PATCH',{dados:snapshots[i]});
    if(!updated||updated.versao!==version+1||!isDeepStrictEqual(updated.dados,snapshots[i]))throw Error('Persistência inconsistente: '+resultados[i].op);
    const [read]=await request(filter+'&select=versao,dados');
    if(read.versao!==updated.versao||!isDeepStrictEqual(read.dados,snapshots[i]))throw Error('Leitura inconsistente: '+resultados[i].op);
    version=read.versao;
    console.log('PASS Supabase real: '+resultados[i].op+' (versão '+version+')');
  }
  console.log('Registro exclusivo de auditoria: '+id+'; '+resultados.length+' operações verificadas.');
}
const executable=process.env.LASTRO_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chrome=spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--no-sandbox','--allow-file-access-from-files','--remote-debugging-pipe',`--user-data-dir=${path.join(process.env.TEMP||here,'lastro-test-'+Date.now())}`,'--window-size=1600,1000','about:blank'],{windowsHide:true,stdio:['ignore','ignore','ignore','pipe','pipe']});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
let seq=0,resolveMap=new Map(),errors=[],sessionId=null,buffer='';
chrome.stdio[4].on('data',chunk=>{buffer+=chunk.toString();let end;while((end=buffer.indexOf('\0'))!==-1){let line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line)continue;let m=JSON.parse(line);if(m.id){let p=resolveMap.get(m.id);resolveMap.delete(m.id);p?.(m);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.text+' '+(m.params.exceptionDetails.exception?.description||''));}});
function cdp(method,params={}){return new Promise((resolve,reject)=>{let id=++seq;resolveMap.set(id,m=>m.error?reject(Error(m.error.message)):resolve(m.result));let cmd={id,method,params};if(sessionId&&!method.startsWith('Target.'))cmd.sessionId=sessionId;chrome.stdio[3].write(JSON.stringify(cmd)+'\0');});}
try {
  const tabs=await cdp('Target.getTargets');const target=tabs.targetInfos.find(t=>t.type==='page');if(!target)throw Error('Chrome did not create a page');
  sessionId=(await cdp('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
  async function evaluate(expression,awaitPromise=false){const r=await cdp('Runtime.evaluate',{expression,awaitPromise,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;}
  async function viewport(width,height=1000){
    await cdp('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
    await pause(120);
  }
  async function variant(k){
    await viewport(k>=2?1366:390,k>=2?1000:844);
    await evaluate(`(()=>{if(lastroNavigation.variant%2!==${k}%2)document.getElementById('theme').click();})()`);
    if(await evaluate('lastroNavigation.variant')!==k)throw Error('Formato/tema automático incorreto '+k);
  }
  await cdp('Runtime.enable'); await cdp('Page.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument',{source:`(()=>{
    if(top===self)return;
    let banco={versao:11,ativo:'m1',grupos:[],vida:[],dividas:[],caixinhas:[],categorias:[{id:'k',nome:'Casa',hex:'#2F4E7A',grupo:null,pai:null}],status:[{id:'p',nome:'Pendente',hex:'#D98E3A',modo:'conta'},{id:'c',nome:'Concluído',hex:'#4E9A6B',modo:'pago'}],meses:[{id:'m1',nome:'Janeiro',tipo:'real',entrada:1000,entradas:[{nome:'Salário',valor:1000}],baseSaidas:false,sobraAnterior:'nao',transferencias:[],itens:[{nome:'Aluguel',valor:500,cat:'k',status:'p'}]}]};
    let versao=1; const original=window.fetch;let messages=[{id:'mock-ui-msg',recebida:'2026-12-25',tipo:'texto',texto:'Mercado teste',situacao:'conferir',proposta:{ref:'mock-ui-ref',itens:[{destino:'mes',mes:'Janeiro',nome:'Mercado teste',valor:8,cat:'k',status:'p'}]}}];let rules=[];
    window.fetch=async(url,options={})=>{let u=String(url);if(!u.includes('supabase.co'))return original(url,options);
      let value=[];if(u.includes('/auth/')){const auth=JSON.parse(options.body||'{}');if(String(auth.email).startsWith('offline'))throw new TypeError('offline');if(String(auth.email).startsWith('invalido'))return new Response(JSON.stringify({error_description:'invalid'}),{status:400});value={access_token:'test-token',refresh_token:'test-refresh',expires_in:3600};}
      if(u.includes('/orcamento')){if(options.method==='PATCH'||options.method==='POST'){banco=JSON.parse(options.body).dados;versao++;}value=[{versao,dados:banco}];}
      if(u.includes('/mensagens')){if(options.method==='PATCH'){Object.assign(messages[0],JSON.parse(options.body));value=[];}else value=messages.filter(x=>!u.includes('situacao=in.')||['conferir','erro'].includes(x.situacao));}
      if(u.includes('/regras')){if(options.method==='POST'){for(const r of JSON.parse(options.body)){rules=rules.filter(x=>x.palavra!==r.palavra);rules.push(r);}}else if(options.method==='DELETE'){const p=decodeURIComponent(u.split('palavra=eq.')[1]||'');rules=rules.filter(x=>x.palavra!==p);}value=rules;}
      return new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
    };
    window.testBanco=()=>banco;
    window.testMessages=()=>messages;
  })()`});
  await cdp('Network.enable');
  await cdp('Network.setBlockedURLs',{urls:['*supabase.co*']});
  await cdp('Page.navigate',{url:pathToFileURL(path.join(root,'index.html')).href});
  for(let i=0;i<100;i++){if(await evaluate('Boolean(document.querySelector("#stage [data-field]"))'))break;await pause(100);}
  const assert=(ok,description)=>{if(!ok)throw Error(description);console.log('PASS '+description);};
  assert(await evaluate('Boolean(document.getElementById("engine").contentWindow.lastroMotor)'),'motor inicializado');
  assert(await evaluate('!document.getElementById("engine").contentWindow.nuvem.logado()'),'sessão exige login');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Usuário').value='invalido';f('Senha').value='teste';document.querySelector('[data-route="B01"]').click()})()`);
  await pause(400);assert(await evaluate('lastroNavigation.screen==="B02"'),'credenciais incorretas no fluxo B02');
  await evaluate('lastroNavigation.open("A01")');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Usuário').value='offline';f('Senha').value='teste';document.querySelector('[data-route="B01"]').click()})()`);
  await pause(400);assert(await evaluate('lastroNavigation.screen==="B03"'),'falha de rede no fluxo B03');
  await evaluate('lastroNavigation.open("A01")');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Usuário').value='teste';f('Senha').value='teste';document.querySelector('[data-route="B01"]').click()})()`);
  for(let i=0;i<100;i++){if(await evaluate('document.getElementById("engine").contentWindow.nuvem.logado()&&document.getElementById("engine").contentWindow.lastroMotor.resumo().ativo==="m1"'))break;await pause(100);}
  await pause(1000);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().saldo===500'),'login e dados do banco de teste');
  const click=async route=>evaluate(`(()=>{const x=document.querySelector('#stage [data-route="'+${JSON.stringify(route)}+'"]');if(!x)throw Error('Rota ausente '+${JSON.stringify(route)});x.click()})()`);
  await click('S02');
  assert(await evaluate('document.getElementById("stage").textContent.includes("Aluguel")'),'orçamento exibe registro real');
  await click('S03');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Descrição').value='Teste LASTRO';f('Valor').value='45,50';document.querySelector('[data-route="!S02"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().itens.some(x=>x.nome==="Teste LASTRO"&&x.valor===45.5)'),'lançamento persistido pelo motor');
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().saldo===454.5'),'saldo recalculado');
  await evaluate('document.querySelector(".live-row:nth-child(3)").click()');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Valor').value='50,50';document.querySelector('[data-route="!S02"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().saldo===449.5'),'edição de lançamento e recálculo');
  for(let i=0;i<4;i++){await variant(i);assert(await evaluate('document.getElementById("stage").textContent.includes("Teste LASTRO")'),'formato/tema '+(i+1)+' preserva lançamento');}
  await click('S07');await click('S08');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Descrição').value='Sonho teste';f('Preço').value='250';f('Guardado inicialmente').value='20';document.querySelector('[data-route="!S07"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().caixas.some(x=>x.nome==="Sonho teste"&&x.efetivo===20)'),'criação de sonho e saldo efetivo');
  await evaluate('document.getElementById("home").click()');await click('S13');await click('S14');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Nome').value='Investimento teste';f('Meta (opcional)').value='1000';f('Já guardado hoje').value='30';document.querySelector('[data-route="!S13"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().caixas.some(x=>x.nome==="Investimento teste"&&x.efetivo===30)'),'criação de investimento');
  await evaluate('document.getElementById("home").click()');await click('S17');await click('S18');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Nome').value='Dívida teste';f('Valor da dívida').value='200';document.querySelector('[data-route="!S17"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().dividas.some(x=>x.nome==="Dívida teste"&&x.situacao.falta===200)'),'criação de dívida');
  await evaluate('document.getElementById("home").click()');await click('S22');await click('S23');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Nome').value='Hábito teste';f('Meta (dias)').value='10';document.querySelector('[data-route="!S22"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().desafios.some(x=>x.nome==="Hábito teste"&&x.meta===10)'),'criação de hábito');
  await evaluate('document.getElementById("home").click()');await click('S25');await click('S27');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Renda por mês').value='100';f('Gasto por mês').value='200';document.querySelector('[data-route="!S25"]').click()})()`);
  assert(await evaluate('document.querySelector(".live-detail").textContent.includes("Resultado da simulação")'),'simulação calculada pelo motor');
  await evaluate('document.getElementById("home").click()');await click('S25');
  await evaluate('Array.from(document.querySelectorAll("#stage button")).find(b=>b.textContent==="Abrir painel detalhado").click()');
  await pause(500);
  assert(await evaluate('lastroNavigation.screen==="A23"'),'painel detalhado integrado');
  await evaluate('document.getElementById("management").click()');
  assert(await evaluate('!document.getElementById("manager").hidden'),'gerenciador disponível');
  await evaluate('document.getElementById("closeManager").click()');
  await pause(2100);
  assert(await evaluate('document.getElementById("engine").contentWindow.testBanco().meses[0].itens.some(x=>x.nome==="Teste LASTRO")'),'sincronização com banco simulado');
  await evaluate('document.getElementById("home").click()');await click('S02');
  await evaluate('document.querySelector(".live-row").click()');
  await click('B07');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Nome').value='Entrada teste';f('Valor').value='25';document.querySelector('[data-route="!A05"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().entrada===1025'),'adicionar fonte de renda');
  await evaluate('document.getElementById("home").click()');await click('S02');await click('S31');
  await evaluate(`(()=>{document.querySelector('[data-field="Buscar"]').value='Teste LASTRO';document.querySelector('[data-route="S32"]').click()})()`);
  assert(await evaluate('document.getElementById("stage").textContent.includes("Teste LASTRO")&&!document.getElementById("stage").textContent.includes("Aluguel")'),'busca com dados reais');
  await evaluate('lastroNavigation.open("S33")');await pause(150);
  await evaluate('document.querySelector(".live-row").click()');
  await click('!S33');await pause(150);
  assert(await evaluate('document.getElementById("engine").contentWindow.testMessages()[0].situacao==="aceito"&&document.getElementById("engine").contentWindow.lastroMotor.resumo().itens.some(x=>x.nome==="Mercado teste")'),'conferência WhatsApp e lançamento');
  await evaluate(`(()=>{lastroNavigation.open('S37');const w=document.getElementById('engine').contentWindow,d=w.orcamentoApp.dados(),copy=JSON.parse(JSON.stringify(d));copy.meses=[{...copy.meses[0],id:'import-ui',nome:'Abril'}];copy.ativo='import-ui';const input=document.querySelector('[data-field="Arquivo"]'),dt=new DataTransfer();dt.items.add(new File([JSON.stringify({versao:311,dados:copy})],'teste.json',{type:'application/json'}));input.files=dt.files;input.dispatchEvent(new Event('change'));})()`);
  await pause(150);await click('!A29');await pause(100);
  assert(await evaluate('lastroNavigation.screen==="A29"&&document.getElementById("engine").contentWindow.lastroMotor.resumo().meses.some(x=>x.nome==="Abril")'),'importação JSON pelo fluxo S37');
  await evaluate('lastroNavigation.open("S07")');
  await evaluate('document.querySelector(".live-row").click()');
  await click('B23');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Valor').value='10';document.querySelector('[data-route="!S09"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().caixas.some(x=>x.nome==="Sonho teste"&&x.efetivo===30)'),'aporte pelo fluxo B23');
  await click('B24');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Valor').value='5';document.querySelector('[data-route="#withdraw"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().caixas.some(x=>x.nome==="Sonho teste"&&x.efetivo===25)'),'resgate pelo fluxo B24');
  await evaluate('lastroNavigation.open("S17");document.querySelector(".live-row").click()');
  await click('B34');
  await evaluate(`(()=>{const f=n=>document.querySelector('[data-field="'+n+'"]');f('Valor').value='20';document.querySelector('[data-route="!S19"]').click()})()`);
  assert(await evaluate('document.getElementById("engine").contentWindow.lastroMotor.resumo().dividas.some(x=>x.nome==="Dívida teste"&&x.situacao.falta===180)'),'pagamento pelo fluxo B34');
  assert(await evaluate('!document.getElementById("format")'),'seletor manual removido');
  await variant(0);
  await evaluate(`lastroNavigation.open('S03');document.querySelector('[data-field="Descrição"]').value='Rascunho responsivo';`);
  await viewport(1158);
  assert(await evaluate(`lastroNavigation.variant===2&&document.querySelector('[data-field="Descrição"]').value==='Rascunho responsivo'`),'redimensionamento preserva rascunho');
  for(const width of [320,390,768,1060,1158,1366,1920]){
    await viewport(width,900);
    const state=await evaluate(`(()=>{lastroNavigation.open('S01');const box=document.getElementById('previewBox'),stage=document.getElementById('stage');return {variant:lastroNavigation.variant,width:stage.getBoundingClientRect().width,available:box.clientWidth,surfaces:stage.querySelectorAll('.reading-surface').length,art:!!stage.querySelector('.artwork')};})()`);
    assert(state.variant===(width>=1060?2:0)&&state.width<=state.available+2&&state.surfaces>0&&state.art,'layout automático '+width+'px, superfícies e arte');
  }
  const matrix=[];
  for(let k=0;k<4;k++){
    await variant(k);
    const result=await evaluate(`(()=>{const failures=[],clipping=[];let opened=0;for(const r of Object.values(LASTRO_SCREENS).filter(x=>x.k===${k})){try{lastroNavigation.open(r.code);if(lastroNavigation.screen!==r.code)failures.push({code:r.code,reason:'destino '+lastroNavigation.screen});else if(!document.getElementById('stage').children.length)failures.push({code:r.code,reason:'vazio'});else opened++;const root=document.getElementById('stage').firstElementChild,bounds=root.getBoundingClientRect();let n=0;for(const e of root.querySelectorAll('button,input,select')){if(e.hidden||e.closest('[hidden]')||!e.getClientRects().length)continue;const b=e.getBoundingClientRect();if(b.bottom>bounds.bottom+3&&!e.closest('.live-list'))n++;}if(n)clipping.push({code:r.code,n});}catch(e){failures.push({code:r.code,reason:e.message});}}return {variant:${k},opened,failures,clipping};})()`);
    matrix.push(result);console.log('Matriz',JSON.stringify(result));
  }
  assert(matrix.every(x=>x.opened===118&&!x.failures.length&&!x.clipping.length),'472 variantes renderizadas sem recorte de controles');
  const business=await evaluate(`(()=>{
    const w=document.getElementById('engine').contentWindow,motor=w.lastroMotor,app=w.orcamentoApp,base=app.dados();
    const seed=JSON.parse(JSON.stringify(base));
    const m=seed.meses[0],m2=JSON.parse(JSON.stringify(m));seed.ativo=m.id;m2.id='m-test2';m2.nome='Fevereiro';m2.itens=[{nome:'',valor:0,cat:null,status:null}];seed.meses.push(m2);
    const cid=seed.caixinhas[0].id,cid2=seed.caixinhas[1].id,did=seed.dividas[0].id,hid=seed.desafios[0].id,cat=seed.categorias[0].id,st=seed.status[0].id;
    const inicioHabito=w.desafiosCalc.hojeISO();if(seed.desafios[0].inicio>inicioHabito)seed.desafios[0].inicio=inicioHabito;
    const results=[],snapshots=[];
    function test(op,args,check){try{if(!app.aplicar(seed))throw Error('fixture inválida');const baseArgs={mesItem:m.id,indice:0,original:motor.original(0),objeto:cid,mes:m.id,valor:10,id:cat};const r={...baseArgs,...args};if(r.itens==='first')r.itens=[{indice:0,original:motor.original(0)}];motor.operar(op,r);if(!check(app.dados(),motor.resumo()))throw Error('resultado inesperado');results.push({op,ok:true});snapshots.push(app.dados());}catch(e){results.push({op,ok:false,error:e.message});}}
    test('renomearMes',{nome:'Renomeado'},d=>d.meses[0].nome==='Renomeado');
    test('tipoMes',{tipo:'cenario'},d=>d.meses.find(x=>x.id===m.id).tipo==='cenario');
    test('excluirMes',{},d=>!d.meses.some(x=>x.id===m.id));
    test('detalhes',{detalhes:{descricao:'Detalhe teste'}},d=>d.meses[0].itens[0].det.descricao==='Detalhe teste');
    test('categoria',{id:null},d=>!d.meses[0].itens[0].cat);
    test('status',{id:st},d=>d.meses[0].itens[0].status===st);
    test('vincularCaixa',{},d=>d.meses[0].itens[0].cx===cid);
    test('vincularDivida',{objeto:did},d=>d.meses[0].itens[0].dv===did);
    test('copiar',{ids:[m2.id]},d=>d.meses.find(x=>x.id===m2.id).itens.some(y=>y.nome===m.itens[0].nome));
    test('vinculosSobra',{ids:[m2.id]},d=>d.meses.find(x=>x.id===m2.id).sobraAnterior==='sim');
    test('excluirItem',{},d=>!d.meses[0].itens.some(x=>x.nome===m.itens[0].nome));
    test('loteCategoria',{itens:'first',id:null},d=>!d.meses[0].itens[0].cat);
    test('loteStatus',{itens:'first',id:st},d=>d.meses[0].itens[0].status===st);
    test('loteGuardar',{itens:'first'},d=>d.meses[0].itens[0].cx===cid);
    test('loteExcluir',{itens:'first'},d=>!d.meses[0].itens.some(x=>x.nome===m.itens[0].nome));
    test('loteSonhos',{itens:'first'},d=>d.caixinhas.length===seed.caixinhas.length+1);
    test('distribuir',{alocacoes:[{id:cid,valor:10}]},d=>d.meses[0].itens.some(x=>x.nome.startsWith('Guardado para')&&x.valor===10));
    test('guardar',{situacao:'pago'},d=>d.meses[0].itens.length===m.itens.length+1);
    test('resgatar',{valor:5},d=>d.meses[0].entradas.some(x=>x.cx===cid&&x.valor===5));
    test('transferir',{destino:cid2,valor:5},d=>d.meses[0].transferencias.some(x=>x.de===cid&&x.para===cid2&&x.valor===5));
    test('editarCaixa',{nome:'Editado',tipo:'sonho',valor:200,inicial:15},d=>d.caixinhas.find(x=>x.id===cid).nome==='Editado');
    test('comprar',{valor:100},d=>!!d.caixinhas.find(x=>x.id===cid).fim);
    test('sub',{nome:'Sub teste',valor:50,inicial:0},d=>d.caixinhas.some(x=>x.pai===cid&&x.nome==='Sub teste'));
    test('excluirCaixa',{},d=>!d.caixinhas.some(x=>x.id===cid));
    test('pagar',{objeto:did,situacao:'pago'},d=>d.meses[0].itens.some(x=>x.dv===did&&x.valor===10));
    test('aumentarDivida',{objeto:did,valor:30},d=>d.dividas.find(x=>x.id===did).aumentos.some(x=>x.valor===30));
    test('editarDivida',{objeto:did,nome:'Dívida editada',valor:300},d=>d.dividas.find(x=>x.id===did).valor===300);
    test('excluirDivida',{objeto:did},d=>!d.dividas.some(x=>x.id===did));
    test('habito',{nome:'Novo hábito',tipo:'marcar',inicio:inicioHabito,meta:10},d=>d.desafios.some(x=>x.nome==='Novo hábito'));
    test('editarHabito',{objeto:hid,nome:'Editado',tipo:'marcar',inicio:inicioHabito,meta:20},d=>d.desafios.find(x=>x.id===hid).meta===20);
    test('marcarHabito',{objeto:hid,sim:true},d=>d.desafios.find(x=>x.id===hid).dias.length>0);
    test('encerrarHabito',{objeto:hid},d=>!!d.desafios.find(x=>x.id===hid).fim);
    test('excluirHabito',{objeto:hid},d=>!d.desafios.some(x=>x.id===hid));
    test('categoriaNova',{nome:'Nova categoria',hex:'#4B5836'},d=>d.categorias.some(x=>x.nome==='Nova categoria'));
    test('categoriaEditar',{nome:'Categoria editada',hex:'#4B5836'},d=>d.categorias.find(x=>x.id===cat).nome==='Categoria editada');
    test('statusSalvar',{nome:'Status novo',id:null,modo:'conta',hex:'#4B5836'},d=>d.status.some(x=>x.nome==='Status novo'));
    test('arquivarCategoria',{},d=>!!d.categorias.find(x=>x.id===cat).arquivada);
    test('backup',{},()=>motor.copias().length>0);
    function custom(op,fn){try{app.aplicar(seed);if(!fn())throw Error('resultado inesperado');results.push({op,ok:true});snapshots.push(app.dados());}catch(e){results.push({op,ok:false,error:e.message});}}
    custom('sobra',()=>{motor.selecionarMes(m2.id);motor.operar('sobra',{});return app.dados().meses.find(x=>x.id===m2.id).sobraAnterior==='sim';});
    custom('removerOutros',()=>{const args={mesItem:m.id,indice:0,original:motor.original(0),ids:[m2.id]};motor.operar('copiar',args);motor.operar('removerOutros',args);return !app.dados().meses.find(x=>x.id===m2.id).itens.some(y=>y.nome===m.itens[0].nome);});
    custom('moverCaixa',()=>{motor.operar('moverCaixa',{objeto:cid2,destino:''});return !app.dados().caixinhas.find(x=>x.id===cid2).pai;});
    custom('reabrir',()=>{motor.operar('comprar',{objeto:cid,id:cat,mes:m.id,valor:100});motor.operar('reabrir',{objeto:cid});return !app.dados().caixinhas.find(x=>x.id===cid).fim;});
    custom('removerTeto',()=>{motor.salvarTeto({alvo:cat,pct:20,alerta:80});motor.operar('removerTeto',{id:cat});return !motor.resumo().tetos.some(x=>x.alvo===cat);});
    custom('reclassificar',()=>{motor.operar('categoriaNova',{nome:'Destino',hex:'#4B5836'});const id=app.dados().categorias.find(x=>x.nome==='Destino').id;motor.operar('reclassificar',{id:cat,destino:id});return app.dados().meses[0].itens.some(x=>x.cat===id);});
    custom('restaurar',()=>{motor.operar('backup',{});motor.operar('renomearMes',{nome:'Temporário'});motor.operar('restaurar',{indiceBackup:0});return app.dados().meses[0].nome===m.nome;});
    custom('desfazer',()=>{motor.operar('renomearMes',{nome:'Temporário'});motor.operar('desfazer',{});return app.dados().meses[0].nome===m.nome;});
    custom('importar',()=>{const local=JSON.parse(JSON.stringify(seed));local.meses=[{...local.meses[0],id:'importado',nome:'Março'}];local.ativo='importado';const r=motor.importar([{versao:311,dados:local}],false,false);return r.meses>0&&app.dados().meses.some(x=>x.nome==='Março');});
    custom('aceitarMensagem',()=>{const msg={id:'mock-msg',recebida:'2026-12-25',proposta:{ref:'test-ref'}},lista=[{destino:'mes',mes:'Janeiro',nome:'Mensagem teste',valor:15,cat,status:st}];motor.aceitarMensagem(msg,lista);motor.aceitarMensagem(msg,lista);return app.dados().meses.flatMap(x=>x.itens).filter(y=>y.nome==='Mensagem teste').length===1;});
    app.aplicar(base);return {results,snapshots};
  })()`);
  console.log('Operações',JSON.stringify(business.results));
  assert(business.results.every(x=>x.ok),'operações financeiras de integração');
  if(persistReal) await persistirResultados(business.results,business.snapshots);
  if(localFileIndex!==-1){
    const raw=JSON.parse(fs.readFileSync(process.argv[localFileIndex+1],'utf8'));
    const data=await evaluate(`(()=>{const w=document.getElementById('engine').contentWindow,app=w.orcamentoApp,m=w.lastroMotor,old=app.dados(),raw=${JSON.stringify(raw)},expected=m.documentoArquivo(raw);try{if(!m.validarArquivo(raw))throw Error('Estrutura rejeitada');const result=m.importar([raw],true,false);if(result.backupFalhou)throw Error('Cópia automática falhou');const actual=app.dados();const same=JSON.stringify(actual.meses.map(x=>[x.id,x.itens.map(y=>Number(y.valor)||0),x.entradas.map(y=>Number(y.valor)||0)]))===JSON.stringify(expected.meses.map(x=>[x.id,x.itens.map(y=>Number(y.valor)||0),x.entradas.map(y=>Number(y.valor)||0)]));return {months:actual.meses.length,categories:actual.categorias.length,boxes:actual.caixinhas.length,debts:actual.dividas.length,values:same,version:actual.versao};}finally{app.aplicar(old);}})()`);
    assert(data.values,'arquivo privado: meses e valores preservados');
    console.log('Migração privada local (somente contagens):',JSON.stringify(data));
  }
  const smoke=[];
  for(let k=0;k<4;k++){
    await variant(k);
    const r=await evaluate(`(()=>{const w=document.getElementById('engine').contentWindow;w.alert=()=>{};w.confirm=()=>false;const sair=w.nuvem.sair;w.nuvem.sair=()=>{};const base=w.orcamentoApp.dados(),failures=[];let controls=0,fields=0;const stage=document.getElementById('stage');
      for(const r of Object.values(LASTRO_SCREENS).filter(x=>x.k===${k})){
        lastroNavigation.open(r.code);const initial=[...stage.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden&&!b.closest('[hidden]'));fields+=stage.querySelectorAll('[data-field]').length;
        for(let i=0;i<initial.length;i++){
          try{lastroNavigation.open(r.code);const b=[...stage.querySelectorAll('button')].filter(b=>!b.disabled&&!b.hidden&&!b.closest('[hidden]'))[i];if(!b)continue;b.click();controls++;if(!stage.firstElementChild)throw Error('interface vazia');if(!document.getElementById('manager').hidden)document.getElementById('closeManager').click();}catch(e){failures.push({code:r.code,index:i,error:e.message});}
        }
      }
      w.nuvem.sair=sair;w.orcamentoApp.aplicar(base);return {variant:${k},controls,fields,failures};
    })()`);
    smoke.push(r);console.log('Controles',JSON.stringify(r));
  }
  assert(smoke.every(x=>!x.failures.length),'cliques de interface sem exceção');
  await evaluate('lastroNavigation.open("A02");Array.from(document.querySelectorAll("#stage button")).find(b=>b.dataset.control==="Entrar novamente").click()');
  assert(await evaluate('!document.getElementById("engine").contentWindow.nuvem.logado()&&lastroNavigation.screen==="A01"'),'saída de sessão pelo fluxo A02');
  const result=await cdp('Page.captureScreenshot',{format:'png'});console.log('Captura de tela verificada:', result.data.length > 0);
  console.log('Erros de navegador:',JSON.stringify(errors));if(errors.length)process.exitCode=1;
}finally{chrome.kill();}
