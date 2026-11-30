/* Lançamentos pelo WhatsApp no site: indicador (última leitura, lançados, a conferir) ao lado do "Nuvem"
   e a lista "A conferir", onde cada mensagem em dúvida é aceita, corrigida ou descartada. */
(function(){
  "use strict";
  var app = window.orcamentoApp, nv = window.nuvem, L = window.lancamentos;
  if(!app || !nv || !L) return;
  var el = null, info = {ultima:null, lancados:0, conferir:0, detalhe:""};

  function h(tag, props, filhos){
    var e = document.createElement(tag);
    for(var k in (props || {})){ if(k === "style") e.style.cssText = props[k]; else if(k in e) e[k] = props[k]; else e.setAttribute(k, props[k]); }
    (filhos || []).forEach(function(f){ if(f != null) e.append(f); });
    return e;
  }
  function dataHora(iso){ if(!iso) return "nunca"; var d = new Date(iso); return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"}); }

  /* ---------- indicador ---------- */
  function indicador(){
    if(!el){
      var ref = document.getElementById("nuvem") || document.getElementById("salvo"); if(!ref) return;
      el = h("span", {className:"salvo", id:"whats", role:"status", style:"cursor:pointer"}, [h("i"), h("span")]);
      el.addEventListener("click", abrir);
      ref.parentNode.insertBefore(el, ref.nextSibling);
      /* no celular o app esconde os indicadores do topo: este vira um botão flutuante no canto */
      document.head.append(h("style", {textContent:"@media (max-width:600px){#whats{display:flex!important;position:fixed;right:12px;bottom:12px;z-index:50;" +
        "background:var(--papel2);border:1px solid var(--fio-ctl);border-radius:20px;padding:10px 14px;box-shadow:0 2px 10px rgba(0,0,0,.12)}}"}));
    }
    el.dataset.estado = info.conferir ? "pendente" : "salvo";
    el.lastChild.textContent = info.conferir ? "WhatsApp: " + info.conferir + " a conferir" : "WhatsApp";
    el.title = "Última leitura: " + dataHora(info.ultima) + " · " + info.lancados + " lançados · " + info.conferir + " a conferir" +
      (info.detalhe && info.detalhe !== "conectado" ? " · " + info.detalhe : "");
  }
  function atualizar(){
    if(!nv.logado()) return Promise.resolve();
    return Promise.all([nv.api("robo?select=ultima_leitura,detalhe"), nv.api("mensagens?select=situacao")]).then(function(r){
      var rb = r[0][0] || {};
      info.ultima = rb.ultima_leitura; info.detalhe = rb.detalhe || "";
      info.lancados = r[1].filter(function(m){ return m.situacao === "lancado" || m.situacao === "aceito"; }).length;
      info.conferir = r[1].filter(function(m){ return m.situacao === "conferir" || m.situacao === "erro"; }).length;
      indicador();
      var p = document.getElementById("conferirResumo"); if(p) p.textContent = resumo();
    }).catch(function(){});
  }
  function resumo(){ return "Última leitura: " + dataHora(info.ultima) + " · " + info.lancados + " lançados · " + info.conferir + " a conferir"; }

  /* ---------- lista "A conferir" ---------- */
  var CAMPO = "font:inherit;font-size:15px;padding:6px;border:1px solid var(--fio-ctl);border-radius:4px;background:var(--papel2);min-width:0";
  function seletor(opcoes, valor){
    var s = h("select", {style:CAMPO});
    opcoes.forEach(function(o){
      if(o.grupo){ var g = h("optgroup", {label:o.grupo}); o.itens.forEach(function(x){ g.append(h("option", {value:x[0], textContent:x[1]})); }); s.append(g); }
      else s.append(h("option", {value:o[0], textContent:o[1]}));
    });
    s.value = valor || ""; return s;
  }
  function opcoesCategorias(d){
    var out = [["", "— categoria —"]];
    d.grupos.forEach(function(g){
      d.categorias.filter(function(c){ return c.grupo === g.id && !c.pai; }).forEach(function(c){
        var itens = [[c.id, c.nome + " (geral)"]];
        d.categorias.filter(function(s){ return s.pai === c.id; }).forEach(function(s){ itens.push([s.id, s.nome]); });
        out.push({grupo:g.nome + " › " + c.nome, itens:itens});
      });
    });
    d.categorias.filter(function(c){ return !c.pai && !c.grupo; }).forEach(function(c){ out.push([c.id, c.nome]); });
    return out;
  }
  function linhaItem(d, it){
    var destino = seletor([["mes", "Gasto do mês"], ["entrada", "Entrada do mês"], ["vida", "Gestão da Vida"]], it.destino || "mes");
    var mes = seletor([["", "— mês —"]].concat(L.MESES.map(function(m){ return [m, m]; })), it.mes || L.MESES[new Date().getMonth()]);
    var nome = h("input", {value:it.nome || "", placeholder:"descrição", style:CAMPO + ";flex:2 1 160px"});
    var valor = h("input", {type:"number", step:"0.01", min:"0", value:it.valor || "", placeholder:"valor", style:CAMPO + ";width:110px"});
    var cat = seletor(opcoesCategorias(d), it.cat); cat.style.flex = "2 1 180px";
    var st = seletor([["", "— status —"]].concat(d.status.map(function(s){ return [s.id, s.nome]; })), it.status);
    var tirar = h("button", {type:"button", textContent:"×", title:"Tirar este item", style:"font:inherit;border:0;background:none;color:var(--drena);font-size:20px;cursor:pointer"});
    var linha = h("div", {style:"display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0;border-top:1px dashed var(--fio)"}, [destino, mes, nome, valor, cat, st, tirar]);
    function ver(){ var v = destino.value; mes.style.display = v === "vida" ? "none" : ""; cat.style.display = st.style.display = v === "entrada" ? "none" : ""; }
    destino.addEventListener("change", ver); ver();
    tirar.addEventListener("click", function(){ linha.remove(); });
    linha.ler = function(){
      return {destino:destino.value, mes:destino.value !== "vida" ? mes.value : "", nome:nome.value.trim(), valor:Number(valor.value) || 0,
        cat:cat.value, status:st.value, venc:it.venc || "", natureza:it.natureza || "", descricao:it.descricao || "",
        parcelas:it.parcelas || 1, freq:it.freq || "", cx:it.cx || "", data:it.data || ""};
    };
    return linha;
  }
  function cartao(m, d){
    var p = m.proposta || {};
    var itens = h("div");
    (p.itens && p.itens.length ? p.itens : [{}]).forEach(function(it){ itens.append(linhaItem(d, it)); });
    var aviso = h("p", {style:"margin:6px 0 0;color:var(--drena);font-size:14px"});
    var aceitar = h("button", {type:"button", textContent:"Aceitar", style:"font:inherit;font-weight:700;padding:8px 16px;border:0;border-radius:6px;background:var(--gera);color:#fff;cursor:pointer"});
    var descartar = h("button", {type:"button", textContent:"Descartar", style:"font:inherit;padding:8px 16px;border:1px solid var(--fio-ctl);border-radius:6px;background:none;cursor:pointer"});
    var mais = h("button", {type:"button", textContent:"+ item", style:"font:inherit;padding:8px 12px;border:0;background:none;color:var(--gera);cursor:pointer"});
    var c = h("section", {style:"padding:12px 0;border-bottom:1px solid var(--fio)"}, [
      h("div", {style:"font-size:13px;color:var(--tinta2)", textContent:dataHora(m.recebida) + " · " + m.tipo}),
      p.conteudo ? h("div", {style:"margin-top:4px", textContent:p.conteudo}) : null,
      m.texto && m.texto !== p.conteudo ? h("blockquote", {style:"margin:6px 0;padding-left:8px;border-left:3px solid var(--fio);color:var(--tinta2);white-space:pre-wrap", textContent:m.texto}) : null,
      (p.duvida || m.detalhe) ? h("div", {style:"margin-top:4px;color:var(--prende);font-size:14px", textContent:"Dúvida: " + (p.duvida || ("deu erro ao processar — " + m.detalhe))}) : null,
      itens, aviso,
      h("div", {style:"display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"}, [aceitar, descartar, mais])
    ]);
    mais.addEventListener("click", function(){ itens.append(linhaItem(app.dados(), {})); });
    descartar.addEventListener("click", function(){
      if(!confirm("Descartar esta mensagem? Nada dela será lançado.")) return;
      fechar(m, "descartado", p).then(function(){ c.remove(); });
    });
    aceitar.addEventListener("click", function(){
      var doc = app.dados(), lista = Array.prototype.map.call(itens.children, function(l){ return l.ler(); });
      var probl = [];
      lista.forEach(function(it){ L.problemas(doc, it).forEach(function(x){ probl.push((it.nome || "item") + ": " + x); }); });
      if(!lista.length) probl.push("nenhum item: use Descartar");
      if(probl.length){ aviso.textContent = "Corrija antes: " + probl.join("; "); return; }
      var ref = p.ref || ("WhatsApp · ref " + m.id);
      if(!L.jaLancado(doc, ref)){ L.lancar(doc, lista, ref, String(m.recebida || "").slice(0, 10)); app.aplicar(doc); }
      aceitar.disabled = true;
      aprender(lista, p.itens || []);
      fechar(m, "aceito", {itens:lista, conteudo:p.conteudo, duvida:p.duvida, ref:ref}).then(function(){ c.remove(); });
    });
    return c;
  }
  /* categoria trocada ao aceitar vira regra aprendida (o robô usa nas próximas mensagens) */
  function palavraDe(n){ return String(n || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\(\d+\/\d+\)/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
  function aprender(lista, antes){
    var novas = lista.filter(function(it, k){ return it.cat && it.destino !== "entrada" && antes[k] && antes[k].cat !== it.cat; })
      .map(function(it){ return {palavra:palavraDe(it.nome), cat:it.cat}; }).filter(function(r){ return r.palavra; });
    if(novas.length) nv.api("regras", {method:"POST", headers:{Prefer:"resolution=merge-duplicates"}, body:JSON.stringify(novas)}).catch(function(){});
  }
  function fechar(m, situacao, proposta){
    return nv.api("mensagens?id=eq." + encodeURIComponent(m.id), {method:"PATCH", body:JSON.stringify({situacao:situacao, proposta:proposta, atualizado:new Date().toISOString()})})
      .then(atualizar, function(e){ alert("Não consegui gravar (" + e.message + "). Confira a internet e tente de novo."); throw e; });
  }
  function abrir(){
    var velho = document.getElementById("conferir"); if(velho) velho.remove();
    var lista = h("div", {textContent:"Carregando…"});
    var fecharB = h("button", {type:"button", textContent:"Fechar", style:"font:inherit;padding:8px 16px;border:1px solid var(--fio-ctl);border-radius:6px;background:none;cursor:pointer"});
    var caixa = h("div", {style:"background:var(--papel);color:var(--tinta);font-family:var(--sans);width:100%;max-width:820px;max-height:100%;overflow:auto;padding:16px;border-radius:8px;box-shadow:0 8px 40px rgba(0,0,0,.25)"}, [
      h("div", {style:"display:flex;justify-content:space-between;align-items:center;gap:8px"}, [h("h2", {textContent:"A conferir (WhatsApp)", style:"margin:0;font-size:20px"}), fecharB]),
      h("p", {id:"conferirResumo", style:"margin:6px 0 0;font-size:14px;color:var(--tinta2)", textContent:resumo()}),
      lista
    ]);
    var fundo = h("div", {id:"conferir", style:"position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.35);display:flex;align-items:flex-start;justify-content:center;padding:16px"}, [caixa]);
    function sair(){ fundo.remove(); document.removeEventListener("keydown", esc); }
    function esc(e){ if(e.key === "Escape") sair(); }
    fecharB.addEventListener("click", sair);
    fundo.addEventListener("click", function(e){ if(e.target === fundo) sair(); });
    document.addEventListener("keydown", esc);
    document.body.append(fundo);
    caixa.append(regrasSecao());
    nv.api("mensagens?situacao=in.(conferir,erro)&order=recebida&select=id,recebida,tipo,texto,situacao,proposta,detalhe").then(function(ms){
      lista.textContent = "";
      if(!ms.length){ lista.append(h("p", {textContent:"Nada para conferir."})); return; }
      var d = app.dados();
      ms.forEach(function(m){ lista.append(cartao(m, d)); });
    }, function(e){ lista.textContent = "Não consegui carregar (" + e.message + "). Precisa de internet."; });
  }

  /* ---------- regras aprendidas (palavra do lançamento → categoria), as mesmas que o robô usa ---------- */
  function palavraLimpa(n){ return String(n || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
  function regrasSecao(){
    var corpo = h("div", {textContent:"Carregando…"});
    var sec = h("section", {style:"margin-top:16px;padding-top:12px;border-top:2px solid var(--tinta)"}, [h("h3", {textContent:"Regras aprendidas", style:"margin:0 0 4px;font-size:17px"}),
      h("p", {style:"margin:0 0 8px;font-size:14px;color:var(--tinta2)", textContent:"Quando o nome do lançamento é a palavra, o robô usa a categoria sem perguntar (ex.: “uber 18”). Nascem quando você corrige uma categoria."}), corpo]);
    function carregar(){
      nv.api("regras?select=palavra,cat&order=palavra").then(function(l){
        var d = app.dados(); corpo.textContent = "";
        if(!l.length) corpo.append(h("p", {style:"color:var(--tinta2)", textContent:"Nenhuma regra ainda."}));
        l.forEach(function(r){
          var sel = seletor(opcoesCategorias(d), r.cat); sel.style.flex = "2 1 200px";
          sel.addEventListener("change", function(){ if(sel.value) nv.api("regras?palavra=eq." + encodeURIComponent(r.palavra), {method:"PATCH", body:JSON.stringify({cat:sel.value})}).then(carregar); });
          var x = h("button", {type:"button", textContent:"×", title:"Esquecer esta regra", style:"font:inherit;border:0;background:none;color:var(--drena);font-size:20px;cursor:pointer"});
          x.addEventListener("click", function(){ if(confirm("Esquecer a regra “" + r.palavra + "”?")) nv.api("regras?palavra=eq." + encodeURIComponent(r.palavra), {method:"DELETE"}).then(carregar); });
          corpo.append(h("div", {style:"display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:6px 0;border-top:1px dashed var(--fio)"}, [h("strong", {textContent:r.palavra, style:"flex:1 1 120px"}), sel, x]));
        });
        var p = h("input", {placeholder:"palavra (ex.: uber)", "data-frase":"1", style:CAMPO + ";flex:1 1 120px"}), c = seletor(opcoesCategorias(d), ""); c.style.flex = "2 1 200px";
        var b = h("button", {type:"button", textContent:"Adicionar regra", style:"font:inherit;padding:6px 12px;border:1px solid var(--fio-ctl);border-radius:6px;background:none;cursor:pointer"});
        b.addEventListener("click", function(){
          var pal = palavraLimpa(p.value);
          if(!pal || !c.value) return alert("Escreva a palavra e escolha a categoria.");
          nv.api("regras", {method:"POST", headers:{Prefer:"resolution=merge-duplicates"}, body:JSON.stringify([{palavra:pal, cat:c.value}])}).then(carregar);
        });
        corpo.append(h("div", {style:"display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding-top:8px"}, [p, c, b]));
      }, function(e){ corpo.textContent = "Não consegui carregar as regras (" + e.message + ")."; });
    }
    carregar();
    return sec;
  }

  nv.aoEntrar = atualizar;
  atualizar();
  setInterval(function(){ if(document.visibilityState === "visible") atualizar(); }, 60000);
  document.addEventListener("visibilitychange", function(){ if(document.visibilityState === "visible") atualizar(); });
})();
