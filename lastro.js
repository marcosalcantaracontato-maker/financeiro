(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const engine = $('engine'), stage = $('stage');
  const designs = window.LASTRO_SCREENS;
  const extras = window.LASTRO_EXTRAS;
  const authScreens=new Set(['A01','A02','B01','B02','B03']);
  const live = new Set(['A01','B01','B02','B03','A03','A05','A21','B07','S01','S02','S03','S04','S06','S07','S08','S09','S13','S14','S15','S17','S18','S19','S22','S23','S25','S27','S28','S29','S31','S32','S33','S35','S36','S38']);
  const forms = new Set(['A01','A21','B07','S03','S04','S06','S08','S14','S18','S23','S27','S31','S38']);
  const groups = {
    btnNovoMes:'S06 B04',btnMeses:'A03 A04 B05 B06',btnEntradas:'A05 B07 B08',
    fSobra:'S05 A06 B09',pendTopo:'A07 B10',editarItem:'A08 A09 A10 B11 B12 B13 B14 B15 B16 S39',
    fSelecionar:'A11 A12 B17 B18 B19 B20 B21 B22',sonhos:'S09 S10 S11 S12 A13 A14 A15 A16 B23 B24 B25 B26 B27 B28 B29 B30 B31',
    investimentos:'S15 S16',dividas:'S19 S20 S21 A17 A18 B32 B33 B34',
    fDesafios:'S22 S23 S24 A22 B40 B41',fPainel:'S25 A23',fComparar:'S26 S27',
    fVenc:'S28',fAjustes:'S29 S30 A19 A20 B35 B36 B37 B38',fTetos:'A21 B39',
    fFiltros:'S31 S32',whats:'S33 S34 A24 A25 B42 B43 B44',arqImportar:'S37 A29 B46',
    arqSubstituir:'A26 B45',arqSalvar:'A27 B47',arqCsv:'A28',addItem:'S40',salvo:'A30 B48',nuvem:'A02'
  };
  const native = Object.fromEntries(Object.entries(groups).flatMap(([target, codes]) => codes.split(' ').map(code => [code,target])));
  // Ações explícitas do módulo. As ferramentas avançadas reutilizam os controles completos do motor original.
  const toolsets={
    S01:[['Orçamento mensal','S02'],['Categorias e subcategorias','A19'],['Gestão da Vida','native:btnVida'],['Vencimentos','S28'],['WhatsApp','S33']],
    S02:[['Entradas','A05'],['Organizar meses','A03'],['Categorias e subcategorias','A19'],['Busca geral','S31'],['Filtros detalhados','native:fFiltros'],['Marcar vários','A11'],['Ordenar','native:fAgrupar'],['Vencimentos','S28'],['Sobra entre meses','A06'],['Distribuir sobra ou corrigir déficit','native:fSobra'],['Adiamentos','A07'],['Comparar meses','S26']],
    S03:[['Categorias e subcategorias','A19']],
    S04:[['Detalhes e recorrência','A08'],['Categoria','B11'],['Status','B12'],['Vincular a sonho/investimento','B13'],['Vincular a dívida','B14'],['Copiar para meses','B15'],['Remover de outros meses','B16'],['Inserir, mover ou desligar vínculos','native:menuLinha'],['Excluir lançamento','S39']],
    A03:[['Novo mês','S06'],['Renomear mês','B05'],['Real ou cenário','B06'],['Sobra entre meses','A06'],['Comparar','S26'],['Organização completa','native:btnMeses']],
    A05:[['Adicionar fonte de renda','B07'],['Sobra de mês anterior','B08'],['Entradas completas','native:btnEntradas']],
    S07:[['Hierarquia de sonhos e caixinhas','A15'],['Gerenciar todos os sonhos','native:sonhos']],
    S09:[['Editar sonho','A13'],['Transferir dinheiro','A14'],['Criar subcaixinha','B27'],['Mover caixinha','B28'],['Histórico e gestão','native:sonhos'],['Reabrir sonho','S12'],['Excluir sonho','B29']],
    S13:[['Hierarquia de investimentos','A15'],['Gerenciar todos os investimentos','native:investimentos']],
    S15:[['Editar investimento','A13'],['Transferir dinheiro','A14'],['Criar subcaixinha','B27'],['Mover caixinha','B28'],['Histórico e gestão','native:investimentos'],['Excluir investimento','B29']],
    S17:[['Gerenciar todas as dívidas','native:dividas']],
    S19:[['Editar valor e dados','B33'],['Aumentar dívida','B32'],['Ver histórico detalhado','native:historicoDivida'],['Excluir dívida','A18']],
    S22:[['Desafio sem gasto','A22'],['Histórico e desafios completos','native:fDesafios']],
    S24:[['Editar e encerrar hábito','B40'],['Histórico completo','native:fDesafios']],
    S25:[['Relatórios por grupo e subcategoria','native:fPainel'],['Painel por período','A23'],['Comparar meses','S26'],['Simular renda','S27']],
    A23:[['Painel completo por período, grupo e subcategoria','native:fPainel']],
    S26:[['Comparação completa por grupos, categorias e cenários','native:fComparar']],
    S28:[['Vencimentos completos','native:fVenc'],['Busca geral','S31']],
    S29:[['Categorias e subcategorias','A19'],['Criar teto','A21'],['Remover teto','B39'],['Gestão completa dos tetos','native:fTetos']],
    A19:[['Gestão completa de grupos, categorias e status','native:fAjustes'],['Reclassificar lançamentos','A20'],['Tetos de gastos','S29']],
    S30:[['Voltar à hierarquia','A19'],['Arquivar ou reativar','B37'],['Reclassificar lançamentos','A20'],['Gestão completa','native:fAjustes']],
    A15:[['Gerenciar sonhos','native:sonhos'],['Gerenciar investimentos','native:investimentos']],
    S31:[['Busca geral avançada','native:fTodosMeses'],['Filtros detalhados do mês','native:fFiltros']],
    S32:[['Busca geral avançada','native:fTodosMeses']],
    S05:[['Distribuir sobra, ajustar lançamentos ou corrigir déficit','native:fSobra']],
    A11:[['Seleção e ações em lote completas','native:fSelecionar']],
    A12:[['Seleção e ações em lote completas','native:fSelecionar']],
    S38:[['Maiúscula automática','native:btMaiuscula'],['Movimento contínuo','native:btMov']],
    S33:[['Regras aprendidas','A24'],['Assistente completo','native:whats']],
    S35:[['Gestão da Vida','native:btnVida'],['Categorias e subcategorias','A19'],['Tetos de gastos','S29'],['Organizar meses','A03'],['Busca geral','S31'],['Relatórios completos','native:fPainel']],
    S36:[['Backup e arquivo completo','native:arqSalvar'],['Salvar aplicativo HTML','native:arqApp'],['Exportar CSV','A28'],['Substituir dados','A26'],['Restaurar cópia','A27'],['Atalhos completos','native:btnAtalhos']]
  };
  const allTools=[
    ['Orçamento mensal',[['Orçamento','S02'],['Organizar meses e cenários','native:btnMeses'],['Orçamento completo','native:'],['Fontes de renda','native:btnEntradas'],['Ordenar','native:fAgrupar'],['Filtros detalhados do mês','native:fFiltros'],['Seleção múltipla','native:fSelecionar'],['Distribuir sobra','S05'],['Distribuir ou corrigir déficit','native:fSobra'],['Sobra entre meses','A06'],['Adiamentos','A07'],['Vencimentos','native:fVenc'],['Busca geral','native:fTodosMeses']]],
    ['Categorias e planejamento',[['Grupos, categorias, subcategorias e status','A19'],['Editar, ordenar ou remover grupos e categorias','native:fAjustes'],['Reclassificar lançamentos','A20'],['Tetos por grupo, categoria e subcategoria','native:fTetos']]],
    ['Sonhos e investimentos',[['Sonhos','S07'],['Investimentos','S13'],['Sonhos completos, subcaixinhas e transferências','native:sonhos'],['Investimentos completos','native:investimentos']]],
    ['Dívidas e hábitos',[['Dívidas','S17'],['Editar valores, aumentos, pagamentos e histórico','native:dividas'],['Hábitos','S22'],['Desafios completos','native:fDesafios'],['Gestão da Vida','native:btnVida']]],
    ['Relatórios',[['Painel por dia, semana, mês e 12 meses','native:fPainel'],['Comparar meses','S26'],['Simular renda','S27'],['WhatsApp e mensagens a conferir','S33'],['Regras do assistente','A24']]],
    ['Dados e arquivos',[['Dados e sincronização','A02'],['Salvar JSON','native:arqSalvar'],['Salvar HTML','native:arqApp'],['Exportar CSV','native:arqCsv'],['Importar meses','S37'],['Substituir dados','A26'],['Cópias e restauração','A27'],['Atalhos','native:btnAtalhos'],['Maiúscula automática','native:btMaiuscula'],['Movimento contínuo','native:btMov'],['Aparência','S38']]]
  ];
  function toolAction(label,dest){
    if(dest==='native:historicoDivida'){manage('HISTORICO_DIVIDA',selectedObject,undefined,'Histórico da dívida');return;}
    if(dest==='native:menuLinha'){if(!selected||selected.mes!==snapshot().ativo||selected.original!==motor().original(selected.indice))return message('Selecione novamente o lançamento.');manage('menuLinha',selected.indice,undefined,label);return;}
    if(dest.startsWith('native:')){const target=dest.slice(7);manage(code,undefined,target,label);return;}
    toolsOpen=false;go(dest);
  }
  function actionButton(label,dest){const b=node('button',label,'module-action');b.type='button';b.onclick=()=>toolAction(label,dest);return b;}
  function moduleTools(){
    const bar=$('moduleTools');bar.replaceChildren();bar.hidden=!logged();if(bar.hidden)return;
    const row=node('div',undefined,'module-actions');for(const [label,dest] of toolsets[code]||[]){if(code==='S09'&&dest==='S12'&&!snapshot().caixas.find(x=>x.id===selectedObject)?.fim)continue;row.append(actionButton(label,dest));}
    if(row.childElementCount)bar.append(row);
    const details=node('details',undefined,'all-tools');details.open=toolsOpen;details.addEventListener('toggle',()=>{toolsOpen=details.open;});
    const summary=node('summary','Todas as funcionalidades do LASTRO');details.append(summary);
    const grid=node('div',undefined,'tool-groups');for(const [name,actions] of allTools){const section=node('section',undefined,'tool-group');section.append(node('strong',name));for(const [label,dest] of actions)section.append(actionButton(label,dest));grid.append(section);}
    details.append(grid);bar.append(details);
  }
  let toolsOpen=false;
  const cash = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
  const node = (tag,text,cls) => { const e=document.createElement(tag); if(text!==undefined)e.textContent=text; if(cls)e.className=cls; return e; };
  const desktopMedia=matchMedia('(min-width: 1060px)');
  let code='A01', dark=localStorage.getItem('lastro-theme')==='dark', desktop=desktopMedia.matches, history=[], ready=false, selected=null, selectedObject=null, hidden=localStorage.getItem('lastro-privacy')==='true', lastLogin=false, messageTimer, search={q:'',periodo:'tudo',cat:'',status:'',minimo:null};
  const mode=()=> (desktop?2:0)+(dark?1:0);
  const motor=()=>engine.contentWindow.lastroMotor;
  const cloud=()=>engine.contentWindow.nuvem;
  const authenticated=()=>ready && !!cloud()?.logado();
  function logged(){
    if(!authenticated())return false;
    try{return engine.contentDocument.getElementById('nuvem')?.dataset.estado==='salvo'||!!engine.contentWindow.localStorage.getItem('financeiro-sync');}catch{return false;}
  }
  const snapshot=()=>motor().resumo();
  const screen=()=>designs[mode()+'-'+code];
  const money=v=>hidden?'••••':cash.format(Number(v)||0);
  const title=c=>designs['0-'+c]?.name||c;
  const artChecks=new Map();
  function checkArtwork(url){
    if(artChecks.has(url))return artChecks.get(url);
    const result=new Promise(resolve=>{const img=new Image();img.onerror=()=>resolve(false);img.onload=()=>{try{const canvas=document.createElement('canvas');canvas.width=96;canvas.height=60;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,96,60);const pixels=ctx.getImageData(0,0,96,60).data;let blank=0;for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<10||pixels[i]+pixels[i+1]+pixels[i+2]<9)blank++;}resolve(blank/(pixels.length/4)<0.45);}catch{resolve(true);}};img.src=url;});
    artChecks.set(url,result);return result;
  }
  function ensureArtwork(){
    const r=screen(), el=stage.querySelector('.artwork');if(!el)return;
    const a=r.kind==='state'?r.artCode:r.code,variant=mode(),original='assets/'+variant+'-'+a+'.jpg';
    checkArtwork(original).then(async valid=>{if(valid||!el.isConnected)return;const candidates=[variant^1,variant^2,variant^3];for(const k of candidates){const fallback='assets/'+k+'-'+a+'.jpg';if(await checkArtwork(fallback)&&el.isConnected){el.style.backgroundImage='url("'+fallback+'")';if(k%2!==variant%2)el.style.filter='invert(1) sepia(.24) hue-rotate(24deg) saturate(.65) brightness(.82)';el.dataset.artworkFallback='true';return;}}});
  }
  function message(text){$('message').textContent=text;$('message').hidden=false;clearTimeout(messageTimer);messageTimer=setTimeout(()=>$('message').hidden=true,5500);}
  function scale(){
    const w=desktop?1440:390,available=$('previewBox').clientWidth;
    const s=Math.min(available/w,desktop?1.1:560/390),root=stage.firstElementChild;
    if(!root||!s)return;
    stage.style.setProperty('--reading-min',Math.max(13,Math.ceil(13/s))+'px');
    if(desktop){root.style.height='900px';root.style.height=Math.max(900,root.scrollHeight)+'px';}
    stage.style.transform='scale('+s+')';
    $('previewSize').style.width=w*s+'px';
    $('previewSize').style.height=Math.ceil(stage.scrollHeight*s)+'px';
  }
  function readingSurfaces(){
    const root=stage.firstElementChild;
    if(!root)return;
    for(const panel of root.children){
      if(panel.classList.contains('artwork')||panel.getAttribute('aria-hidden')==='true')continue;
      if(!panel.textContent.trim()&&!panel.querySelector('input,select,button'))continue;
      if(panel.style.top==='0px'&&panel.style.position==='absolute'){panel.classList.add('reading-header');continue;}
      panel.classList.add('reading-surface');
      if(panel.style.position==='absolute'&&!panel.style.backgroundColor&&!panel.style.backgroundImage)panel.classList.add('reading-overlay');
    }
    for(const e of root.querySelectorAll('div,span,p,strong,small,label,button,input,select,textarea')){
      if(e.closest('.artwork')||e.closest('[aria-hidden="true"]'))continue;
      const hasText=[...e.childNodes].some(n=>n.nodeType===Node.TEXT_NODE&&n.textContent.trim());
      if(!hasText&&!e.matches('button,input,select,textarea'))continue;
      if(e.style.fontSize){e.style.setProperty('--reading-size',e.style.fontSize);if(e.style.lineHeight)e.style.setProperty('--reading-line',e.style.lineHeight);e.classList.add('reading-type');}
      if(e.matches('input,select,textarea'))continue;
      if(e.matches('button.ui-action')){
        const fill=e.style.backgroundColor;
        e.classList.add(fill&&fill!=='transparent'&&!fill.endsWith(', 0)')?'reading-primary':'reading-secondary');
        continue;
      }
      const filled=[e,e.parentElement].find(x=>x&&!x.classList.contains('reading-surface')&&!x.classList.contains('reading-header')&&x.style.backgroundColor&&x.style.backgroundColor!=='transparent'&&!x.style.backgroundColor.startsWith('rgba'));
      if(filled){
        const rgb=filled.style.backgroundColor.match(/\d+/g)?.map(Number);
        if(rgb?.length===3){const l=.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2];e.style.setProperty('--reading-on-fill',l>145?'#222820':'#fffdf6');e.classList.add('reading-fill-text');continue;}
      }
      const c=e.style.color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if(c&&Number(c[1])>Number(c[2])*1.22&&Number(c[1])>Number(c[3])*1.18)e.classList.add('reading-negative');
      else if(c&&Number(c[2])>Number(c[1])*1.12&&Number(c[2])>Number(c[3])*1.12)e.classList.add('reading-accent');
      else e.classList.add('reading-ink');
    }
  }
  function settings(){document.body.classList.toggle('dark',dark);$('theme').textContent=dark?'Claro':'Escuro';$('management').disabled=!logged();$('session').textContent=logged()?'Sessão ativa':authenticated()?'Sincronizando…':ready?'Acesso à conta':'Carregando…';}
  // Each detailed workspace uses the matching illustration of the immersive screen.
  const managementScenes={ajustes:'A19',caixas:'S07',dividas:'S17',atalhos:'S36',reclass:'A20',vencimentos:'S28',vida:'S22',buscaGeral:'S31',comparativo:'S26',painel:'S25',tetos:'S29',desafios:'S22',conferir:'S33'};
  const managementTargets={btnMeses:'A03',btnNovoMes:'S06',btnEntradas:'A05',fAgrupar:'S02',fSelecionar:'A11',fTodosMeses:'S31',fVenc:'S28',fAjustes:'A19',fTetos:'S29',fDesafios:'S22',btnVida:'S22',sonhos:'S07',investimentos:'S13',dividas:'S17',fPainel:'S25',fComparar:'S26',whats:'S33',btnAtalhos:'S36',editarItem:'S04',fSobra:'S05',pendTopo:'A07',fFiltros:'S31',arqSalvar:'S36',arqApp:'S36',arqCsv:'A28',arqImportar:'S37',arqSubstituir:'A26',salvo:'A30',nuvem:'A02',addItem:'S03'};
  let managementScene='S02';
  function themeEngine(){
    if(!ready)return;
    const root=engine.contentDocument.documentElement;
    root.classList.add('lastro-management');root.classList.toggle('lastro-dark',dark);
    const variant=mode();
    const art=scene=>`url("assets/${variant}-${scene}.jpg")`;
    root.style.setProperty('--lastro-art',art(managementScene));
    for(const [panel,scene] of Object.entries(managementScenes))root.style.setProperty(`--art-${panel}`,art(scene));
    root.style.setProperty('--art-investimentos',art('S13'));
    $('managerTheme').textContent=dark?'Claro':'Escuro';
  }
  function replaceMetric(label,value,detail){for(const el of stage.querySelectorAll('.ui-metric')){if(el.children[0]?.textContent.trim().toLowerCase()!==label.toLowerCase())continue;if(el.children[1])el.children[1].textContent=money(value);if(el.children[2])el.children[2].textContent=detail||'';}}
  function leafReplace(match,value){for(const el of stage.querySelectorAll('div,span'))if(!el.children.length&&match.test(el.textContent.trim()))el.textContent=value;}
  function list(rows, renderRow, selector='.ui-row'){let old=[...stage.querySelectorAll(selector)];if(!old.length&&selector==='.ui-row')old=[...stage.querySelectorAll('.ui-meta')];if(!old.length)return;const list=node('div',undefined,'live-list');old[0].before(list);old.forEach(x=>x.remove());fillList(list,rows,renderRow);}
  function fillList(host,rows,renderRow){host.replaceChildren();if(!rows.length)host.append(node('p','Nenhum registro neste módulo.'));for(const row of rows){const item=renderRow(row),button=node('button',undefined,'live-row');button.type='button';const label=node('span');label.append(node('strong',item.name),node('small',item.detail||''));button.append(label,node('span',item.amount,'amount'));button.onclick=item.click;host.append(button);}}
  function recordActions(records,route,kind){
    const host=stage.querySelector('.live-list');if(!host)return;
    const rows=[...host.querySelectorAll(':scope > .live-row')];
    rows.forEach((row,index)=>{
      const record=records[index];if(!record)return;
      const wrap=node('div',undefined,'record-row'),edit=node('button','Editar','module-action');edit.type='button';edit.setAttribute('aria-label','Editar '+kind+' '+record.nome);
      edit.onclick=()=>{selectedObject=record.id;go(route);};row.replaceWith(wrap);wrap.append(row,edit);
    });
  }
  function monthPicker(s){const p=node('select',undefined,'live-month');p.setAttribute('aria-label','Selecionar mês');s.meses.forEach(m=>{const o=node('option',m.nome+(m.tipo==='cenario'?' · cenário':''));o.value=m.id;p.append(o);});p.value=s.ativo;p.onchange=()=>{motor().selecionarMes(p.value);render();};const meter=stage.querySelector('.ui-metric');if(meter)meter.parentElement.before(p);}
  function categoryPath(s,id){
    const c=s.categorias.find(x=>x.id===id);if(!c)return 'Sem categoria';
    const parent=s.categorias.find(x=>x.id===c.pai),group=s.grupos.find(x=>x.id===(parent||c).grupo);
    return [group?.nome,parent?.nome,c.nome].filter(Boolean).join(' / ');
  }
  function categoryChoices(s,includeArchived=false,selectedId=''){
    const archived=x=>x.arquivada||s.categorias.find(p=>p.id===x.pai)?.arquivada;
    return s.categorias.filter(x=>includeArchived||!archived(x)||x.id===selectedId).map(x=>[x.id,categoryPath(s,x.id)+(archived(x)?' (arquivada)':'')]);
  }
  function categoryChart(s){
    const label=[...stage.querySelectorAll('div')].find(e=>!e.children.length&&e.textContent.trim()==='POR CATEGORIA');if(!label)return;
    const box=label.parentElement,svg=box.querySelector('svg');if(!svg)return;
    const sums=new Map();for(const x of s.itens){if(['adiado','fora'].includes(x.modo)||!Number.isFinite(x.valor))continue;const name=categoryPath(s,x.cat);sums.set(name,(sums.get(name)||0)+x.valor);}
    const entries=[...sums].filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]), total=entries.reduce((a,x)=>a+x[1],0);const colors=dark?['#B3C295','#AE9265','#D49C80','#8EA1A0']:['#4B5836','#A98A58','#A85E44','#6F837C'];
    const circles=[...svg.querySelectorAll('circle')];circles.slice(1).forEach(e=>e.remove());let offset=0;
    for(const [i,[name,value]] of entries.entries()){const c=document.createElementNS('http://www.w3.org/2000/svg','circle'),length=308*value/total;for(const [k,v] of Object.entries({cx:90,cy:75,r:49,fill:'none',stroke:colors[i%colors.length],'stroke-width':17,'stroke-dasharray':length+' 308','stroke-dashoffset':-offset,transform:'rotate(-90 90 75)'}))c.setAttribute(k,v);svg.append(c);offset+=length;}
    for(const e of [...box.children])if(e!==label&&e!==svg)e.remove();
    const legends=node('div',undefined,'live-list');for(const [name,value] of entries){const p=node('div',name+' · '+Math.round(value/total*100)+'%');legends.append(p);}if(!total)legends.append(node('div','Sem despesas positivas'));box.append(legends);
  }
  function progressBar(ratio){
    const bar=[...stage.querySelectorAll('div')].find(el=>el.style.backgroundImage.includes('repeating-linear-gradient')&&el.style.width.endsWith('%')&&el.style.height==='100%');
    if(!bar)return;const pct=Math.max(0,Math.min(100,Math.round(ratio*100)));bar.style.width=pct+'%';bar.parentElement.setAttribute('role','progressbar');bar.parentElement.setAttribute('aria-label','Progresso');bar.parentElement.setAttribute('aria-valuenow',String(pct));bar.parentElement.setAttribute('aria-valuemin','0');bar.parentElement.setAttribute('aria-valuemax','100');
  }
  function balanceChart(months){
    const svg=[...stage.querySelectorAll('svg[viewBox]')].find(el=>el.viewBox.baseVal.width>100&&el.querySelector('path'));
    if(!svg)return;svg.replaceChildren();svg.setAttribute('role','img');svg.setAttribute('aria-label','Evolução real do saldo dos meses');
    const {width:w,height:h}=svg.viewBox.baseVal,values=months.map(m=>m.saldo),lo=Math.min(0,...values),hi=Math.max(0,...values),span=hi-lo||1;
    const x=i=>months.length>1?12+i*(w-24)/(months.length-1):w/2,y=v=>h-12-(v-lo)*(h-24)/span;
    function shape(tag,attrs){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);svg.append(e);return e;}
    const accent=dark?'#B3C295':'#4B5836';shape('line',{x1:12,x2:w-12,y1:y(0),y2:y(0),stroke:dark?'#65705B':'#A69D82','stroke-dasharray':'4 4'});
    if(months.length>1)shape('polyline',{points:months.map((m,i)=>`${x(i)},${y(m.saldo)}`).join(' '),fill:'none',stroke:accent,'stroke-width':2.5});
    months.forEach((m,i)=>{const dot=shape('circle',{cx:x(i),cy:y(m.saldo),r:4,fill:accent});const title=document.createElementNS('http://www.w3.org/2000/svg','title');title.textContent=m.nome+' · '+money(m.saldo);dot.append(title);});
  }
  function habitCalendar(id){
    const marks=[...stage.querySelectorAll('div,span')].filter(e=>!e.children.length&&/^(✓|6|7)$/.test(e.textContent.trim()));
    if(!marks.length)return;
    const parent=marks[0].parentElement.parentElement,days=id?motor().diasHabito(id):[];
    if(days.length!==7){parent.hidden=true;return;}
    parent.setAttribute('role','group');parent.setAttribute('aria-label','Últimos sete dias do hábito');
    marks.slice(0,7).forEach((el,i)=>{const d=days[i],button=node('button',d.feito?'✓':d.data.slice(-2));button.type='button';button.disabled=!d.disponivel;button.setAttribute('aria-pressed',String(d.feito));button.setAttribute('aria-label',(d.feito?'Desmarcar ':'Marcar ')+d.data);button.style.cssText=el.style.cssText;button.style.background='transparent';button.style.border='0';button.style.cursor=d.disponivel?'pointer':'default';button.style.color=d.feito?(dark?'#151A16':'#F0E9DA'):(dark?'#E8E1D0':'#4B5836');el.parentElement.style.backgroundColor=d.feito?(dark?'#B49A63':'#4B5836'):'transparent';button.onclick=()=>{try{motor().operar('marcarHabito',{objeto:id,data:d.data,sim:!d.feito});render();}catch(e){message(e.message);}};el.replaceWith(button);});
  }
  function chooseDetail(rows,caption){const p=node('div',undefined,'live-detail');p.append(node('strong',caption));for(const x of rows){const b=node('button',x.nome,'live-row');b.onclick=()=>{selectedObject=x.id;render();};p.append(b);}if(!rows.length)p.append(node('p','Nenhum registro disponível.'));stage.firstElementChild.append(p);for(const e of stage.querySelectorAll('.ui-action,.ui-row,.ui-meta'))if(!p.contains(e))e.hidden=true;}
  function editEntry(s,index){const entry=s.entradas[index];if(!entry)return;stage.querySelector('[data-entry-editor]')?.remove();const p=node('div',undefined,'live-detail');p.dataset.entryEditor='true';p.append(node('strong','Editar entrada'));const name=node('input'),amount=node('input');name.value=entry.nome;name.setAttribute('aria-label','Nome da entrada');name.readOnly=!!entry.auto;amount.value=String(entry.valor).replace('.',',');amount.inputMode='decimal';amount.setAttribute('aria-label','Valor da entrada');p.append(name,amount);
    const args={indice:index,mesItem:s.ativo,original:JSON.stringify(entry)};
    const save=node('button','Salvar entrada');save.onclick=()=>{try{const valor=motor().analisarValor(amount.value);if(!valor.ok)throw Error(valor.motivo||'Informe um valor válido.');motor().operar('editarEntrada',{...args,nome:name.value,valor:valor.v});render();message('Entrada atualizada.');}catch(e){message(e.message);}};p.append(save);
    const del=node('button','Remover entrada');del.disabled=s.entradas.length===1&&!entry.auto;del.onclick=()=>{if(!confirm('Remover esta entrada?'))return;try{motor().operar('excluirEntrada',args);render();message('Entrada removida.');}catch(e){message(e.message);}};p.append(del);const close=node('button','Cancelar');close.onclick=()=>{p.remove();scale();};p.append(close);stage.querySelector('.live-list')?.after(p);scale();}
  function finance(s){
    leafReplace(/^Dez 2026\s*\/\s*(Claro|Escuro)$/i,s.mes+' / '+(dark?'Escuro':'Claro'));
    if(code==='S01'||code==='S02'){
      leafReplace(/^R\$\s*1[.,]750(?:,00)?$/,money(s.saldo));
      leafReplace(/^CENTRAL · DEZEMBRO 2026$/i,'CENTRAL · '+s.mes.toUpperCase());
      leafReplace(/^Dez 2026\s*\/\s*(Claro|Escuro)$/i,s.mes+' / '+(dark?'Escuro':'Claro'));
      replaceMetric('Sobra',s.saldo,s.entrada?Math.round(s.saldo/s.entrada*100)+'% da entrada':'');
      replaceMetric('Entradas',s.entrada,s.entradas.length+' fontes');replaceMetric('Saídas',s.saidas,money(s.pago)+' pagos');
      if(code==='S02'){leafReplace(/^Dezembro 2026$/,s.mes);leafReplace(/^MÊS · DEZEMBRO 2026$/i,'MÊS · '+s.mes.toUpperCase());monthPicker(s);categoryChart(s);
        const rows=s.entradas.filter(x=>x.nome||x.valor).map(x=>({...x,entrada:true})).concat(s.itens.filter(x=>x.nome||x.valor));
        list(rows,x=>({name:x.nome||'Sem descrição',detail:x.entrada?'Entrada':categoryPath(s,x.cat)+' · '+(x.modo==='fora'?'Fora da conta':s.status.find(t=>t.id===x.status)?.nome||'Sem status')+(x.det?.venc?' · vence '+x.det.venc:''),amount:money(x.valor),click:()=>{if(x.entrada)return go('A05');selected={...x,mes:s.ativo,original:motor().original(x.indice)};go('S04');}}));
      }
    } else if(code==='S07'||code==='S13'){
      const rows=s.caixas.filter(x=>x.tipo===(code==='S07'?'sonho':'investimento'));
      replaceMetric(code==='S07'?'Guardado':'Total guardado',rows.reduce((t,x)=>t+x.efetivo,0),rows.length+' objetivos');
      list(rows,x=>({name:x.nome,detail:x.fim?'Realizado':x.meta?'Meta '+money(x.meta):'Sem meta',amount:money(x.efetivo),click:()=>{selectedObject=x.id;go(code==='S07'?'S09':'S15');}}));recordActions(rows,'A13',code==='S07'?'sonho':'investimento');
    } else if(code==='S17'){
      replaceMetric('Saldo a pagar',s.dividas.reduce((t,x)=>t+Math.max(0,x.situacao.falta),0),money(s.dividas.reduce((t,x)=>t+x.situacao.pago,0))+' pagos');
      list(s.dividas,x=>({name:x.nome,detail:x.situacao.estado,amount:money(x.situacao.falta),click:()=>{selectedObject=x.id;go('S19');}}));recordActions(s.dividas,'B33','dívida');
    } else if(code==='S09'){
      const x=s.caixas.find(x=>x.id===selectedObject&&x.tipo==='sonho');if(!x){chooseDetail(s.caixas.filter(x=>x.tipo==='sonho'),'Selecione um sonho');return;}
      leafReplace(/^Máquina de lavar$/,x.nome);replaceMetric('Guardado',x.efetivo,x.meta?'Falta '+money(Math.max(0,x.meta-x.efetivo)):'Sem meta');
      leafReplace(/^R\$ 1\.200$/,money(x.efetivo));leafReplace(/^de R\$ 2\.000$/,'de '+money(x.meta));leafReplace(/^60%$/,x.meta?Math.round(x.efetivo/x.meta*100)+'%':'—');
      progressBar(x.meta?x.efetivo/x.meta:0);
    } else if(code==='S15'){
      const x=s.caixas.find(x=>x.id===selectedObject&&x.tipo==='investimento');if(!x){chooseDetail(s.caixas.filter(x=>x.tipo==='investimento'),'Selecione um investimento');return;}
      leafReplace(/^Reserva de emergência$/,x.nome);replaceMetric('Saldo efetivo',x.efetivo,'Previsto '+money(x.previsto));
      const movements=motor().caixaInfo(x.id).saldo.meses;list(movements,y=>({name:y.m.nome,detail:'Aportes '+money(y.r.pago+y.r.prev)+' · Resgates '+money(y.r.resg),amount:money(y.r.pago+y.r.prev-y.r.resg+y.r.transf),click:()=>{motor().selecionarMes(y.m.id);go('S02');}}));
    } else if(code==='S19'){
      const x=s.dividas.find(x=>x.id===selectedObject);if(!x){chooseDetail(s.dividas,'Selecione uma dívida');return;}const d=x.situacao;
      leafReplace(/^Empréstimo pessoal$/,x.nome);replaceMetric('Saldo',d.falta,'Previsto '+money(d.aPagar));
      leafReplace(/^R\$ 600$/,money(d.pago));leafReplace(/^de R\$ 1\.800$/,'de '+money(d.total));leafReplace(/^33%$/,d.total?Math.round(d.pago/d.total*100)+'%':'—');
      progressBar(d.total?d.pago/d.total:0);
    } else if(code==='S22'){
      const active=s.desafios.filter(x=>!x.fim), best=active.reduce((n,x)=>Math.max(n,x.situacao.atual),0);
      leafReplace(/^12 dias$/,best+' dias');leafReplace(/^Meta 30 dias$/,active.length+' em andamento');
      habitCalendar([...active.filter(x=>x.tipo==='marcar')].sort((a,b)=>b.situacao.atual-a.situacao.atual)[0]?.id);
      const rows=active.concat(s.desafios.filter(x=>x.fim));list(rows,x=>({name:x.nome,detail:x.fim?'Encerrado':x.situacao.hojeFeito?'Hoje concluído':x.tipo==='sem'?'Sem gasto':'Acompanhar dias',amount:x.situacao.atual+' dias',click:()=>{selectedObject=x.id;go('S24');}}));recordActions(rows,'B40','hábito');
    } else if(code==='S25'){
      replaceMetric('Sobra do mês',s.saldo,s.mes);
      const real=s.meses.filter(m=>m.tipo!=='cenario').slice(-3);
      balanceChart(s.meses.filter(m=>m.tipo!=='cenario').slice(-12));
      for(const [i,name] of ['Outubro','Novembro','Dezembro'].entries()){const e=[...stage.querySelectorAll('div')].find(e=>!e.children.length&&e.textContent.trim()===name);if(e){const row=real[i];e.textContent=row?.nome||'—';if(e.nextElementSibling)e.nextElementSibling.textContent=row?money(row.saldo):'—';}}
      const btn=stage.querySelector('[data-route="S26"]');if(btn){const b=node('button','Abrir painel detalhado','live-row');b.onclick=()=>go('A23');btn.before(b);}
    } else if(code==='S28'){
      const late=s.vencimentos.filter(v=>v.dias<0), upcoming=s.vencimentos.filter(v=>v.dias>=0);
      replaceMetric('A vencer',upcoming.reduce((t,v)=>t+v.valor,0),upcoming.length+' compromissos');
      replaceMetric('Vencidos',late.reduce((t,v)=>t+v.valor,0),late.length+' vencidos');
      list(s.vencimentos,x=>({name:x.nome,detail:x.venc+(x.vida?' · Gestão da Vida':''),amount:money(x.valor),click:()=>{if(x.vida){manage('S22',x.vida,'vidaItem','Gestão da Vida');return;}if(x.mes&&x.indice!==null){motor().selecionarMes(x.mes);const registro=snapshot().itens.find(i=>i.indice===x.indice);if(registro){selected={...registro,mes:x.mes,original:motor().original(x.indice)};go('S04');return;}}manage('S28');}}));
    } else if(code==='S29'){
      const metric=stage.querySelector('.ui-metric');if(metric?.children[0])metric.children[0].textContent='Tetos ativos';if(metric?.children[1])metric.children[1].textContent=String(s.tetos.length);if(metric?.children[2])metric.children[2].textContent=s.tetos.filter(x=>x.faixa==='estourou').length+' ultrapassados · '+s.tetos.filter(x=>x.faixa==='perto').length+' próximos do limite';
      list(s.tetos,x=>({name:x.nome,detail:x.faixa+' · '+x.pct+'% da renda',amount:money(x.gasto)+' / '+money(x.teto),click:()=>manage('A21')}),'.ui-meta');
    } else if(code==='S33'){
      const metric=stage.querySelector('.ui-metric');if(metric?.children[1])metric.children[1].textContent='…';const action=stage.querySelector('[data-route="S34"].ui-action');if(action){const rules=node('button','Gerenciar regras','live-row');rules.type='button';rules.onclick=()=>go('A24');action.before(rules);}
      list([],()=>({}));const host=stage.querySelector('.live-list');if(host)host.textContent='Consultando mensagens…';
      cloud().api('mensagens?situacao=in.(conferir,erro)&order=recebida&select=id,recebida,tipo,texto,situacao,proposta,detalhe').then(rows=>{
        if(code!=='S33'||!host?.isConnected)return;
        if(metric?.children[1])metric.children[1].textContent=rows.length;
        fillList(host,rows,x=>({name:x.texto||x.tipo||'Mensagem',detail:x.situacao,amount:'Conferir',click:()=>{fluxos.selectMessage(x);go('S34');}}));
      }).catch(()=>{if(host?.isConnected)host.textContent='Não foi possível consultar as mensagens. Abra o assistente para tentar novamente.';});
    } else if(code==='A03'){
      list(s.meses,x=>({name:x.nome,detail:x.tipo==='cenario'?'Cenário':'Mês real',amount:money(x.saldo),click:()=>{motor().selecionarMes(x.id);go('S02');}}));
    } else if(code==='A05'){
      list(s.entradas.map((x,index)=>({...x,index})),x=>({name:x.nome,detail:x.auto?'Automática':x.cx?'Resgate':'Fonte de renda',amount:money(x.valor),click:()=>editEntry(s,x.index)}));
      replaceMetric('Total',s.entrada,'Entradas');
      leafReplace(/^R\$ 7\.250$/,money(s.entrada));
    } else if(code==='S32'){
      const rows=motor().buscar(search),metric=stage.querySelector('.ui-metric');if(metric?.children[1])metric.children[1].textContent=rows.length;
      list(rows,x=>({name:x.nome,detail:x.mesNome+' · '+categoryPath(s,x.cat),amount:money(x.valor),click:()=>{if(x.vida){manage('S22',x.vida,'vidaItem','Gestão da Vida');return;}motor().selecionarMes(x.mes);selected={...x,original:motor().original(x.indice)};go('S04');}}));
    }
  }
  function field(label){return [...stage.querySelectorAll('[data-field]')].find(el=>el.dataset.field===label);}
  function set(label,value){const el=field(label);if(el)el.value=value??'';}
  function select(label, options, value=''){const old=field(label);if(!old)return;const el=node('select');el.setAttribute('data-field',label);el.setAttribute('aria-label',label);el.style.cssText=old.style.cssText;for(const x of options){const o=node('option',x[1]);o.value=x[0];el.append(o);}el.value=value;old.replaceWith(el);}
  function prepareForm(s){
    for(const el of stage.querySelectorAll('[data-field]')){if(el.tagName==='INPUT'||el.tagName==='TEXTAREA')el.value='';}
    if(code==='A01'){const p=field('Senha');if(p){p.type='password';p.autocomplete='current-password';}const u=field('Usuário');if(u)u.autocomplete='username';return;}
    if(code==='S38'){
      select('Tema',[['Papel claro','Papel claro'],['Papel escuro','Papel escuro']],dark?'Papel escuro':'Papel claro');
      select('Privacidade',[['Exibir valores','Exibir valores'],['Ocultar valores','Ocultar valores']],hidden?'Ocultar valores':'Exibir valores');
      select('Movimento',[['Padrão','Padrão'],['Reduzido','Reduzido']],localStorage.getItem('lastro-motion')||'Padrão');
      select('Tamanho do texto',[['Padrão','Padrão'],['Ampliado','Ampliado']],localStorage.getItem('lastro-text')||'Padrão');
      return;
    }
    if(code==='S23'){
      select('Tipo',[['marcar','Marcar dias cumpridos'],['sem','Sem gasto (configuração avançada)']],'marcar');
      const date=field('Começa em');if(date){date.type='date';date.value=new Date().toISOString().slice(0,10);}
      return;
    }
    if(code==='S06'){
      select('Tipo',[['real','Mês real'],['cenario','Cenário']],'real');
      select('Mês',engine.contentWindow.analise.MESES.map(m=>[m,m]),engine.contentWindow.analise.MESES[new Date().getMonth()]);
      select('Copiar lançamentos recorrentes',[['nao','Começar vazio'],['recorrentes','Somente recorrentes'],['todos','Copiar todo o mês anterior']],'nao');
      set('Ano',String(new Date().getFullYear()));if(field('Ano'))field('Ano').readOnly=true;set('Entrada prevista','0');
      field('Copiar lançamentos recorrentes')?.addEventListener('change',()=>{if(val('Copiar lançamentos recorrentes')==='todos')set('Entrada prevista',String(s.entradas.filter(e=>!e.cx&&!e.auto).reduce((t,e)=>t+e.valor,0)).replace('.',','));});
      return;
    }
    if(code==='S31'){
      set('Buscar',search.q);set('Valor mínimo',search.minimo??'');
      select('Período',[['tudo','Meses e Gestão da Vida'],['todos','Todos os meses'],['real','Só meses reais'],['cenario','Só cenários'],['vida','Só Gestão da Vida'],['mes','Mês atual'],['dia','Hoje — lançamentos datados'],['semana','Últimos 7 dias — datados'],['ano','Últimos 12 meses — datados']],search.periodo);
      select('Categoria',[['','Todas'],['__sem','Sem categoria'],...categoryChoices(s,true)],search.cat);
      select('Status',[['','Todos'],['__sem','Sem status'],...s.status.map(x=>[x.id,x.nome])],search.status);
      return;
    }
    if(code==='A21'){
      select('Alvo',[['','Selecione…'],...s.grupos.map(x=>[x.id,x.nome]),...categoryChoices(s)]);
      const base=s.entradas.reduce((total,e)=>total+(e.cx?0:Number(e.valor)||0),0);
      set('Base do mês',money(base));set('Avisar a partir de (%)','80');
      if(field('Base do mês'))field('Base do mês').readOnly=true;
      if(field('Limite calculado'))field('Limite calculado').readOnly=true;
      const update=()=>set('Limite calculado',money(base*(number('Teto (%)',true)/100)));
      if(field('Teto (%)'))field('Teto (%)').addEventListener('input',update);
      update();return;
    }
    if(code==='S27'){
      select('A partir de',[['','Próximo mês'],...engine.contentWindow.analise.MESES.map(m=>[m,m])]);
      set('Renda por mês',String(s.entrada).replace('.',','));set('Gasto por mês',String(s.saidas).replace('.',','));
      const update=()=>set('Sobra estimada',money(number('Renda por mês',true)-number('Gasto por mês',true)));
      for(const label of ['Renda por mês','Gasto por mês'])field(label)?.addEventListener('input',update);
      if(field('Sobra estimada'))field('Sobra estimada').readOnly=true;
      update();return;
    }
    if(code==='S03'||code==='S04'){
      select('Tipo',code==='S04'?[['Saída','Lançamento']]:[['Saída','Saída'],['Entrada','Entrada']],'Saída');
      select('Categoria',[['','Sem categoria'],...categoryChoices(s,false,code==='S04'?selected?.cat:'')],code==='S04'?selected?.cat||'':'');
      select('Status',[['','Sem status'],...s.status.map(x=>[x.id,x.nome])],code==='S04'?selected?.status||'':'');
      const venc=field('Vencimento');if(venc)venc.type='date';
      if(code==='S04'&&selected){set('Descrição',selected.nome);set('Valor',String(selected.valor).replace('.',','));set('Vencimento',selected.det?.venc);set('Observações',selected.det?.obs);}
    }
    for(const label of ['Data alvo','Até quando (opcional)','Quitar até (opcional)']){const el=field(label);if(el)el.type='month';}
  }
  function render(){if(!ready)return;settings();themeEngine();if(!logged()&&!authScreens.has(code))code='A01';stage.className='stage';stage.innerHTML=screen().html;const s=logged()?snapshot():null;
    if(fluxos.routes.has(code)&&s)fluxos.render(code,s);else if(forms.has(code))prepareForm(s);else if(s)finance(s);
    if(s)leafReplace(/^Dez 2026\s*\/\s*(Claro|Escuro)$/i,s.mes+' / '+(dark?'Escuro':'Claro'));
    if(authScreens.has(code)&&code!=='A01')for(const e of stage.querySelectorAll('[data-field]')){e.value='';e.readOnly=true;}
    if(dark&&desktop){for(const e of stage.firstElementChild.children){if(e.style.backgroundImage.includes('linear-gradient')&&e.querySelector('[data-field]'))e.style.backgroundImage='linear-gradient(90deg, #1C211BF0 0%, #1C211BEB 82%, #1C211BD9 100%)';}}
    document.body.classList.toggle('reduce-motion',localStorage.getItem('lastro-motion')==='Reduzido');
    if(localStorage.getItem('lastro-text')==='Ampliado')for(const e of stage.querySelectorAll('[style]')){const n=parseFloat(e.style.fontSize);if(n&&n<24)e.style.fontSize=Math.round(n*1.12)+'px';}
    moduleTools();readingSurfaces();ensureArtwork();scale();requestAnimationFrame(scale);
  }
  function go(dest,back=false){if(!ready)return;if(!logged()&&!authScreens.has(dest)){code='A01';render();return;}if(!live.has(dest)&&!fluxos.routes.has(dest)){manage(dest);return;}if(selected)fluxos.selectItem(selected);if(selectedObject)fluxos.selectObject(selectedObject);if(dest==='S04'&&!selected){dest='A09';}if(dest!==code&&!back)history.push(code);if(logged())fluxos.enter(dest,code);code=dest;render();window.scrollTo(0,0);}
  function manage(dest, id, targetOverride, label){if(!logged())return go('A01');let target=targetOverride??native[dest]??'';if(targetOverride===undefined&&target==='sonhos'&&(code==='S13'||code==='S15'))target='investimentos';if(target==='editarItem'&&selected)id=selected.indice;if(id===undefined&&['S09','S15','S19'].includes(code))id=selectedObject;
    managementScene=(target===""?"S02":managementTargets[target])||(dest==='HISTORICO_DIVIDA'?'S19':designs[mode()+'-'+dest]?.artCode||designs[mode()+'-'+dest]?.code||'S02');
    $('managerTitle').textContent=label||title(dest);$('manager').hidden=false;themeEngine();requestAnimationFrame(()=>{try{motor().fecharGerenciamento?.();if(targetOverride!==undefined||id===undefined||!motor().abrirRota(dest,id))motor().abrir(target,id);}catch(e){message(e.message);}});}
  function closeManager(){motor()?.fecharGerenciamento?.();$('manager').hidden=true;render();}
  function number(label, optional=false){const raw=field(label)?.value?.trim()||'';if(!raw)return optional?0:NaN;const result=motor().analisarValor(raw);return result.ok?result.v:NaN;}
  const val=label=>field(label)?.value||'';
  async function login(){
    const u=val('Usuário'),p=val('Senha');if(!u||!p)return message('Informe usuário e senha.');
    const form=engine.contentDocument.querySelector('#login form');if(!form)return message('A autenticação está indisponível. Tente novamente.');
    form.elements.u.value=u;form.elements.s.value=p;form.requestSubmit();go('B01');message('Entrando…');
    for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,250));if(logged()){lastLogin=true;set('Senha','');go('S01');message('Sessão iniciada.');return;}const err=form.querySelector('p').textContent;if(err){go(/internet/i.test(err)?'B03':'B02');message(err);return;}}
    go('B03');message('A conexão está demorando. Tente novamente.');
  }
  function save(dest){
    try{
      if(code==='S03'||code==='S04'){
        const type=code==='S04'?'editar':val('Tipo')==='Entrada'?'entrada':'lancamento';
        motor().salvar(type,{nome:val('Descrição'),valor:number('Valor'),cat:val('Categoria'),status:val('Status'),venc:val('Vencimento'),obs:val('Observações'),mes:selected?.mes,indice:selected?.indice,original:selected?.original});
      } else if(code==='S08'||code==='S14'){
        const dream=code==='S08';
        motor().salvar(dream?'sonho':'investimento',{nome:val(dream?'Descrição':'Nome'),valor:number(dream?'Preço':'Meta (opcional)',true),inicial:number(dream?'Guardado inicialmente':'Já guardado hoje',true),prazo:val(dream?'Data alvo':'Até quando (opcional)'),horizonte:({'Curto prazo':'curto','Médio prazo':'medio','Longo prazo':'longo'})[val('Prazo')]||''});
      } else if(code==='S18'){
        motor().salvar('divida',{nome:val('Nome'),valor:number('Valor da dívida'),prazo:val('Quitar até (opcional)')});
      } else if(code==='S23'){
        if(val('Tipo')==='sem')return go('A22');
        motor().criarHabito({nome:val('Nome'),meta:number('Meta (dias)',true),inicio:val('Começa em')});
      } else if(code==='S06'){
        const entrada=number('Entrada prevista',true),copiar=val('Copiar lançamentos recorrentes'),s=snapshot();
        motor().criarMes({nome:val('Nome')||val('Mês'),tipo:val('Tipo'),entrada,copiar,preservarEntradas:copiar==='todos'&&Math.abs(entrada-s.entradas.filter(e=>!e.cx&&!e.auto).reduce((t,e)=>t+e.valor,0))<0.005});
      } else if(code==='B07'){
        motor().salvar('entrada',{nome:val('Nome'),valor:number('Valor')});
      } else if(code==='A21'){
        motor().salvarTeto({alvo:val('Alvo'),pct:number('Teto (%)'),alerta:number('Avisar a partir de (%)')});
      } else if(code==='S27'){
        const renda=number('Renda por mês'),gasto=number('Gasto por mês');
        if(!Number.isFinite(renda)||!Number.isFinite(gasto)||renda<0||gasto<0)throw Error('Informe renda e gasto válidos.');
        const r=motor().simular({renda,gasto,inicio:val('A partir de')});
        stage.querySelector('.live-detail')?.remove();const panel=node('div',undefined,'live-detail');panel.append(node('strong','Resultado da simulação'),node('p','Saldo mensal: '+money(r.renda-r.gasto)),node('p','Reserva: '+money(r.reserva)),node('p',Number.isFinite(r.meses)?'Cobertura: '+r.meses+' meses':'Renda cobre os gastos.'));const b=node('button','Voltar ao painel');b.onclick=()=>go('S25');panel.append(b);stage.firstElementChild.append(panel);scale();return;
      } else if(code==='A05'){go('S02');return;
      } else if(code==='S38'){
        dark=/escuro/i.test(val('Tema'));localStorage.setItem('lastro-theme',dark?'dark':'light');
        hidden=val('Privacidade')==='Ocultar valores';localStorage.setItem('lastro-privacy',String(hidden));
        localStorage.setItem('lastro-motion',val('Movimento'));localStorage.setItem('lastro-text',val('Tamanho do texto'));
      } else return manage(code);
      message('Alteração registrada.');go(dest);
    }catch(e){message(e.message);}
  }
  function action(el){const route=el.dataset.route,label=el.dataset.control||'';if(el.disabled||!route)return;
    if(code==='A01'){if(route==='B01')login();return;}
    if(code==='A02'&&route==='A01'){if(authenticated()&&label==='Tentar novamente'){cloud().sincronizar().then(()=>go('S01'));return;}if(authenticated())cloud().sair(false);lastLogin=false;go('A01');return;}
    if(route==='~'){go(history.pop()||'S01',true);return;}
    if(route==='#privacy'){hidden=!hidden;localStorage.setItem('lastro-privacy',String(hidden));render();return;}
    if(code==='S36'&&label==='Atalhos de teclado'){manage('A28',undefined,'btnAtalhos','Atalhos de teclado');return;}
    if(code==='S36'&&label==='Salvar cópia JSON'){motor().exportar('JSON');message('Cópia JSON solicitada.');return;}
    if(code==='S36'&&label==='Exportar CSV'){motor().exportar('CSV');message('Exportação CSV solicitada.');return;}
    if(code==='S19'&&label==='Ver histórico'){manage('HISTORICO_DIVIDA',selectedObject,undefined,'Histórico da dívida');return;}
    if(code==='S35'&&label==='Categorias e tetos'){go('A19');return;}
    if(route==='#context'){context();return;}
    if(fluxos.routes.has(code)){try{if(fluxos.action(code,route,label))return;}catch(e){message(e.message);return;}}
    if(route==='#select'){el.setAttribute('aria-pressed',String(el.getAttribute('aria-pressed')!=='true'));return;}
    if(route.startsWith('!')){save(route.slice(1));return;}
    if(route==='#export'){manage('A28');return;}
    if(route==='#shortcuts'){manage('A28');return;}
    if(code==='S31'&&route==='S32'){
      const minimo=val('Valor mínimo')?number('Valor mínimo'):null;if(minimo!==null&&!Number.isFinite(minimo))return message('Informe um valor mínimo válido.');
      search={q:val('Buscar'),periodo:val('Período'),cat:val('Categoria'),status:val('Status'),minimo};
    }
    if(route.startsWith('#')){manage(code);return;}
    go(route);
  }
  function context(){if(!logged())return;const prior=stage.querySelector('[data-context-panel]');if(prior){prior.remove();scale();return;}const options=extras[code]||[];const box=node('div',undefined,'live-detail');box.dataset.contextPanel='true';box.append(node('strong','Ações do módulo'));const close=node('button','Fechar');close.onclick=()=>{box.remove();scale();};box.append(close);for(const dest of options.filter(x=>!/^A0[12]$/.test(x))){const b=node('button',title(dest));b.onclick=()=>go(dest);box.append(b);}const x=node('button','Gerenciar dados deste módulo');x.onclick=()=>manage(code);box.append(x);stage.firstElementChild.append(box);scale();}
  stage.addEventListener('click',event=>{const el=event.target.closest('[data-route]');if(el){event.preventDefault();action(el);}});
  function appearance(change){const values=Object.fromEntries([...stage.querySelectorAll('[data-field]')].filter(e=>e.type!=='file').map(e=>[e.dataset.field,e.value]));change();render();for(const [k,v] of Object.entries(values))set(k,v);}
  $('managerTheme').onclick=()=>appearance(()=>{dark=!dark;localStorage.setItem('lastro-theme',dark?'dark':'light');});
  $('theme').onclick=()=>appearance(()=>{dark=!dark;localStorage.setItem('lastro-theme',dark?'dark':'light');});
  $('home').onclick=()=>go('S01');$('back').onclick=()=>go(history.pop()||'S01',true);
  $('management').onclick=()=>manage(code);$('closeManager').onclick=closeManager;
  desktopMedia.addEventListener('change',event=>appearance(()=>{desktop=event.matches;}));
  addEventListener('resize',scale);
  document.addEventListener('keydown',e=>{if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();go(history.pop()||'S01',true);}else if(e.key==='Escape'){if(!$('manager').hidden)closeManager();else stage.querySelector('[data-context-panel]')?.remove();scale();}});
  engine.addEventListener('load',()=>{try{ready=!!motor();if(!ready)throw Error('Motor financeiro indisponível.');lastLogin=logged();code=lastLogin?'S01':'A01';render();}catch(e){message('Abra o projeto por um servidor local HTTP. '+e.message);}});
  setInterval(()=>{if(!ready)return;let x=logged();if(x!==lastLogin){lastLogin=x;if(!x)$('manager').hidden=true;code=x?'S01':'A01';render();}else if(x&&$('manager').hidden&&!forms.has(code)&&!stage.contains(document.activeElement)){const s=snapshot();if(JSON.stringify(s)!==previousSnapshot){previousSnapshot=JSON.stringify(s);render();}}},2500);
  let previousSnapshot='';
  const fluxos=window.criarFluxosLastro({motor,cloud,stage,money,node,leafReplace,field,set,select,number,val,message,render,go,manage,habitCalendar,syncStatus:()=>engine.contentDocument.getElementById('nuvem')?.textContent||'Aguardando',item:()=>selected,object:()=>selectedObject,setItem:x=>{selected=x;},setObject:x=>{selectedObject=x;}});
  window.lastroNavigation=Object.freeze({open(dest){if(designs[mode()+'-'+dest])go(dest);},get screen(){return code;},get variant(){return mode();}});
})();
