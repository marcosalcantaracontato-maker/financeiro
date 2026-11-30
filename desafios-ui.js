/* Desafios no site: coluna à esquerda (telas a partir de 1440 px, no mesmo formato da coluna das caixinhas à direita)
   e botão "Desafios" na barra de ferramentas (qualquer tela). Criar, editar, marcar dias, encerrar e excluir. */
(function(){
  "use strict";
  var app = window.orcamentoApp, D = window.desafiosCalc;
  if(!app || !D) return;
  var PAL = ["#E4B93F","#7FB2D9","#2F4E7A","#4E9A6B","#8B6FB5","#C0584A","#D98E3A","#4FA3A0","#B5527E","#7A8B3F"];
  function h(tag, props, filhos){
    var e = document.createElement(tag);
    for(var k in (props || {})){ if(k === "style") e.style.cssText = props[k]; else if(k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); }
    (filhos || []).forEach(function(f){ if(f != null) e.append(f); });
    return e;
  }
  function plural(n, a, b){ return n + " " + (n === 1 ? a : b); }
  function dataBr(s){ return s ? s.slice(8, 10) + "/" + s.slice(5, 7) : ""; }
  function mudar(fn){ var d = app.dados(); d.desafios = d.desafios || []; fn(d); if(!d.desafios.length) delete d.desafios; app.aplicar(d); desenharTudo(); }

  /* ---------- estilos: coluna da esquerda espelhando .trilho (index.html) ---------- */
  document.head.append(h("style", {textContent:
    ".trilhoE{display:none}" +
    "@media (min-width:1440px){body{padding-left:var(--trilhoL)}.topo{padding-left:var(--trilhoL)}" +
    ".trilhoE{display:flex;flex-direction:column;position:fixed;top:var(--hMenu);left:0;bottom:0;width:var(--trilhoL);z-index:45;background:var(--papel2);border-right:1px solid var(--tinta);overflow:hidden}}" +
    ".trilhoE .tCab{padding:var(--e3) var(--e4);border-bottom:1px solid var(--tinta)}.trilhoE .tLista{flex:1 1 auto;overflow:auto;overscroll-behavior:contain}" +
    ".trilhoE .tVazio,#desafios .tVazio{padding:var(--e4);color:var(--tinta2)}" +
    ".dfDias{display:flex;gap:3px;margin-top:var(--e2)}.dfDias button{flex:1 1 0;min-width:0;height:28px;padding:0;font:inherit;font-family:var(--mono);font-size:11px;border:1px solid var(--fio-ctl);background:none;cursor:pointer;color:var(--tinta2)}" +
    ".dfDias button.on{background:var(--c);border-color:var(--c);color:#fff;font-weight:700}.dfDias button.hoje{outline:2px solid var(--tinta);outline-offset:-2px}"}));

  /* ---------- um cartão (coluna e janela usam o mesmo) ---------- */
  function cartao(d, x, i){
    var s = D.situacao(d, x), cor = PAL[i % PAL.length], hoje = D.hojeISO();
    var c = h("div", {className:"tCx", style:"--c:" + cor});
    var nm = h("button", {type:"button", className:"nomeT", textContent:x.nome, title:"Editar “" + x.nome + "”"});
    nm.addEventListener("click", function(){ formulario(x); });
    var num = h("span", {className:"salT", textContent:plural(x.tipo === "sem" ? s.atual : s.total, "dia", "dias")});
    c.append(h("div", {className:"l1"}, [h("i"), nm, num]));
    if(x.meta > 0){
      var bar = h("i", {style:"width:" + Math.round(s.progresso * 100) + "%"});
      c.append(h("div", {className:"prog", role:"progressbar", "aria-valuemin":"0", "aria-valuemax":"100", "aria-valuenow":String(Math.round(s.progresso * 100))}, [bar]));
    }
    var esq = x.fim ? "encerrado " + dataBr(x.fim) : s.concluido ? "Concluído 🎉" : x.tipo === "sem" ? D.descricao(d, x) : (s.atual > 1 ? "sequência " + s.atual : "marcar os dias");
    var dir = (x.meta > 0 ? "meta " + x.meta : "") + (s.recorde > (x.tipo === "sem" ? s.atual : 0) ? (x.meta > 0 ? " · " : "") + "recorde " + s.recorde : "");
    c.append(h("div", {className:"meta"}, [h("span", {className: s.concluido ? "ok" : "", textContent:esq}), h("span", {textContent:dir})]));
    if(x.tipo === "sem" && s.ultimaQuebra) c.append(h("div", {className:"meta"}, [h("span", {textContent:"último: " + dataBr(s.ultimaQuebra.data) + " " + s.ultimaQuebra.nome}), h("span")]));
    if(x.tipo === "marcar" && !x.fim){
      /* os últimos 7 dias: toque para marcar/desmarcar */
      var fila = h("div", {className:"dfDias", role:"group", "aria-label":"Marcar dias de " + x.nome});
      for(var k = 6; k >= 0; k--){
        (function(dia){
          if(dia < x.inicio) { fila.append(h("button", {type:"button", disabled:true, textContent:"·", style:"opacity:.3"})); return; }
          var on = (x.dias || []).indexOf(dia) >= 0;
          var b = h("button", {type:"button", className:(on ? "on" : "") + (dia === hoje ? " hoje" : ""), textContent:dia.slice(8, 10), "aria-pressed":String(on), title:(on ? "Desmarcar " : "Marcar ") + dataBr(dia)});
          b.addEventListener("click", function(){ mudar(function(d2){ var y = d2.desafios.filter(function(z){ return z.id === x.id; })[0]; if(y) D.marcar(y, dia, !on); }); });
          fila.append(b);
        })(D.somar(hoje, -k));
      }
      c.append(fila);
    }
    return c;
  }
  function lista(alvo){
    var d = app.dados(), l = d.desafios || [];
    alvo.textContent = "";
    if(!l.length){
      var p = h("p", {className:"tVazio", textContent:"Um desafio conta dias: “30 dias sem delivery” conta sozinho pelos lançamentos; “academia” você marca os dias."});
      var b = h("button", {type:"button", className:"tecla", textContent:"Criar o primeiro"}); b.addEventListener("click", function(){ formulario(null); });
      p.append(h("br"), h("br"), b); alvo.append(p); return;
    }
    var ativos = l.filter(function(x){ return !x.fim; }), fim = l.filter(function(x){ return x.fim; });
    ativos.concat(fim).forEach(function(x){ alvo.append(cartao(d, x, l.indexOf(x))); });
  }

  /* ---------- coluna da esquerda + botão ---------- */
  var aside = h("aside", {className:"trilhoE", id:"trilhoE", "aria-label":"Desafios"});
  var nova = h("button", {className:"tecla pri", type:"button", textContent:"Novo desafio"}); nova.addEventListener("click", function(){ formulario(null); });
  var resumo = h("span", {className:"tRef"}), listaE = h("div", {className:"tLista"});
  aside.append(h("div", {className:"tCab"}, [h("div", {className:"l"}, [h("h2", {textContent:"Desafios"}), nova]), h("div", {className:"tTot"}, [resumo])]), listaE);
  document.body.append(aside);
  var botao = h("button", {className:"tecla", id:"fDesafios", type:"button", title:"Desafios: dias sem gastar com algo, ou dias cumpridos de um hábito"});
  botao.addEventListener("click", janela);
  function desenharTudo(){
    var f = document.getElementById("ferramentas");
    if(f && !botao.parentNode){ var t = document.getElementById("fTetos") || document.getElementById("fCaixas"); if(t && t.nextSibling) f.insertBefore(botao, t.nextSibling); else f.append(botao); }
    var l = (app.dados().desafios || []).filter(function(x){ return !x.fim; });
    botao.textContent = "Desafios" + (l.length ? " · " + l.length : "");
    resumo.textContent = l.length ? plural(l.length, "em andamento", "em andamento") : "";
    lista(listaE);
    var j = document.querySelector("#desafios [data-lista]"); if(j) lista(j);
  }

  /* ---------- janelas (lista completa e formulário) ---------- */
  function modal(id, titulo, conteudo){
    var velho = document.getElementById(id); if(velho) velho.remove();
    var fechar = h("button", {type:"button", textContent:"Fechar", style:"font:inherit;padding:8px 16px;border:1px solid var(--fio-ctl);border-radius:6px;background:none;cursor:pointer"});
    var caixa = h("div", {style:"background:var(--papel);color:var(--tinta);font-family:var(--sans);width:100%;max-width:560px;max-height:100%;overflow:auto;padding:16px;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,.25)"},
      [h("div", {style:"display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px"}, [h("h2", {textContent:titulo, style:"margin:0;font-size:20px"}), fechar])].concat(conteudo));
    var fundo = h("div", {id:id, style:"position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.35);display:flex;align-items:flex-start;justify-content:center;padding:16px"}, [caixa]);
    function sair(){ fundo.remove(); document.removeEventListener("keydown", esc); }
    function esc(e){ if(e.key === "Escape") sair(); }
    fechar.addEventListener("click", sair); fundo.addEventListener("click", function(e){ if(e.target === fundo) sair(); });
    document.addEventListener("keydown", esc); document.body.append(fundo);
    return sair;
  }
  function janela(){
    var n = h("button", {className:"tecla pri", type:"button", textContent:"Novo desafio"}); n.addEventListener("click", function(){ formulario(null); });
    var l = h("div", {"data-lista":"1", style:"background:var(--papel2);border:1px solid var(--fio)"});
    modal("desafios", "Desafios", [h("div", {style:"margin-bottom:8px"}, [n]), l]);
    lista(l);
  }
  var CAMPO = "font:inherit;font-size:16px;padding:8px;border:1px solid var(--fio-ctl);border-radius:4px;background:var(--papel2);width:100%;box-sizing:border-box";
  function campo(rotulo, el){ return h("label", {style:"display:flex;flex-direction:column;gap:4px;font-size:14px;margin-top:10px"}, [rotulo, el]); }
  function formulario(x){
    var d = app.dados(), novo = !x;
    x = x || {nome:"", tipo:"sem", inicio:D.hojeISO(), meta:30, alvo:"", palavra:""};
    var nome = h("input", {value:x.nome, placeholder:"Ex.: Sem delivery, Academia", style:CAMPO});
    var tipo = h("select", {style:CAMPO}, [h("option", {value:"sem", textContent:"Sem gastar com algo (conta sozinho pelos lançamentos)"}), h("option", {value:"marcar", textContent:"Marcar os dias cumpridos (hábito)"})]);
    tipo.value = x.tipo;
    var alvo = h("select", {style:CAMPO}, [h("option", {value:"", textContent:"— nenhum (use só a palavra) —"})]);
    d.grupos.forEach(function(g){
      var og = h("optgroup", {label:g.nome}); og.append(h("option", {value:g.id, textContent:g.nome + " (grupo inteiro)"}));
      d.categorias.filter(function(c){ return c.grupo === g.id && !c.pai; }).forEach(function(c){
        og.append(h("option", {value:c.id, textContent:"  " + c.nome}));
        d.categorias.filter(function(s){ return s.pai === c.id; }).forEach(function(s){ og.append(h("option", {value:s.id, textContent:"    › " + s.nome})); });
      });
      alvo.append(og);
    });
    alvo.value = x.alvo || "";
    var palavra = h("input", {"data-frase":"1", value:x.palavra || "", placeholder:"Ex.: ifood (aparece no nome do lançamento)", style:CAMPO});
    var meta = h("input", {type:"number", min:"0", step:"1", value:String(x.meta || 0), style:CAMPO});
    var inicio = h("input", {type:"date", value:x.inicio, style:CAMPO});
    var sem = h("div", {}, [campo("Grupo, categoria ou subcategoria", alvo), campo("ou palavra no nome do lançamento", palavra)]);
    function ver(){ sem.style.display = tipo.value === "sem" ? "" : "none"; }
    tipo.addEventListener("change", ver); ver();
    var aviso = h("p", {style:"color:var(--drena);font-size:14px;margin:8px 0 0"});
    var salvar = h("button", {type:"button", textContent:novo ? "Criar" : "Salvar", style:"font:inherit;font-weight:700;padding:10px 18px;border:0;border-radius:6px;background:var(--gera);color:#fff;cursor:pointer"});
    var acoes = [salvar], sair;
    if(!novo){
      var enc = h("button", {type:"button", className:"tecla", textContent:x.fim ? "Reabrir" : "Encerrar"});
      enc.addEventListener("click", function(){ mudar(function(d2){ var y = d2.desafios.filter(function(z){ return z.id === x.id; })[0]; if(y){ if(y.fim) delete y.fim; else y.fim = D.hojeISO(); } }); sair(); });
      var exc = h("button", {type:"button", textContent:"Excluir", style:"font:inherit;padding:10px 14px;border:1px solid var(--drena);color:var(--drena);border-radius:6px;background:none;cursor:pointer"});
      exc.addEventListener("click", function(){ if(confirm("Excluir o desafio “" + x.nome + "”?")){ mudar(function(d2){ d2.desafios = d2.desafios.filter(function(z){ return z.id !== x.id; }); }); sair(); } });
      acoes.push(enc, exc);
    }
    salvar.addEventListener("click", function(){
      var r = {nome:nome.value.trim(), tipo:tipo.value, inicio:inicio.value, meta:Math.max(0, Math.floor(Number(meta.value) || 0))};
      if(!r.nome){ aviso.textContent = "Dê um nome ao desafio."; return; }
      if(!/^\d{4}-\d{2}-\d{2}$/.test(r.inicio)){ aviso.textContent = "Escolha a data de início."; return; }
      if(r.tipo === "sem"){ r.alvo = alvo.value; r.palavra = palavra.value.trim(); if(!r.alvo && !r.palavra){ aviso.textContent = "Escolha o grupo/categoria ou escreva uma palavra."; return; } }
      mudar(function(d2){
        var y = novo ? null : d2.desafios.filter(function(z){ return z.id === x.id; })[0];
        if(!y){ y = {id:D.novoId(), dias:[]}; d2.desafios.push(y); }
        y.nome = r.nome; y.tipo = r.tipo; y.inicio = r.inicio; y.meta = r.meta;
        if(r.tipo === "sem"){ y.alvo = r.alvo; y.palavra = r.palavra; delete y.dias; } else { y.dias = y.dias || []; delete y.alvo; delete y.palavra; }
      });
      sair();
    });
    sair = modal("desafioForm", novo ? "Novo desafio" : "Editar desafio", [campo("Nome", nome), campo("Tipo", tipo), sem, campo("Meta (dias; 0 = sem meta)", meta), campo("Começa em", inicio), aviso,
      h("div", {style:"display:flex;gap:8px;flex-wrap:wrap;margin-top:14px"}, acoes)]);
    nome.focus();
  }

  var antes = app.aoGravar;
  app.aoGravar = function(){ if(antes) antes.apply(this, arguments); desenharTudo(); };
  setInterval(function(){ if(document.visibilityState === "visible") desenharTudo(); }, 60 * 60000);   /* virou o dia */
  desenharTudo();
})();
