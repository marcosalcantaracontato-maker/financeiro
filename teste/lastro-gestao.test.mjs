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
  const frame=p.frameLocator('#engine');
  const routes=[['Orçamento completo','main.wrap','S02'],['Editar, ordenar ou remover grupos e categorias','#ajustes','A19'],['Sonhos completos, subcaixinhas e transferências','#caixas','S07'],['Investimentos completos','#caixas','S13'],['Editar valores, aumentos, pagamentos e histórico','#dividas','S17'],['Gestão da Vida','#vida','S22'],['Painel por dia, semana, mês e 12 meses','#painel','S25'],['Tetos por grupo, categoria e subcategoria','#tetos','S29'],['Desafios completos','#desafios','S22'],['Vencimentos','#vencimentos','S28'],['Busca geral','#buscaGeral','S31'],['Atalhos','#atalhos','S36']];
  for(const [width,height] of [[320,720],[390,844],[768,900],[1366,900]]){
    await p.setViewportSize({width,height});
    for(const dark of [false,true]){
      const root=frame.locator('html');
      if((await root.getAttribute('class')).includes('lastro-dark')!==dark)await p.locator('#theme').click();
      for(const [label,selector,art] of routes){
        await tool(label);await frame.locator(selector).waitFor({state:'visible'});
        const detail=await frame.locator(selector).evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,scene:getComputedStyle(document.documentElement).getPropertyValue('--lastro-art'),theme:document.documentElement.classList.contains('lastro-dark'),css:document.querySelector('link[href="gestao-lastro.css"]').sheet!==null}));
        assert.equal(detail.theme,dark,label);assert.equal(detail.css,true,label);assert.ok(detail.scene.includes(art),`${label}: ${detail.scene}`);
        assert.ok(detail.scroll<=detail.width+3,`${label}: overflow ${detail.scroll}/${detail.width} at ${width}`);
        assert.equal(await p.locator('#engine').evaluate(e=>e.clientWidth),width);
        if(label==='Editar valores, aumentos, pagamentos e histórico'){
          await p.locator('#managerTheme').click();assert.equal((await root.getAttribute('class')).includes('lastro-dark'),!dark);await p.locator('#managerTheme').click();
          assert.ok(await frame.locator('#listaDividas .dvCard').isVisible());
          await frame.locator('#listaDividas .dvCard').getByRole('button',{name:/Ajustar/}).click();await frame.locator('.pop').waitFor({state:'visible'});await p.keyboard.press('Escape');
          if(process.env.LASTRO_SCREENSHOTS)await p.screenshot({path:path.join(process.env.LASTRO_SCREENSHOTS,`gestao-${width}-${dark?'escuro':'claro'}.png`)});
        }
        await p.locator('#closeManager').click();assert.ok(await p.locator('#manager').isHidden());
        console.log(`PASS ${width} ${dark?'escuro':'claro'}: ${label}`);
      }
      await tool('Orçamento completo');
      await frame.locator('#fComparar').click();await frame.locator('#comparativo').waitFor({state:'visible'});await p.locator('#closeManager').click();
      await tool('Editar, ordenar ou remover grupos e categorias');
      await frame.locator('#abrirReclass').click();await frame.locator('#reclass').waitFor({state:'visible'});await p.locator('#closeManager').click();
      await tool('Orçamento completo');await frame.locator('#whats').click();await frame.locator('#conferir').waitFor({state:'visible'});await p.locator('#closeManager').click();
      await tool('Fontes de renda');await frame.locator('#popEntradas').waitFor({state:'visible'});await p.locator('#closeManager').click();
      console.log(`PASS ${width} ${dark?'escuro':'claro'}: comparativo, reclassificação, WhatsApp e fontes de renda`);
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}