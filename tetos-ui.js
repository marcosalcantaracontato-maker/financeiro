/* Tela "Tetos" do site: criar, editar, excluir e acompanhar os tetos de gasto do mês aberto (cálculo em tetos.js).
   O botão fica na barra de ferramentas, ao lado de "Caixinhas", e mostra quantos estão perto ou estourados. */
(function(){
  "use strict";
  var app = window.orcamentoApp, T = window.tetosCalc;
  if(!app || !T) return;
  var COR = {ok:"var(--gera)", perto:"var(--prende)", estourou:"var(--drena)"}, ROT = {ok:"🟢", perto:"🟡", estourou:"🔴"};
  var fmt = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"});
  function brl(n){ return fmt.format(Math.abs(n) < 0.005 ? 0 : n); }
  function h(tag, props, filhos){
    var e = document.createElement(tag);
    for(var k in (props || {})){ if(k === "style") e.style.cssText = props[k]; else if(k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); }
    (filhos || []).forEach(function(f){ if(f != null) e.append(f); });
    return e;
  }
  function mesAberto(d){ return d.meses.filter(function(m){ return m.id === d.ativo; })[0] || d.meses[0]; }

  /* ---------- botão na barra de ferramentas ---------- */
  var botao = null;
  function atualizarBotao(){
    var f = document.getElementById("ferramentas"); if(!f) return;
    if(!botao){
      botao = h("button", {className:"tecla", id:"fTetos", type:"button", title:"Teto de gasto por grupo, categoria e subcategoria (% da entrada do mês)"});
      botao.addEventListener("click", abrir);
      var cx = document.getElementById("fCaixas");
      if(cx && cx.nextSibling) f.insertBefore(botao, cx.nextSibling); else f.append(botao);
    }
    var d = app.dados(), s = T.situacao(d, mesAberto(d));
    var e = s.filter(function(x){ return x.faixa === "estourou"; }).length, p = s.filter(function(x){ return x.faixa === "perto"; }).length;
    botao.textContent = "Tetos";
    if(e || p){ var v = h("span", {className:"v", textContent:" · " + (e ? e + "🔴" : "") + (e && p ? " " : "") + (p ? p + "🟡" : "")}); botao.append(v); }
    var aberto = document.getElementById("tetos"); if(aberto) desenhar(aberto.querySelector("[data-corpo]"));
  }

  /* ---------- tela ---------- */
  var CAMPO = "font:inherit;font-size:15px;padding:6px;border:1px solid var(--fio-ctl);border-radius:4px;background:var(--papel2);min-width:0";
  function opcoesAlvo(d){
    var s = h("select", {style:CAMPO + ";flex:2 1 220px", "aria-label":"Grupo, categoria ou subcategoria"});
    s.append(h("option", {value:"", textContent:"— escolha o grupo, a categoria ou a sub —"}));
    d.grupos.forEach(function(g){
      var og = h("optgroup", {label:g.nome});
      og.append(h("option", {value:g.id, textContent:g.nome + " (grupo inteiro)"}));
      d.categorias.filter(function(c){ return c.grupo === g.id && !c.pai; }).forEach(function(c){
        og.append(h("option", {value:c.id, textContent:"  " + c.nome}));
        d.categorias.filter(function(x){ return x.pai === c.id; }).forEach(function(x){ og.append(h("option", {value:x.id, textContent:"    › " + x.nome})); });
      });
      s.append(og);
    });
    return s;
  }
  function mudar(fn){ var d = app.dados(); fn(d); app.aplicar(d); atualizarBotao(); }
  function linha(x, d){
    var pct = h("input", {type:"number", min:"0.1", max:"1000", step:"0.1", value:String(x.pct), style:CAMPO + ";width:76px", "aria-label":"Porcentagem de " + x.nome});
    pct.addEventListener("change", function(){ var v = Number(pct.value); if(v > 0) mudar(function(d2){ T.definir(d2, x.alvo, Math.round(v * 100) / 100); }); });
    var tirar = h("button", {type:"button", textContent:"×", title:"Excluir este teto", style:"font:inherit;border:0;background:none;color:var(--drena);font-size:20px;cursor:pointer"});
    tirar.addEventListener("click", function(){ if(confirm("Excluir o teto de “" + x.nome + "”?")) mudar(function(d2){ T.remover(d2, x.alvo); }); });
    var uso = isFinite(x.uso) ? x.uso : 1.5;
    var barra = h("div", {style:"height:8px;border-radius:4px;background:var(--fio);overflow:hidden;flex:1 1 100%"},
      [h("div", {style:"height:100%;width:" + Math.min(100, uso * 100) + "%;background:" + COR[x.faixa]})]);
    var falta = x.teto - x.gasto;
    return h("div", {style:"display:flex;flex-wrap:wrap;gap:6px 8px;align-items:center;padding:10px 0;border-top:1px solid var(--fio)"}, [
      h("strong", {textContent:ROT[x.faixa] + " " + x.nome, style:"flex:2 1 200px"}),
      h("span", {style:"display:flex;align-items:center;gap:4px"}, [pct, h("span", {textContent:"% da base"})]), tirar, barra,
      h("span", {style:"font-size:14px;color:" + COR[x.faixa], textContent: brl(x.gasto) + " de " + brl(x.teto) + " · " + (isFinite(x.uso) ? Math.round(x.uso * 100) + "%" : "sem base") +
        (falta >= 0 ? " · faltam " + brl(falta) : " · passou " + brl(-falta))})
    ]);
  }
  function desenhar(corpo){
    if(!corpo) return;
    var d = app.dados(), m = mesAberto(d), s = T.situacao(d, m), dias = T.diasRestantes(m);
    corpo.textContent = "";
    corpo.append(h("p", {style:"margin:6px 0 0;font-size:14px;color:var(--tinta2)",
      textContent:"Base de " + m.nome + ": " + brl(T.base(m)) + " (entradas do mês + sobra trazida; resgate de caixinha não conta)" + (dias != null ? " · faltam " + dias + (dias === 1 ? " dia" : " dias") : "")}));
    if(!s.length) corpo.append(h("p", {textContent:"Nenhum teto ainda. Escolha abaixo um grupo, categoria ou subcategoria e a porcentagem."}));
    s.sort(function(a, b){ return b.uso - a.uso; }).forEach(function(x){ corpo.append(linha(x, d)); });
    var alvo = opcoesAlvo(d), pct = h("input", {type:"number", min:"0.1", step:"0.1", placeholder:"%", style:CAMPO + ";width:76px", "aria-label":"Porcentagem"});
    var add = h("button", {type:"button", textContent:"Adicionar teto", style:"font:inherit;font-weight:700;padding:8px 14px;border:0;border-radius:6px;background:var(--gera);color:#fff;cursor:pointer"});
    var aviso = h("p", {style:"margin:4px 0 0;color:var(--drena);font-size:14px"});
    add.addEventListener("click", function(){
      var v = Number(pct.value);
      if(!alvo.value || !(v > 0)){ aviso.textContent = "Escolha onde e quantos %."; return; }
      mudar(function(d2){ T.definir(d2, alvo.value, Math.round(v * 100) / 100); });
    });
    var al = h("input", {type:"number", min:"1", max:"99", value:String(T.alerta(d)), style:CAMPO + ";width:64px", "aria-label":"Avisar a partir de"});
    al.addEventListener("change", function(){ var v = Number(al.value); if(v > 0 && v < 100) mudar(function(d2){ d2.tetos = d2.tetos || {alerta:80, lista:[]}; d2.tetos.alerta = v; }); });
    corpo.append(h("div", {style:"display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding-top:12px;border-top:1px solid var(--fio)"}, [alvo, pct, add]), aviso,
      h("p", {style:"display:flex;align-items:center;gap:6px;font-size:14px;color:var(--tinta2);margin:12px 0 0"}, ["🟡 avisar a partir de", al, "% do teto · 🔴 acima de 100%"]));
  }
  function abrir(){
    var velho = document.getElementById("tetos"); if(velho) velho.remove();
    var fecharB = h("button", {type:"button", textContent:"Fechar", style:"font:inherit;padding:8px 16px;border:1px solid var(--fio-ctl);border-radius:6px;background:none;cursor:pointer"});
    var corpo = h("div", {"data-corpo":"1"});
    var caixa = h("div", {style:"background:var(--papel);color:var(--tinta);font-family:var(--sans);width:100%;max-width:760px;max-height:100%;overflow:auto;padding:16px;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,.25)"}, [
      h("div", {style:"display:flex;justify-content:space-between;align-items:center;gap:8px"}, [h("h2", {textContent:"Tetos de gasto", style:"margin:0;font-size:20px"}), fecharB]), corpo]);
    var fundo = h("div", {id:"tetos", style:"position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.35);display:flex;align-items:flex-start;justify-content:center;padding:16px"}, [caixa]);
    function sair(){ fundo.remove(); document.removeEventListener("keydown", esc); }
    function esc(e){ if(e.key === "Escape") sair(); }
    fecharB.addEventListener("click", sair);
    fundo.addEventListener("click", function(e){ if(e.target === fundo) sair(); });
    document.addEventListener("keydown", esc);
    document.body.append(fundo);
    desenhar(corpo);
  }

  var antes = app.aoGravar;
  app.aoGravar = function(){ if(antes) antes.apply(this, arguments); atualizarBotao(); };
  document.addEventListener("click", function(e){ if(e.target.closest && e.target.closest("#abas, #fita")) setTimeout(atualizarBotao, 50); });   /* trocou de mês */
  atualizarBotao();
})();
