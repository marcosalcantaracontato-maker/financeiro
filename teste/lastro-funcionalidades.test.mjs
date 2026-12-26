// Regressão de acesso às funcionalidades originais através do LASTRO, com dados fictícios.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const fixture={versao:12,ativo:'jan',grupos:[{id:'g1',nome:'Essenciais de teste',hex:'#4B5836'}],vida:[],dividas:[{id:'dv1',nome:'Dívida de teste',valor:250,hex:'#4B5836',prazo:'',criada:'2026-12-01T00:00:00.000Z',aumentos:[]}],caixinhas:[],categorias:[{id:'c1',nome:'Moradia teste',hex:'#4B5836',grupo:'g1',pai:null},{id:'c2',nome:'Energia teste',hex:'#4B5836',grupo:null,pai:'c1'},{id:'c3',nome:'Categoria arquivada teste',hex:'#4B5836',grupo:null,pai:null,arquivada:true}],status:[{id:'p',nome:'A pagar',hex:'#D98E3A',modo:'conta'},{id:'c',nome:'Pago',hex:'#4E9A6B',modo:'pago'}],meses:[{id:'jan',nome:'Janeiro',tipo:'real',entrada:1000,entradas:[{nome:'Renda fictícia',valor:1000}],baseSaidas:false,sobraAnterior:'nao',transferencias:[],itens:[{nome:'Pagamento fictício',valor:40,cat:'c2',status:'c',dv:'dv1'}]}]};
const browser=await chromium.launch({executablePath:process.env.LASTRO_CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--allow-file-access-from-files']});
try{
  const ctx=await browser.newContext({viewport:{width:1158,height:900},serviceWorkers:'block'});
  await ctx.addInitScript(d=>{if(top===self)return;let bank=d,version=1;const original=window.fetch;window.fetch=async(u,o={})=>{if(!String(u).includes('supabase.co'))return original(u,o);if(String(u).includes('/auth/'))return new Response(JSON.stringify({access_token:'mock',refresh_token:'mock',expires_in:3600}),{status:200});if(String(u).includes('/orcamento')){if(o.method==='PATCH'||o.method==='POST'){bank=JSON.parse(o.body).dados;version++;}return new Response(JSON.stringify([{versao:version,dados:bank}]),{status:200});}return new Response('[]',{status:200});};localStorage.setItem('financeiro-sessao',JSON.stringify({access_token:'mock',refresh_token:'mock',expira:Date.now()+1e7}));},fixture);
  const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(pathToFileURL(path.join(root,'index.html')).href);
  await p.waitForFunction(()=>window.lastroNavigation?.screen==='S01');
  const doc=()=>p.evaluate(()=>document.getElementById('engine').contentWindow.lastroMotor.documento());
  const menu=async()=>{const d=p.locator('#moduleTools details');if(!(await d.getAttribute('open')!==null))await d.locator('summary').click();return d;};
  const tool=async label=>{const d=await menu();await d.getByRole('button',{name:label,exact:true}).click();};
  const screen=async code=>{await p.waitForFunction(c=>lastroNavigation.screen===c,code);};
  await tool('Dívidas');await screen('S17');
  await p.locator('#stage').getByRole('button',{name:'Editar dívida Dívida de teste',exact:true}).click();await screen('B33');
  await p.locator('#stage [data-field="Valor inicial"]').fill('380');await p.locator('#stage').getByRole('button',{name:'Salvar dívida'}).click();await screen('S19');
  let data=await doc();assert.equal(data.dividas[0].valor,380);assert.equal(data.meses[0].itens[0].valor,40);assert.equal(data.meses[0].itens[0].dv,'dv1');
  console.log('PASS edição da dívida existente pelo botão visível, com pagamento preservado');
  await p.locator('#moduleTools .module-actions').getByRole('button',{name:'Aumentar dívida'}).click();await screen('B32');
  await p.locator('#stage [data-field="Valor do aumento"]').fill('20');await p.locator('#stage').getByRole('button',{name:'Aumentar dívida'}).click();await screen('S19');
  data=await doc();assert.ok(data.dividas[0].aumentos.some(x=>x.valor===20));
  await p.locator('#moduleTools .module-actions').getByRole('button',{name:'Ver histórico detalhado'}).click();
  const frame=p.frameLocator('#engine');await frame.locator('#listaDividas [data-dv="dv1"] .lanc').waitFor({state:'visible'});
  await p.locator('#closeManager').click();assert.equal(await p.locator('#manager').isVisible(),false);
  console.log('PASS aumento e acesso ao histórico detalhado real da dívida');
  await tool('Grupos, categorias, subcategorias e status');await screen('A19');
  assert.ok(await p.locator('.category-tree').getByText('Essenciais de teste',{exact:false}).count());
  assert.ok(await p.locator('.category-children').getByText('Energia teste',{exact:true}).isVisible());
  assert.equal(await p.locator('.category-tree').getByText('Categoria arquivada teste',{exact:false}).count(),0);
  await p.getByLabel('Mostrar arquivadas').check();assert.equal(await p.locator('.category-tree').getByText('Categoria arquivada teste',{exact:false}).count(),1);
  await p.getByLabel('Buscar categoria ou grupo').fill('Moradia teste');assert.equal(await p.locator('.category-tree .category-row').count(),2);
  await p.locator('.category-tree').getByRole('button',{name:'+ Subcategoria',exact:true}).click();await screen('B35');
  await p.locator('#stage [data-field="Nome"]').fill('Internet teste');assert.equal(await p.locator('#stage [data-field="Categoria pai"]').inputValue(),'c1');
  await p.locator('#stage').getByRole('button',{name:'Criar categoria'}).click();await screen('A19');
  data=await doc();const sub=data.categorias.find(x=>x.nome==='Internet teste');assert.ok(sub);assert.equal(sub.pai,'c1');assert.equal(sub.grupo,null);
  await p.getByLabel('Buscar categoria ou grupo').fill('Internet teste');await p.locator('.category-tree').getByRole('button',{name:/Internet teste/}).click();await screen('S30');
  await p.locator('#stage [data-field="Nome"]').fill('Internet ajustada');await p.locator('#stage').getByRole('button',{name:'Salvar categoria'}).click();await screen('A19');
  data=await doc();assert.equal(data.categorias.find(x=>x.id===sub.id).pai,'c1');assert.equal(data.categorias.find(x=>x.id===sub.id).nome,'Internet ajustada');
  console.log('PASS hierarquia, busca, arquivadas, criação e edição de subcategoria (vínculo preservado)');
  for(const [label,selector] of [['Editar, ordenar ou remover grupos e categorias','#ajustes'],['Gestão da Vida','#vida'],['Painel por dia, semana, mês e 12 meses','#painel'],['Tetos por grupo, categoria e subcategoria','#tetos'],['Desafios completos','#desafios'],['Sonhos completos, subcaixinhas e transferências','#caixas'],['Investimentos completos','#caixas'],['Editar valores, aumentos, pagamentos e histórico','#dividas']]){
    await tool(label);await frame.locator(selector).waitFor({state:'visible'});await p.locator('#closeManager').click();assert.equal(await p.locator('#manager').isVisible(),false);console.log('PASS acesso original: '+label);
  }
  await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>lastroNavigation.variant<2);await tool('Dívidas');await screen('S17');await p.locator('#stage .live-row').filter({hasText:'Dívida de teste'}).click();await screen('S19');assert.ok(await p.locator('#moduleTools .module-actions').getByRole('button',{name:'Editar valor e dados'}).isVisible());
  assert.deepEqual(errors,[]);console.log('PASS ações de gestão acessíveis também no celular e nenhuma exceção JavaScript');
}finally{await browser.close();}
