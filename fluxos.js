/* Fluxos de gestão sobre as pranchas LASTRO. Os valores vêm sempre do motor. */
window.criarFluxosLastro = function (ui) {
  const state = {item:null,objeto:null,ids:[],lote:[],loteMes:null,grupo:null,cat:null,status:null,teto:null,backup:null,pendente:null,operacao:null};
  const routes = new Set(('S05 S10 S11 S12 S16 S20 S21 S24 S26 S30 S34 S37 S39 S40 A02 A04 A06 A07 A08 A09 A10 A11 A12 A13 A14 A15 A16 A17 A18 A19 A20 A22 A23 A24 A25 A26 A27 A28 A29 A30 B04 B05 B06 B08 B09 B10 B11 B12 B13 B14 B15 B16 B17 B18 B19 B20 B21 B22 B23 B24 B25 B26 B27 B28 B29 B30 B31 B32 B33 B34 B35 B36 B37 B38 B39 B40 B41 B42 B43 B44 B45 B46 B47 B48').split(' '));
  let categorySearch='',showArchived=false,newCategoryGroup='',newCategoryParent='';
  let selectedMessage=null,proposals=[],importDocs=[],importNames=[],importMode='juntar',importResult=null,importError='',backupFailed=false,rule=null,allocations=[],period='mes';
  const color = [['#4B5836','Verde oliva'],['#B49A63','Latão'],['#A85E44','Terracota'],['#424742','Grafite']];
  const type = [['sonho','Sonho'],['investimento','Investimento']];
  const statusMode = [['pago','Pago'],['conta','A pagar'],['adiado','Adiado'],['fora','Fora da conta']];
  const yes = [['nao','Não'],['sim','Sim']];
  const horizonte = [['','Sem prazo'],['curto','Curto prazo'],['medio','Médio prazo'],['longo','Longo prazo']];
  const $doc = () => ui.motor().documento();
  const month = () => $doc().meses.find(x=>x.id===$doc().ativo);
  const obj = () => state.objeto || ui.object();
  const money = ui.money;
  const n = (label,optional=false)=>ui.number(label,optional);
  const v = ui.val;
  const field = ui.field;
  const txt = (label,value,readOnly=true)=>{ui.set(label,value);const e=field(label);if(e&&readOnly)e.readOnly=true;};
  const numeric=(label,value)=>ui.set(label,Number.isFinite(value)?String(value).replace('.',','):'');
  function options(list){return list.map(x=>[x.id,x.nome]);}
  function activeCategories(s){return s.categorias.filter(c=>!c.arquivada&&!s.categorias.find(p=>p.id===c.pai)?.arquivada);}
  function choices(label,list,value=''){ui.select(label,list,value);}
  function extraField(label,opts,value){if(field(label))return;const p=block(),l=ui.node('label',label),e=ui.node(opts?'select':'input');e.dataset.field=label;if(opts)for(const [id,text] of opts){const o=ui.node('option',text);o.value=id;e.append(o);}e.value=value||'';l.append(e);p.append(l);}
  function newCategory(group='',parent=''){
    state.cat=null;newCategoryGroup=group;newCategoryParent=parent;ui.go('B35');
  }
  function palette(current){return current&&!color.some(x=>x[0]===current)?[[current,'Cor atual'],...color]:color;}
  function categoryHierarchy(s,doc){
    for(const e of ui.stage.querySelectorAll('.ui-row,.ui-meta,.ui-option'))e.hidden=true;
    const p=block();p.append(heading('Grupos, categorias e subcategorias'));
    const toolbar=ui.node('div',undefined,'category-toolbar'),q=ui.node('input');q.type='search';q.placeholder='Buscar categoria ou grupo';q.setAttribute('aria-label','Buscar categoria ou grupo');q.value=categorySearch;toolbar.append(q);
    button(toolbar,'Novo grupo',()=>newCategory('__novo'));
    button(toolbar,'Nova categoria',()=>newCategory());
    const archive=ui.node('label','Mostrar arquivadas'),check=ui.node('input');check.type='checkbox';check.checked=showArchived;archive.prepend(check);toolbar.append(archive);p.append(toolbar);
    const tree=ui.node('div',undefined,'category-tree');tree.setAttribute('aria-label','Hierarquia de categorias');p.append(ui.node('p','Valores do mês '+s.mes+' · despesas consideradas no saldo.'),tree);
    const totals=new Map();for(const it of s.itens){if(!it.cat||['adiado','fora'].includes(it.modo))continue;totals.set(it.cat,(totals.get(it.cat)||0)+(Number(it.valor)||0));}
    const totalCategory=c=>(totals.get(c.id)||0)+s.categorias.filter(x=>x.pai===c.id).reduce((n,x)=>n+(totals.get(x.id)||0),0);
    function draw(){
      tree.replaceChildren();const query=normalize(categorySearch),matches=x=>!query||normalize(x.nome).includes(query);
      const cats=s.categorias,byParent=new Map();for(const c of cats){if(!byParent.has(c.pai||''))byParent.set(c.pai||'',[]);byParent.get(c.pai||'').push(c);}
      const visible=c=>showArchived||!c.arquivada;
      function makeRow(c,kind){const li=ui.node('li'),b=ui.node('button',undefined,'live-row category-row');b.type='button';const name=ui.node('span',undefined,'category-name'),swatch=ui.node('i',undefined,'category-swatch');swatch.style.backgroundColor=c.hex||'#A69D82';name.append(swatch,ui.node('span',c.nome+(c.arquivada?' · arquivada':'')));const detail=ui.node('span',undefined,'category-kind');detail.append(ui.node('span',kind),ui.node('strong',money(totalCategory(c))));b.append(name,detail);b.onclick=()=>{state.cat=c.id;ui.go('S30');};li.append(b);return li;}
      const groups=doc.grupos.concat([{id:null,nome:'Sem grupo'}]);let total=0;
      for(const g of groups){
        const groupMatch=matches(g),rows=(byParent.get('')||[]).filter(c=>(c.grupo||null)===(g.id||null)).map(c=>({c,subs:(byParent.get(c.id)||[]).filter(visible)})).filter(({c,subs})=>(visible(c)||subs.length)&&(groupMatch||matches(c)||subs.some(matches)));
        if(query&&!rows.length&&!groupMatch)continue;
        const section=ui.node('details',undefined,'category-group');const count=rows.reduce((n,x)=>n+(visible(x.c)?1:0)+x.subs.filter(z=>groupMatch||matches(x.c)||matches(z)).length,0);
        section.open=Boolean(query)||total===0;const groupTotal=(byParent.get('')||[]).filter(c=>(c.grupo||null)===(g.id||null)).reduce((n,c)=>n+totalCategory(c),0);const sum=ui.node('summary',g.nome+' · '+count+' categorias · '+money(groupTotal));section.append(sum);
        const list=ui.node('ul',undefined,'category-list');
        for(const {c,subs} of rows){
          const parent=makeRow(c,'Categoria');const children=ui.node('ul',undefined,'category-children');
          for(const sub of subs.filter(z=>groupMatch||matches(c)||matches(z)))children.append(makeRow(sub,'Subcategoria'));
          const add=ui.node('button','+ Subcategoria','category-action');add.type='button';add.onclick=()=>newCategory(g.id||'',c.id);const slot=ui.node('li');slot.append(add);if(!c.arquivada)children.append(slot);parent.append(children);list.append(parent);
        }
        const add=ui.node('button','+ Categoria neste grupo','category-action');add.type='button';add.onclick=()=>newCategory(g.id||'');section.append(list,add);tree.append(section);total+=count;
      }
      if(!total)tree.append(ui.node('p','Nenhuma categoria correspondente.'));
    }
    q.oninput=()=>{categorySearch=q.value;draw();};check.onchange=()=>{showArchived=check.checked;draw();};draw();
    p.append(heading('Status financeiros'));for(const x of s.status)button(p,x.nome+' · '+(statusMode.find(y=>y[0]===x.modo)?.[1]||x.modo),()=>{state.status=x.id;ui.go('B36');});
    button(p,'Novo status',()=>{state.status=null;ui.go('B36');});
  }
  function date(label,value,kind='date'){const e=field(label);if(e){e.type=kind;e.value=value||'';}}
  function heading(text){const e=ui.node('strong',text);e.style.fontSize='15px';return e;}
  function block(){const action=ui.stage.querySelector('.ui-action');const panel=ui.node('div',undefined,'live-detail');if(action)action.before(panel);else ui.stage.firstElementChild.append(panel);return panel;}
  function button(host,label,fn){const b=ui.node('button',label,'live-row');b.type='button';b.onclick=()=>{try{fn();}catch(e){ui.message(e.message);}};host.append(b);return b;}
  function chooseRows(rows,select,selected,selector='.ui-row,.ui-option,.ui-meta'){
    const existing=[...ui.stage.querySelectorAll(selector)].filter(e=>!e.classList.contains('ui-nav'));
    const parent=ui.node('div',undefined,'live-list');
    if(existing.length){existing[0].before(parent);existing.forEach(e=>e.remove());}
    else block().append(parent);
    if(!rows.length)parent.append(ui.node('p','Nenhum registro disponível.'));
    for(const x of rows){const b=button(parent,x.nome+(x.detail?' · '+x.detail:''),()=>{select(x);for(const e of parent.querySelectorAll('button'))e.setAttribute('aria-pressed','false');b.setAttribute('aria-pressed',String(selected(x)));});b.setAttribute('aria-pressed',String(selected(x)));b.addEventListener('click',()=>{for(const [i,e] of [...parent.querySelectorAll('button')].entries())e.setAttribute('aria-pressed',String(selected(rows[i])));});}
  }
  function itemAt(indice){const m=month(),x=m.itens[indice];if(!x)return;state.item={indice,mesItem:m.id,original:ui.motor().original(indice)};ui.setItem({...x,indice,mes:m.id,original:state.item.original});}
  function getItem(){const s=ui.item();if(s&&s.mes===month().id)state.item={indice:s.indice,mesItem:s.mes,original:s.original};const m=month();return state.item?.mesItem===m.id?m.itens[state.item.indice]:null;}
  function chooseItem(callback){const m=month();chooseRows(m.itens.map((x,i)=>({...x,id:i,detail:money(x.valor)})).filter(x=>x.nome||x.valor),x=>{itemAt(x.id);callback?.(x);},x=>state.item?.indice===x.id);}
  function chooseObject(collection,callback){chooseRows(collection.map(x=>({...x,detail:x.detail||''})),x=>{state.objeto=x.id;ui.setObject(x.id);callback?.(x);},x=>obj()===x.id);}
  function chooseIds(rows){chooseRows(rows,x=>{state.ids=state.ids.includes(x.id)?state.ids.filter(i=>i!==x.id):[...state.ids,x.id];},x=>state.ids.includes(x.id));}
  function chooseLote(){const m=month();if(state.loteMes!==m.id){state.lote=[];state.loteMes=m.id;}chooseRows(m.itens.map((x,i)=>({...x,id:i,detail:money(x.valor)})).filter(x=>x.nome||x.valor),x=>{const i=state.lote.findIndex(y=>y.indice===x.id);if(i>=0)state.lote.splice(i,1);else state.lote.push({indice:x.id,original:ui.motor().original(x.id)});},x=>state.lote.some(y=>y.indice===x.id));}
  function selectionRequired(label,rows){if(!obj()||!rows.some(x=>x.id===obj())){const p=block();p.append(heading(label));for(const x of rows)button(p,x.nome,()=>{state.objeto=x.id;ui.setObject(x.id);ui.render();});return false;}return true;}
  function info(){return ui.motor().caixaInfo(obj());}
  function dInfo(s){return s.dividas.find(x=>x.id===obj());}
  function fieldsBlank(){for(const e of ui.stage.querySelectorAll('[data-field]')){if(e.tagName!=='SELECT')e.value='';}}
  function scrub(){for(const e of ui.stage.querySelectorAll('div,span'))if(!e.children.length&&(/R\$\s*[\d.,]+/.test(e.textContent)||/^\d+%$/.test(e.textContent.trim())))e.textContent='—';}
  function panelInfo(lines){const p=block();for(const line of lines)p.append(ui.node('div',line));return p;}
  function fileForm(code){const original=field('Arquivo');if(!original)return;const el=ui.node('input');el.type='file';el.multiple=true;el.accept='.json,application/json';el.dataset.field='Arquivo';el.style.cssText=original.style.cssText;original.replaceWith(el);
    el.onchange=async()=>{importDocs=[];importNames=[];importError='';backupFailed=false;try{for(const file of el.files){const d=ui.motor().documentoArquivo(JSON.parse(await file.text()));if(!ui.motor().validarArquivo(d))throw Error('Estrutura inválida: '+file.name);importDocs.push(d);importNames.push(file.name);}txt('Prévia',importDocs.reduce((t,d)=>t+d.meses.length,0)+' meses');txt('Backup automático','Cópia antes da substituição');}catch(e){importDocs=[];importError=e.message;ui.go('B46');}};
    choices('Modo',[['juntar','Importar meses'],['substituir','Substituir dados']],code==='A26'?'substituir':importMode);
    txt('Operação','Substituição');txt('Atenção','Os dados atuais serão substituídos.');txt('Backup automático','Cópia de segurança antes de substituir.');
    if(importDocs.length){txt('Prévia',importNames.join(', ')+' · '+importDocs.reduce((t,d)=>t+d.meses.length,0)+' meses');panelInfo(['Arquivo selecionado: '+importNames.join(', ')]);}
  }
  function runImport(force=false){if(!importDocs.length)throw Error('Selecione arquivo JSON válido.');if(force&&!backupFailed)throw Error('Primeiro tente criar a cópia automática.');const r=ui.motor().importar(importDocs,importMode==='substituir',force);if(r.backupFalhou){backupFailed=true;ui.go('B45');return;}importResult=r;importDocs=[];backupFailed=false;ui.go('A29');}
  function messageEditor(s,host){const doc=$doc();host.replaceChildren();if(!selectedMessage){host.append(ui.node('p','Selecione uma mensagem no assistente.'));return;}host.append(heading(selectedMessage.texto||selectedMessage.proposta?.conteudo||'Mensagem'));
    proposals.forEach((x,i)=>{const p=ui.node('div',undefined,'live-detail');p.append(heading('Lançamento '+(i+1)));for(const [k,label,opts] of [['destino','Destino',[['mes','Saída'],['entrada','Entrada'],['vida','Gestão da Vida']]],['mes','Mês',ui.motor().documento().meses.map(m=>[m.nome,m.nome])],['nome','Descrição',null],['valor','Valor',null],['cat','Categoria',[['','Selecione…'],...options(s.categorias)]],['status','Status',[['','Selecione…'],...options(s.status)]],['data','Data',null]]){const l=ui.node('label',label),e=ui.node(opts?'select':'input');if(opts){for(const [id,text] of opts){const o=ui.node('option',text);o.value=id;e.append(o);}}else if(k==='valor')e.type='number';else if(k==='data')e.type='date';e.value=x[k]??'';e.oninput=()=>x[k]=k==='valor'?Number(e.value):e.value;l.append(e);p.append(l);}button(p,'Remover item',()=>{proposals.splice(i,1);messageEditor(s,host);});host.append(p);});
    button(host,'Adicionar item',()=>{proposals.push({destino:'mes',mes:month().nome,nome:'',valor:0,cat:'',status:''});messageEditor(s,host);});
    button(host,'Descartar mensagem',()=>ui.go('B42'));
  }
  async function whatsappFinish(discard){if(!selectedMessage)throw Error('Selecione uma mensagem.');const m=selectedMessage;const proposta=discard?m.proposta:ui.motor().aceitarMensagem(m,proposals);await ui.cloud().api('mensagens?id=eq.'+encodeURIComponent(m.id),{method:'PATCH',body:JSON.stringify({situacao:discard?'descartado':'aceito',proposta,atualizado:new Date().toISOString()})});if(!discard){const original=m.proposta?.itens||[];const regras=proposals.filter((x,i)=>x.cat&&x.destino!=='entrada'&&original[i]&&original[i].cat!==x.cat).map(x=>({palavra:normalize(x.nome),cat:x.cat})).filter(x=>x.palavra);if(regras.length)await ui.cloud().api('regras',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify(regras)});}selectedMessage=null;proposals=[];ui.go('S33');}
  function normalize(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\(\d+\/\d+\)/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
  function asyncAction(fn){Promise.resolve().then(fn).catch(e=>ui.message(e.message));return true;}
  function setMes(label,s,real=false){choices(label,options(s.meses.filter(m=>!real||m.tipo!=='cenario')),s.meses.some(m=>m.id===s.ativo&&(!real||m.tipo!=='cenario'))?s.ativo:s.meses.find(m=>m.tipo!=='cenario')?.id);}
  function caixaForm(code,s){
    const doc=$doc(),keys=doc.caixinhas||[];
    selectionRequired('Selecione um objetivo',keys);
    const c=info();if(!c)return;const x=c.dados;
    if(c.subs.length&&['S10','S16','B23','B24'].includes(code))extraField('Subcaixinha',c.subs.map(id=>[id,keys.find(k=>k.id===id)?.nome||id]),c.subs[0]);
    for(const l of ['Sonho','Investimento','Objetivo','Origem','Caixa principal','Caixa'])txt(l,x.nome);
    for(const l of ['Mês','Em qual mês','Mês de origem','Volta para mês','Mês real'])setMes(l,s,l==='Mês real'||code==='A14');
    for(const l of ['Valor','Preço pago','Valor pago'])if(field(l))numeric(l,code==='S11'||code==='B30'?x.meta:0);
    choices('Operação',[['guardar','Guardar / aportar'],['resgatar','Resgatar']],'guardar');
    choices('Situação',[['pago','Efetivo'],['conta','Previsto']],'pago');
    choices('Repetir nos meses seguintes',yes,'nao');choices('Resgatar tudo',yes,'nao');
    txt('Saldo efetivo',money(c.saldo.efetivo));txt('Saldo disponível',money(c.saldo.efetivo));txt('Valor guardado',money(c.saldo.efetivo));txt('Guardado que retorna como entrada',money(c.saldo.efetivo));
    choices('Destino',options(keys.filter(z=>z.id!==x.id&&!keys.some(y=>y.pai===z.id))), '');
    choices('Categoria',[['','Escolha…'],...options(s.categorias.filter(z=>!z.arquivada))]);date('Data da compra',new Date().toISOString().slice(0,10));
    if(code==='A13'){txt('Nome',x.nome,false);choices('Tipo',type,x.tipo);numeric('Preço',x.meta);choices('Horizonte',horizonte,x.horizonte||'');date('Prazo',x.prazo,'month');numeric('Já guardado',x.inicial);choices('Cor',palette(x.hex),x.hex||color[0][0]);}
    if(code==='B27'){txt('Nome','',false);numeric('Meta',0);numeric('Já guardado',0);}
    if(code==='A16'||code==='B29'){txt('Lançamentos ligados',String(c.refs.itens+c.refs.entradas));txt('Transferências',String(c.refs.transf));txt('Subcaixinhas',String(c.subs.length));txt('Dinheiro das subs','As subcaixinhas ficam independentes.');}
    if(code==='B25'||code==='B26'){const p=state.pendente;if(p){const saldo=ui.motor().caixaInfo(p.objeto)?.saldo.efetivo??c.saldo.efetivo;txt('Saldo disponível',money(saldo));txt('Disponível',money(saldo));txt('Valor solicitado',money(p.valor));txt('Transferir',money(p.valor));txt('Saldo resultante',money(saldo-p.valor));}}
    if(code==='B30'&&state.pendente){if(Number.isFinite(state.pendente.valor))numeric('Valor pago',state.pendente.valor);}
  }
  function debtForm(code,s){
    const doc=$doc();selectionRequired('Selecione uma dívida',doc.dividas||[]);const x=(doc.dividas||[]).find(x=>x.id===obj()),d=dInfo(s);if(!x||!d)return;
    txt('Dívida',x.nome);txt('Saldo original',money(x.valor));numeric('Valor',Math.max(0,d.situacao.falta));numeric('Valor do aumento',0);numeric('Aumento',0);txt('Nome',x.nome,false);numeric('Valor inicial',x.valor);date('Quitar até',x.prazo,'month');choices('Cor',palette(x.hex),x.hex||color[0][0]);
    for(const l of ['Mês','Mês real','Em qual mês'])setMes(l,s,l==='Mês real');choices('Situação',[['pago','Efetivo'],['conta','Previsto']],'pago');choices('Repetir nos meses seguintes',yes,'nao');
    txt('Pagamentos vinculados',money(d.situacao.pago+d.situacao.aPagar));txt('Impacto','Os lançamentos permanecem no orçamento.');
    if(code==='B32'&&state.pendente){numeric('Valor do aumento',state.pendente.valor);if(state.pendente.mes)ui.set('Mês real',state.pendente.mes);}
  }
  const caixaCodes=new Set('S10 S11 S16 A13 A14 A16 B23 B24 B25 B26 B27 B29 B30'.split(' '));
  const debtCodes=new Set('S20 A17 A18 B32 B33 B34'.split(' '));
  function render(code,s){
    fieldsBlank();scrub();const doc=$doc(),m=month();
    ui.leafReplace(/^Dez 2026\s*\/\s*(Claro|Escuro)$/i,s.mes);
    if(caixaCodes.has(code)){caixaForm(code,s);return;}
    if(debtCodes.has(code)){debtForm(code,s);return;}
    if(code==='B05'||code==='B06'||code==='A04'){txt('Nome atual',m.nome);txt('Novo nome',m.nome,false);txt('Mês',m.nome);txt('Tipo atual',m.tipo);choices('Novo tipo',[['real','Real'],['cenario','Cenário']],m.tipo);txt('Impacto',m.itens.length+' lançamentos · '+money(s.saldo)+' de saldo');return;}
    if(code==='B04'){ui.leafReplace(/^Copiando dezembro$/, 'Copiar '+m.nome);return;}
    if(code==='A06'){chooseIds(s.meses.filter(x=>x.tipo!=='cenario').slice(1));return;}
    if(code==='B08'||code==='B09'){const i=doc.meses.findIndex(x=>x.id===m.id),a=doc.meses.slice(0,i).filter(x=>x.tipo!=='cenario').at(-1),prev=s.meses.find(x=>x.id===a?.id);txt('Mês anterior',a?.nome||'Não há mês anterior');txt('Sobra positiva',money(Math.max(0,prev?.saldo||0)));txt('Sobra atual anterior',money(prev?.saldo||0));txt('Valor digitado',money(m.entradas.find(e=>e.auto)?.valor||0));txt('Entrada prevista',money(s.entrada+Math.max(0,prev?.saldo||0)));return;}
    if(code==='A07'){chooseRows(s.itens.filter(x=>['adiado','fora'].includes(x.modo)).map(x=>({...x,id:x.indice,detail:money(x.valor)})),x=>{itemAt(x.id);ui.go('B10');},()=>false);return;}
    if(code==='A09'||code==='S39'||code==='A08'||code==='A10'||code==='B10'||code==='B11'||code==='B12'||code==='B13'||code==='B14'||code==='B15'||code==='B16'){
      const it=getItem();
      if(!it){chooseItem(()=>ui.render());return;}
      if(code==='A08'){const o=ui.motor().opcoesDetalhes();const d=it.det||{};for(const [l,k] of [['Natureza','natureza'],['Prioridade','prioridade'],['Prazo','prazo'],['Recorrência','freq']])choices(l,[['','—'],...o[k]],d[k]||'');date('Vencimento',d.venc);date('Data',d.data);txt('Descrição',d.descricao||'',false);txt('Observações',d.obs||'',false);}
      else if(code==='S39'){txt('Item',it.nome);txt('Impacto',money(it.valor)+' no orçamento');}
      else if(code==='B10'||code==='B12'){chooseRows(s.status.map(x=>({...x,detail:x.modo})).concat([{id:'',nome:'Sem status'}]),x=>{state.status=x.id;},x=>state.status===x.id);if(code==='B10'){const p=block();button(p,'Confirmar status',()=>commit(code,'A07'));}}
      else if(code==='B11')chooseRows(activeCategories(s).concat([{id:'',nome:'Sem categoria'}]),x=>state.cat=x.id,x=>state.cat===x.id);
      else if(code==='B13')chooseObject(doc.caixinhas.filter(x=>!x.fim&&!doc.caixinhas.some(y=>y.pai===x.id)));
      else if(code==='B14')chooseObject(doc.dividas);
      else if(['A10','B15','B16'].includes(code)){
        chooseIds(s.meses.filter(x=>x.id!==m.id));
        if(code==='B15')extraField('Valor da cópia',[['manter','Levar o valor atual'],['zerar','Entrar zerado']],'manter');
      }
      else panelInfo([it.nome+' · '+money(it.valor)]);
      return;
    }
    if(code==='A11'){chooseLote();return;}
    if(['A12','B17','B18','B19','B20','B21','B22'].includes(code)){
      if(!state.lote.length){chooseLote();return;}
      const itens=state.lote.map(x=>m.itens[x.indice]).filter(Boolean),total=itens.reduce((a,x)=>a+x.valor,0);
      if(code==='B17')chooseRows(activeCategories(s).concat([{id:'',nome:'Sem categoria'}]),x=>state.cat=x.id,x=>state.cat===x.id);
      else if(code==='B18')chooseRows(s.status.concat([{id:'',nome:'Sem status'}]),x=>state.status=x.id,x=>state.status===x.id);
      else if(code==='B19')chooseObject(doc.caixinhas.filter(x=>!x.fim&&!doc.caixinhas.some(y=>y.pai===x.id)));
      else{for(const l of ['Itens selecionados','Itens','Selecionados'])txt(l,String(itens.length));for(const l of ['Valor total','Total'])txt(l,money(total));txt('Sobra antes',money(s.saldo));const efetivo=itens.reduce((t,x)=>t+((s.status.find(z=>z.id===x.status)?.modo==='adiado'||s.status.find(z=>z.id===x.status)?.modo==='fora')?0:x.valor),0);txt('Sobra depois',money(code==='B21'||code==='B22'?s.saldo+efetivo:s.saldo-(total-efetivo)));txt('Destino',doc.caixinhas.find(x=>x.id===obj())?.nome||'Selecione');if(code==='B21')extraField('Caixinha principal',[['','Criar sonhos independentes'],...options(doc.caixinhas.filter(x=>!x.pai&&!x.fim&&x.tipo==='sonho'))],'');panelInfo(itens.map(x=>x.nome+' · '+money(x.valor)));}
      return;
    }
    if(code==='A15'){chooseObject(doc.caixinhas.map(x=>({...x,detail:x.pai?'Subcaixinha':'Principal'})));return;}
    if(code==='B28'){if(!selectionRequired('Selecione uma caixinha',doc.caixinhas))return;const atual=doc.caixinhas.find(x=>x.id===obj());chooseRows(doc.caixinhas.filter(x=>!x.pai&&!x.fim&&x.id!==obj()&&x.id!==atual?.pai).concat(atual?.pai?[{id:'',nome:'Nenhuma — independente'}]:[]),x=>state.grupo=x.id,x=>state.grupo===x.id);return;}
    if(code==='S12'||code==='B31'){const x=info();ui.leafReplace(/^Máquina de lavar$/,x?.dados.nome||'Selecione um sonho');ui.leafReplace(/^Realizado em 25 dez$/,x?.dados.fim?'Realizado':'Em andamento');ui.leafReplace(/^Sonho — Máquina de lavar.*$/,x?x.dados.nome+' · '+(x.dados.fim?'Realizado':'Reaberto'):'Selecione um sonho');panelInfo(x?[x.dados.nome,x.dados.fim?'Realizado':'Em andamento']:['Selecione um sonho.']);return;}
    if(code==='S21'){const d=dInfo(s);ui.leafReplace(/^Empréstimo pessoal$/,d?.nome||'Selecione uma dívida');ui.leafReplace(/^Quitado$/,d?.situacao.estado==='quitada'?'Quitada':'Pagamento registrado');panelInfo(d?[d.nome,'Saldo: '+money(d.situacao.falta),d.situacao.estado==='quitada'?'Quitada':'Pagamento registrado']:['Selecione dívida.']);return;}
    if(code==='A19'){categoryHierarchy(s,doc);return;}
    if(code==='S30'||code==='B35'||code==='B36'||code==='B37'||code==='A20'||code==='B38'){
      const c=s.categorias.find(x=>x.id===state.cat),st=s.status.find(x=>x.id===state.status);
      if(code==='B36'){txt('Nome',st?.nome||'',false);choices('Modo financeiro',statusMode,st?.modo||'conta');choices('Cor',palette(st?.hex),st?.hex||color[0][0]);choices('Aplicar aos lançamentos',yes,'nao');}
      else if(code==='A20'){choices('Categoria antiga',options(s.categorias),state.cat||'');choices('Destino',options(s.categorias.filter(x=>!x.arquivada)));txt('Lançamentos afetados','Será calculado ao confirmar.');txt('Revisar','A categoria antiga permanece cadastrada.');}
      else if(code==='B38'){const p=state.pendente;panelInfo([p?'Origem: '+(s.categorias.find(x=>x.id===p.id)?.nome||''):'Selecione a origem.','Destino: '+(s.categorias.find(x=>x.id===p?.destino)?.nome||'')]);}
      else{
        txt('Nome',code==='S30'?(c?.nome||''):'',false);
        choices('Grupo',[['','Sem grupo'],...options(doc.grupos)],c?.grupo||s.categorias.find(x=>x.id===c?.pai)?.grupo||'');
        choices('Grupo pai',[['','Sem grupo'],['__novo','Criar grupo'],...options(doc.grupos)],code==='B35'?newCategoryGroup:'');
        choices('Cor',palette(c?.hex),c?.hex||color[0][0]);
        if(code==='S30'||code==='B35'){
          const parents=s.categorias.filter(x=>!x.pai&&x.id!==c?.id&&(!x.arquivada||x.id===c?.pai));
          extraField('Categoria pai',[['','Nenhuma (categoria principal)'],...options(parents)],code==='S30'?(c?.pai||''):newCategoryParent);
        }
        txt('Categoria',c?.nome||'Selecione categoria');txt('Lançamentos históricos',String(doc.meses.reduce((t,x)=>t+x.itens.filter(i=>i.cat===state.cat).length,0)));if(field('Limite mensal'))txt('Limite mensal','Configure em Tetos');
      }
      return;
    }
    if(code==='B39'){const p=block();for(const x of s.tetos)button(p,x.nome+' · '+x.pct+'%',()=>{state.teto=x.alvo;txt('Teto',x.nome);txt('Percentual',x.pct+'%');});return;}
    if(['S24','B40','B41','A22'].includes(code)){
      const h=(doc.desafios||[]).find(x=>x.id===obj());if(code!=='A22')selectionRequired('Selecione hábito',doc.desafios||[]);
      if(code==='A22'||code==='B40'){txt('Nome',h?.nome||'',false);txt('Desafio',h?.nome||'',false);choices('Tipo',[['marcar','Marcar dias'],['sem','Sem gastar']],code==='A22'?'sem':h?.tipo||'marcar');const cats=[['','Nenhuma'],...options(doc.grupos),...options(s.categorias)];if(code==='B40'){extraField('Categoria',cats,h?.alvo);extraField('Palavra opcional',null,h?.palavra);}choices('Categoria',cats,h?.alvo||'');txt('Palavra opcional',h?.palavra||'',false);date('Início',h?.inicio||new Date().toISOString().slice(0,10));date('Começa em',h?.inicio||new Date().toISOString().slice(0,10));numeric('Meta (dias)',h?.meta??30);numeric('Meta',h?.meta??30);}
      else if(h){const x=s.desafios.find(x=>x.id===h.id);ui.leafReplace(/^Registrar gastos$|^Registrar despesas$/,h.nome);ui.leafReplace(/^12 dias$/,x.situacao.atual+' dias');ui.leafReplace(/^Meta 30 dias$/,'Meta '+h.meta+' dias');ui.leafReplace(/^1\/1$/,x.situacao.total+'/'+(h.meta||'—'));ui.leafReplace(/^Pendente$/,x.situacao.hojeFeito?'Concluído':'Pendente');if(code==='S24')ui.habitCalendar(h.id);ui.leafReplace(/^Dia — 25 dez.*$/,new Date().toLocaleDateString('pt-BR')+' · '+(x.situacao.hojeFeito?'Cumprido':'Pendente')+' · '+x.situacao.atual+' dias');const mark=ui.stage.querySelector(code==='S24'?'[data-route="!B41"]':'[data-route="!S24"]');if(mark){mark.hidden=h.tipo!=='marcar'||Boolean(h.fim);mark.textContent=x.situacao.hojeFeito?'Desmarcar dia':'Marcar feito hoje';mark.dataset.control=mark.textContent;}panelInfo([h.nome,x.situacao.atual+' dias de sequência',x.situacao.hojeFeito?'Hoje concluído':'Hoje pendente']);}
      return;
    }
    if(code==='S26'||code==='A23'){const p=block();if(code==='S26'){for(const x of s.meses){const d=doc.meses.find(y=>y.id===x.id);p.append(ui.node('div',x.nome+' · Entradas '+money(d.entrada)+' · Saldo '+money(x.saldo)));}}else{
      const relatorio=ui.motor().relatorio(period),total=relatorio.categorias;
      const chooser=ui.node('select');for(const [k,l] of [['dia','Hoje'],['semana','Semana'],['mes','Mês atual'],['ano','12 meses']]){const o=ui.node('option',l);o.value=k;chooser.append(o);}chooser.value=period;chooser.onchange=()=>{period=chooser.value;ui.render();};p.append(chooser);
      p.append(ui.node('strong',relatorio.rotulo+' · '+money(relatorio.gasto)));
      for(const [cid,val] of Object.entries(total))button(p,(s.categorias.find(c=>c.id===cid)?.nome||'Sem categoria')+' · '+money(val),()=>ui.manage('A23',{tipo:period,cat:cid},'painelCategoria','Relatório detalhado'));if(!Object.keys(total).length)p.append(ui.node('p','Sem gastos para o período.'));
    }return;}
    if(code==='A27'||code==='B47'){const b=ui.motor().copias();chooseRows(b.map(x=>({id:x.indice,nome:new Date(x.quando).toLocaleString('pt-BR'),detail:x.motivo})),x=>{state.backup=x.id;if(code==='A27')ui.go('B47');else{txt('Cópia',x.nome);txt('Motivo',x.detail);}},x=>state.backup===x.id);const x=b.find(x=>x.indice===state.backup);if(x){txt('Cópia',new Date(x.quando).toLocaleString('pt-BR'));txt('Motivo',x.motivo);}return;}
    if(code==='A28'){panelInfo(['JSON, CSV e cópia HTML do aplicativo original.']);return;}
    if(code==='S37'||code==='A26'){fileForm(code);return;}
    if(code==='B45'){txt('Arquivo',importNames.join(', '));txt('Backup automático','Falha ao criar a cópia. Confirme somente se tiver outra cópia.');return;}
    if(code==='B46'){panelInfo([importError||'O arquivo não pôde ser validado.']);return;}
    if(code==='A29'){ui.leafReplace(/^3 meses carregados$/,importResult?importResult.meses+' meses processados':'Nenhuma importação');ui.leafReplace(/^1 ignorado$/,importError?'Erro de validação':'Sem arquivos ignorados');ui.leafReplace(/^Cópia guardada$/,importResult?.substituido?'Cópia anterior':'Dados preservados');panelInfo([importResult?importResult.meses+' meses processados.':'Nenhuma importação nesta sessão.']);return;}
    if(code==='S34'||code==='A25'||code==='B43'){const host=block();for(const e of ui.stage.querySelectorAll('[data-field],.ui-row,.ui-meta')){if(host.contains(e))continue;if(e.matches('[data-field]')&&e.parentElement?.tagName==='LABEL')e.parentElement.hidden=true;else e.hidden=true;}messageEditor(s,host);return;}
    if(code==='B42'){txt('Mensagem',selectedMessage?.texto||'Selecione mensagem');txt('Impacto','Nenhum lançamento será criado.');return;}
    if(code==='A24'){txt('Palavra',rule?.palavra||'',false);choices('Categoria',[['','Selecione…'],...options(s.categorias)],rule?.cat||'');txt('Regra existente',rule?.palavra||'Nova regra');const p=block();p.append(heading('Regras cadastradas'));button(p,'Nova regra',()=>{rule=null;ui.render();});if(rule)button(p,'Esquecer regra',()=>ui.go('B44'));ui.cloud().api('regras?select=palavra,cat&order=palavra').then(rows=>{if(!p.isConnected)return;for(const x of rows)button(p,x.palavra,()=>{rule=x;ui.render();});}).catch(e=>p.append(ui.node('p',e.message)));return;}
    if(code==='B44'){txt('Palavra',rule?.palavra||'Selecione uma regra');choices('Categoria',[['','Sem categoria'],...options(s.categorias)],rule?.cat||'');const e=field('Categoria');if(e)e.disabled=true;return;}
    if(code==='A02'||code==='A30'){ui.leafReplace(/^Sem internet$|^Sem conexão$/,navigator.onLine?'Conexão disponível':'Sem conexão');panelInfo([navigator.onLine?'Conexão disponível':'Sem conexão', 'Situação de sincronização: '+ui.syncStatus()]);return;}
    if(code==='B48'){panelInfo(['Alteração registrada no orçamento.']);return;}
    if(code==='S05'){const available=Math.max(0,s.saldo),targets=doc.caixinhas.filter(x=>!x.fim&&!doc.caixinhas.some(y=>y.pai===x.id));const current=allocations.filter(x=>targets.some(y=>y.id===x.id));allocations=targets.map(x=>current.find(y=>y.id===x.id)||{id:x.id,valor:0});
      const rows=[...ui.stage.querySelectorAll('[data-route="#decrement"]')];const p=block();p.append(heading('Distribuir '+money(available)));
      for(const e of rows)e.parentElement.parentElement.hidden=true;
      for(const [i,a] of allocations.entries()){const row=ui.node('div',undefined,'live-row');row.append(ui.node('strong',targets[i].nome));const less=ui.node('button','−'),more=ui.node('button','+'),input=ui.node('input');input.type='number';input.min='0';input.step='0.01';input.value=a.valor;input.setAttribute('aria-label','Valor para '+targets[i].nome);input.oninput=()=>a.valor=Number(input.value)||0;less.onclick=()=>{a.valor=Math.max(0,a.valor-25);input.value=a.valor;};more.onclick=()=>{a.valor=Math.min(available,a.valor+25);input.value=a.valor;};row.append(less,input,more);p.append(row);}if(!targets.length)p.append(ui.node('p','Crie um sonho ou investimento para distribuir a sobra.'));
      const meter=ui.stage.querySelector('.ui-metric');if(meter?.children[1])meter.children[1].textContent=money(available);return;}
  }
  function mutate(op,args,dest){ui.motor().operar(op,args);ui.message('Alteração registrada.');ui.go(dest);}
  function base(){return {...(state.item||{}),objeto:obj(),itens:state.lote,mesItem:state.item?.mesItem||month().id,ids:state.ids};}
  function amountArgs(){return {...base(),objeto:v('Subcaixinha')||obj(),valor:n('Valor'),mes:v('Mês')||v('Em qual mês')||v('Mês de origem')||v('Volta para mês')||v('Mês real')||month().id,situacao:v('Situação')||'pago',repetir:v('Repetir nos meses seguintes')==='sim'};}
  function commit(code,dest,label=''){
    let r=base(),op;
    if(code==='S05'){op='distribuir';r.alocacoes=allocations.filter(x=>x.valor>0);}
    else if(code==='B05'){op='renomearMes';r.nome=v('Novo nome');}
    else if(code==='B06'){op='tipoMes';r.tipo=v('Novo tipo');}
    else if(code==='A04')op='excluirMes';
    else if(code==='B08'||code==='B09')op='sobra';
    else if(code==='A06')op='vinculosSobra';
    else if(code==='A08'){op='detalhes';r.detalhes=Object.fromEntries([['Natureza','natureza'],['Prioridade','prioridade'],['Prazo','prazo'],['Vencimento','venc'],['Data','data'],['Recorrência','freq'],['Descrição','descricao'],['Observações','obs']].map(([l,k])=>[k,v(l)]));}
    else if(code==='S39')op='excluirItem';
    else if(code==='B10'||code==='B12'){op='status';r.id=state.status;}
    else if(code==='B11'){op='categoria';r.id=state.cat;}
    else if(code==='B13')op='vincularCaixa';
    else if(code==='B14')op='vincularDivida';
    else if(code==='B15'){op='copiar';r.zerar=v('Valor da cópia')==='zerar';}
    else if(code==='B16')op='removerOutros';
    else if(code==='B17'){if(state.cat===null)throw Error('Escolha a categoria.');op='loteCategoria';r.id=state.cat;}
    else if(code==='B18'){if(state.status===null)throw Error('Escolha o status.');op='loteStatus';r.id=state.status;}
    else if(code==='B20')op='loteGuardar';
    else if(code==='B21'){op='loteSonhos';r.destino=v('Caixinha principal');}
    else if(code==='B22')op='loteExcluir';
    else if(code==='B23'||code==='S10'||code==='S16'){r=amountArgs();op=v('Operação')==='resgatar'?'resgatar':'guardar';if(op==='resgatar'&&r.valor>ui.motor().caixaInfo(r.objeto)?.saldo.efetivo){state.pendente=r;ui.go('B25');return;}}
    else if(code==='B24'){r=amountArgs();const saldo=ui.motor().caixaInfo(r.objeto)?.saldo.efetivo;if(v('Resgatar tudo')==='sim')r.valor=Math.max(0,saldo);if(r.valor>saldo){state.pendente=r;ui.go('B25');return;}op='resgatar';}
    else if(code==='B25'){r={...state.pendente,negativo:true};op='resgatar';}
    else if(code==='A14'){r={...amountArgs(),destino:v('Destino')};if(r.valor>info()?.saldo.efetivo){state.pendente=r;ui.go('B26');return;}op='transferir';}
    else if(code==='B26'){r={...state.pendente,negativo:true};op='transferir';}
    else if(code==='B30'){op='comprar';r={...amountArgs(),valor:n('Valor pago'),id:v('Categoria')};}
    else if(code==='S12'){op='reabrir';}
    else if(code==='A13'){op='editarCaixa';r={...r,nome:v('Nome'),tipo:v('Tipo'),valor:n('Preço',true),inicial:n('Já guardado',true),prazo:v('Prazo'),horizonte:v('Horizonte'),hex:v('Cor')};dest=r.tipo==='investimento'?'S15':'S09';}
    else if(code==='B27'){op='sub';r={...r,nome:v('Nome'),valor:n('Meta',true),inicial:n('Já guardado',true)};}
    else if(code==='B28'){if(state.grupo===null)throw Error('Selecione o destino.');op='moverCaixa';r.destino=state.grupo;}
    else if(code==='A16'||code==='B29')op='excluirCaixa';
    else if(code==='S20'||code==='B34'){op='pagar';r=amountArgs();if(code==='S20')dest='S19';}
    else if(code==='B32'){op='aumentarDivida';r={...amountArgs(),valor:n('Valor do aumento')};}
    else if(code==='B33'){op='editarDivida';r={...r,nome:v('Nome'),valor:n('Valor inicial'),prazo:v('Quitar até'),hex:v('Cor')};}
    else if(code==='A18')op='excluirDivida';
    else if(code==='S30'||code==='B35'){op=code==='S30'?'categoriaEditar':'categoriaNova';r={...r,id:state.cat,nome:v('Nome'),grupo:v('Grupo')||v('Grupo pai'),grupoNovo:v('Grupo pai')==='__novo',pai:v('Categoria pai'),hex:v('Cor')};dest='A19';}
    else if(code==='B36'){op='statusSalvar';r={...r,id:state.status,nome:v('Nome'),modo:v('Modo financeiro'),hex:v('Cor'),aplicar:v('Aplicar aos lançamentos')==='sim'};}
    else if(code==='B37'){op='arquivarCategoria';r.id=state.cat;}
    else if(code==='B38'){op='reclassificar';r=state.pendente;}
    else if(code==='B39'){op='removerTeto';r.id=state.teto;}
    else if(code==='A22'||code==='B40'){op=code==='A22'?'habito':label==='Encerrar desafio'?'encerrarHabito':label==='Excluir'?'excluirHabito':'editarHabito';r={...r,nome:v('Nome')||v('Desafio'),tipo:v('Tipo'),inicio:v('Início')||v('Começa em'),meta:n(code==='A22'?'Meta (dias)':'Meta',true),alvo:v('Categoria'),palavra:v('Palavra opcional')};}
    else if(code==='S24'||code==='B41'){op='marcarHabito';const habit=ui.motor().resumo().desafios.find(x=>x.id===r.objeto);if(!habit)throw Error('Selecione hábito.');r.sim=!habit.situacao.hojeFeito;}
    else if(code==='A27')op='backup';
    else if(code==='B47'){op='restaurar';r.indiceBackup=state.backup;}
    else if(code==='B48')op='desfazer';
    else return false;
    if(op?.startsWith('lote')||op==='statusSalvar'&&r.aplicar)r.mesItem=state.loteMes;
    mutate(op,r,dest);if(code==='S05')allocations=[];if(['B20','B21','B22','B17','B18'].includes(code))state.lote=[];return true;
  }
  function action(code,route,label){
    if(code==='S34'||code==='A25'||code==='B43'){
      if(route==='!S33'||route==='B43'&&label==='Aceitar proposta')return asyncAction(()=>whatsappFinish(false));
      if(route==='#add-item'){proposals.push({destino:'mes',mes:month().nome,nome:'',valor:0});ui.render();return true;}
    }
    if(code==='B42'&&route==='!S33')return asyncAction(()=>whatsappFinish(true));
    if(code==='A24'&&route==='!A24'){const palavra=normalize(v('Palavra')),cat=v('Categoria');if(!palavra||!cat)throw Error('Informe palavra e categoria.');return asyncAction(async()=>{await ui.cloud().api('regras',{method:'POST',headers:{Prefer:'resolution=merge-duplicates'},body:JSON.stringify([{palavra,cat}])});rule=null;ui.render();});}
    if(code==='B44'&&route==='!A24'){if(!rule)throw Error('Selecione uma regra.');return asyncAction(async()=>{await ui.cloud().api('regras?palavra=eq.'+encodeURIComponent(rule.palavra),{method:'DELETE'});rule=null;ui.go('A24');});}
    if(code==='S37'&&route==='!A29'){importMode=v('Modo');if(importMode==='substituir'){ui.go('A26');return true;}runImport();return true;}
    if(code==='A26'&&route==='B45'){importMode='substituir';runImport();return true;}
    if(code==='B45'&&route==='!A29'){runImport(true);return true;}
    if(code==='A30'&&route==='!S01')return asyncAction(async()=>{await ui.cloud().sincronizar();ui.go('S01');});
    if(route.startsWith('!'))return commit(code,route.slice(1),label);
    if(code==='B24'&&route==='#withdraw')return commit(code,info()?.dados.tipo==='investimento'?'S15':'S09',label);
    if(code==='A14'&&route==='#transfer')return commit(code,info()?.dados.tipo==='investimento'?'S15':'S09',label);
    if(code==='B48'&&route==='#undo')return commit(code,'S02',label);
    if(code==='A20'&&route==='B38'){state.pendente={id:v('Categoria antiga'),destino:v('Destino')};ui.go(route);return true;}
    if(code==='S11'&&route==='B30'){state.pendente={valor:n('Preço pago'),data:v('Data da compra')};ui.go(route);return true;}
    if(code==='A17'&&route==='B32'){state.pendente={valor:n('Aumento'),mes:v('Mês real')};ui.go(route);return true;}
    if(code==='A28'&&route==='#export'){if(label==='HTML'){ui.manage('A28',undefined,'arqApp','Salvar aplicativo HTML');return true;}ui.motor().exportar(label==='CSV'?'CSV':'JSON');ui.message('Exportação solicitada.');return true;}
    if(code==='A28'&&route==='#shortcuts'){ui.manage('A28',undefined,'btnAtalhos','Atalhos de teclado');return true;}
    if(code==='A19'&&route==='#toggle-archived'){showArchived=!showArchived;ui.render();return true;}
    if(code==='A19'&&route==='B35'&&label.includes('Adicionar')){newCategory();return true;}
    if(code==='A19'&&route==='B36'&&label.includes('Adicionar'))state.status=null;
    if(code==='A23'&&route==='#period'){const p=block();for(const [k,l] of [['dia','Hoje'],['semana','Semana'],['mes','Mês atual'],['ano','12 meses']])button(p,l,()=>{period=k;ui.render();});return true;}
    if(code==='A23'&&(route==='#drill'||route==='#table')){const p=block();const d=$doc();for(const x of d.meses.filter(x=>x.tipo!=='cenario')){const s=ui.motor().resumo().meses.find(y=>y.id===x.id);button(p,x.nome+' · '+money(s?.saldo||0),()=>{ui.motor().selecionarMes(x.id);ui.go('S02');});}return true;}
    return false;
  }
  function enter(dest,previous){
    if(dest===previous)return;
    if(dest==='A06')state.ids=$doc().meses.filter(m=>m.sobraAnterior==='sim').map(m=>m.id);
    if(['A10','B15','B16'].includes(dest)&&!(['A10','B15'].includes(previous)&&dest==='B15'))state.ids=[];
    if(dest==='A11'&&!['A12','B17','B18','B19','B20','B21','B22'].includes(previous)){state.lote=[];state.loteMes=month().id;}
    if(dest==='B11')state.cat=getItem()?.cat||'';
    if(dest==='B10'||dest==='B12')state.status=getItem()?.status||'';
    if(dest==='B17')state.cat=null;
    if(dest==='B18')state.status=null;
    if(['B13','B14','B19'].includes(dest)){state.objeto=dest==='B13'?getItem()?.cx||null:dest==='B14'?getItem()?.dv||null:null;ui.setObject(state.objeto);}
    if(dest==='B28')state.grupo=null;
    if(dest==='B32'&&previous!=='A17')state.pendente=null;
    if(dest==='B30'&&previous!=='S11')state.pendente=null;
  }
  return {routes,render,action,state,enter,selectObject(id){state.objeto=id;},selectItem(item){if(item)state.item={indice:item.indice,mesItem:item.mes,original:item.original};},selectMessage(m){selectedMessage=m;proposals=JSON.parse(JSON.stringify(m.proposta?.itens?.length?m.proposta.itens:[{destino:'mes',mes:month().nome,nome:'',valor:0}]));}};
};
