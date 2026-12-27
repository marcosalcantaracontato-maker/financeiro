/* Painel de acompanhamento (botão "Painel" na barra de ferramentas): números do período, onde o dinheiro foi
   (grupo → categoria → subcategoria) contra o período anterior, evolução, maiores mudanças, tetos e desafios.
   Gasto = o que conta na sobra do app (sem Adiado/Cancelado). Dia e semana usam a "Data do lançamento" (det.data);
   mês e "ano" (últimos 12 meses — os meses do app não têm ano) usam todos os lançamentos. Gráficos em SVG próprio. */
(function(){
  "use strict";
  var app = window.orcamentoApp;
  if(!app) return;
  var MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  var DIAS = ["dom","seg","ter","qua","qui","sex","sáb"];
  var fmt = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL"}), fmt0 = new Intl.NumberFormat("pt-BR", {style:"currency", currency:"BRL", maximumFractionDigits:0});
  function brl(n){ return fmt.format(Math.abs(n) < 0.005 ? 0 : n); }
  function brl0(n){ return fmt0.format(Math.abs(n) < 0.5 ? 0 : n); }
  function h(tag, props, filhos){
    var e = document.createElement(tag);
    for(var k in (props || {})){ if(props[k] === undefined) continue; if(k === "style") e.style.cssText = props[k]; else if(k in e && k !== "list") e[k] = props[k]; else e.setAttribute(k, props[k]); }
    (filhos || []).forEach(function(f){ if(f != null) e.append(f); });
    return e;
  }
  function svg(tag, attrs, filhos){
    var e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for(var k in (attrs || {})) e.setAttribute(k, attrs[k]);
    (filhos || []).forEach(function(f){ if(f != null) e.append(f); });
    return e;
  }
  function iso(d){ return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function deIso(s){ return new Date(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10)); }
  function somar(s, n){ var d = deIso(s); d.setDate(d.getDate() + n); return iso(d); }
  function dataBr(s){ return s.slice(8, 10) + "/" + s.slice(5, 7); }
  function norm(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase(); }

  /* ---------- dados ---------- */
  var doc, reais;
  function modo(it){ var s = doc.status.filter(function(x){ return x.id === it.status; })[0]; return s && s.modo ? s.modo : "conta"; }
  function gasta(it){ return (it.nome || it.valor) && ["fora", "adiado"].indexOf(modo(it)) < 0; }
  function cat(id){ return doc.categorias.filter(function(c){ return c.id === id; })[0] || null; }
  /* caminho do item: [grupo, categoria, subcategoria] (ids; null quando falta) */
  function caminho(it){
    var c = cat(it.cat); if(!c) return [null, null, null];
    var top = c.pai ? cat(c.pai) : c;
    return [top ? top.grupo : null, top ? top.id : null, c.pai ? c.id : null];
  }
  function nomeDe(nivel, id){
    if(id == null) return nivel === 0 ? "Sem grupo" : nivel === 1 ? "Sem categoria" : "(na própria categoria)";
    var g = nivel === 0 ? doc.grupos.filter(function(x){ return x.id === id; })[0] : cat(id);
    return g ? g.nome : "?";
  }
  function corDe(id){ var g = doc.grupos.filter(function(x){ return x.id === id; })[0]; return g && g.hex ? g.hex : "var(--fio-ctl)"; }
  function gastosDoMes(m){ return m.itens.filter(gasta); }
  function datados(){ var l = []; reais.forEach(function(m){ m.itens.forEach(function(it){ if(gasta(it) && it.det && it.det.data) l.push(it); }); }); return l; }
  function soma(l){ return l.reduce(function(s, it){ return s + (it.valor || 0); }, 0); }
  function semDataNo(m){ return m.itens.filter(function(it){ return gasta(it) && !(it.det && it.det.data); }).length; }

  /* ---------- períodos ---------- */
  var est = {tipo:"mes", mes:null, dia:null};
  function hoje(){ return iso(new Date()); }
  function segunda(s){ var d = deIso(s), k = (d.getDay() + 6) % 7; return somar(s, -k); }
  function periodo(){
    var p = {};
    if(est.tipo === "mes" || est.tipo === "ano"){
      if(!reais.length)return {rotulo:"Sem meses reais",itens:[],anterior:null,entradas:0,entAnt:null};
      var i = reais.indexOf(est.mes); if(i < 0){ i = reais.length - 1; est.mes = reais[i]; }
      if(est.tipo === "mes"){
        var m = est.mes, ant = reais[i - 1] || null;
        p.rotulo = m.nome; p.itens = gastosDoMes(m); p.anterior = ant ? gastosDoMes(ant) : null; p.rotAnt = ant ? ant.nome : "";
        p.entradas = m.entrada || 0; p.entAnt = ant ? ant.entrada || 0 : null;
        p.semData = semDataNo(m); p.mes = m; p.mesAnt = ant;
        p.serie = serieMes(m, ant);
      } else {
        var ini = Math.max(0, i - 11), bloco = reais.slice(ini, i + 1), antes = reais.slice(Math.max(0, ini - bloco.length), ini);
        p.rotulo = bloco.length > 1 ? bloco[0].nome + " → " + bloco[bloco.length - 1].nome : bloco[0].nome; p.rotAnt = antes.length ? "os " + antes.length + " meses antes" : "";
        p.itens = [].concat.apply([], bloco.map(gastosDoMes)); p.anterior = antes.length ? [].concat.apply([], antes.map(gastosDoMes)) : null;
        p.entradas = bloco.reduce(function(s, m){ return s + (m.entrada || 0); }, 0); p.entAnt = antes.length ? antes.reduce(function(s, m){ return s + (m.entrada || 0); }, 0) : null;
        p.serie = {tipo:"barras", rotulos:bloco.map(function(m){ return m.nome.slice(0, 3); }), atual:bloco.map(function(m){ return soma(gastosDoMes(m)); }), anterior:null, nomes:bloco.map(function(m){ return m.nome; })};
      }
    } else {
      var dd = datados(), de, ate, dAnt, aAnt;
      if(est.tipo === "dia"){ de = ate = est.dia; dAnt = aAnt = somar(est.dia, -1); p.rotulo = DIAS[deIso(est.dia).getDay()] + " " + dataBr(est.dia); p.rotAnt = "o dia anterior"; }
      else { de = segunda(est.dia); ate = somar(de, 6); dAnt = somar(de, -7); aAnt = somar(de, -1); p.rotulo = dataBr(de) + " a " + dataBr(ate); p.rotAnt = "a semana anterior"; }
      var dentro = function(a, b){ return dd.filter(function(it){ return it.det.data >= a && it.det.data <= b; }); };
      p.itens = dentro(de, ate); p.anterior = dentro(dAnt, aAnt); p.entradas = null;
      if(est.tipo === "semana"){
        var dias = [0,1,2,3,4,5,6].map(function(k){ return somar(de, k); });
        p.serie = {tipo:"barras", rotulos:dias.map(function(s){ return DIAS[deIso(s).getDay()] + " " + s.slice(8, 10); }), nomes:dias.map(dataBr),
          atual:dias.map(function(s){ return soma(dentro(s, s)); }), anterior:dias.map(function(s){ var a = somar(s, -7); return soma(dentro(a, a)); })};
      } else {
        var datas = {}; dd.forEach(function(it){ if(it.det.data < est.dia && it.det.data >= somar(est.dia, -30)) datas[it.det.data] = 1; });
        var nDias = Object.keys(datas).length;
        p.mediaDia = nDias ? soma(dd.filter(function(it){ return datas[it.det.data]; })) / nDias : null;
        p.lista = p.itens.slice().sort(function(a, b){ return (b.valor || 0) - (a.valor || 0); });
      }
    }
    return p;
  }
  /* mês: gasto acumulado dia a dia (só lançamentos com data), este mês × anterior */
  function serieMes(m, ant){
    function acum(mm){
      if(!mm) return null;
      var porDia = new Array(31).fill(0), tem = false;
      mm.itens.forEach(function(it){ if(gasta(it) && it.det && it.det.data){ porDia[+it.det.data.slice(8, 10) - 1] += it.valor || 0; tem = true; } });
      if(!tem) return null;
      var s = 0; return porDia.map(function(v){ s += v; return s; });
    }
    var a = acum(m), b = acum(ant), rot = [];
    for(var d = 1; d <= 31; d++) rot.push(String(d));
    /* este mês só até hoje, se for o mês do calendário */
    var corte = norm(m.nome) === norm(MESES[new Date().getMonth()]) ? new Date().getDate() : 31;
    if(a) a = a.slice(0, corte);
    return {tipo:"linha", rotulos:rot, atual:a, anterior:b, nomes:rot.map(function(d){ return "dia " + d; })};
  }

  /* agregação por nível com drill: grupo → categoria (do grupo) → sub (da categoria) */
  var trilha = [];
  function agrupar(lista){
    var nivel = trilha.length, out = {};
    (lista || []).forEach(function(it){
      var c = caminho(it);
      for(var k = 0; k < nivel; k++) if(c[k] !== trilha[k]) return;
      var chave = c[nivel] == null ? "∅" : c[nivel];
      out[chave] = (out[chave] || 0) + (it.valor || 0);
    });
    return out;
  }

  /* ---------- desenho ---------- */
  var tip = null;
  function dica(e, texto){
    if(!tip){ tip = h("div", {role:"tooltip", style:"position:fixed;z-index:10001;pointer-events:none;background:var(--tinta);color:var(--papel);font:13px var(--sans);padding:6px 8px;border-radius:4px;white-space:pre;box-shadow:0 2px 8px rgba(0,0,0,.2)"}); document.body.append(tip); }
    if(!texto){ tip.style.display = "none"; return; }
    tip.textContent = texto; tip.style.display = "block";
    var x = Math.min(e.clientX + 12, window.innerWidth - tip.offsetWidth - 8), y = e.clientY - tip.offsetHeight - 10;
    tip.style.left = x + "px"; tip.style.top = (y < 8 ? e.clientY + 16 : y) + "px";
  }
  function delta(atual, ant, invertido){
    if(ant == null) return h("span", {style:"color:var(--tinta2)", textContent:"sem período anterior"});
    if(Math.abs(ant) < 0.005) return h("span", {style:"color:var(--tinta2)", textContent: Math.abs(atual) < 0.005 ? "= anterior" : "anterior sem valor"});
    var p = (atual - ant) / Math.abs(ant) * 100, sobe = p > 0.5, desce = p < -0.5;
    var ruim = invertido ? desce : sobe;   /* gasto subir é ruim; sobra/entrada subir é bom */
    return h("span", {style:"color:" + (!sobe && !desce ? "var(--tinta2)" : ruim ? "var(--drena)" : "var(--gera)"),
      textContent:(sobe ? "▲ " : desce ? "▼ " : "= ") + (sobe || desce ? Math.abs(Math.round(p)) + "% " : "") + "vs anterior"});
  }
  function cartao(rot, valor, sub, extra){
    return h("div", {style:"background:var(--papel2);border:1px solid var(--fio);padding:12px 14px;min-width:0"}, [
      h("div", {style:"font-family:var(--mono);font-size:12px;letter-spacing:.04em;text-transform:uppercase;color:var(--tinta2)", textContent:rot}),
      h("div", {style:"font-family:var(--mono);font-size:24px;font-weight:500;margin:4px 0;font-variant-numeric:tabular-nums;overflow-wrap:anywhere", textContent:valor}),
      h("div", {style:"font-size:13px"}, [sub]), extra || null]);
  }
  function secao(titulo, filhos, extra){
    return h("section", {style:"background:var(--papel2);border:1px solid var(--fio);padding:12px 14px;min-width:0"},
      [h("div", {style:"display:flex;justify-content:space-between;gap:8px;align-items:baseline;flex-wrap:wrap"}, [h("h3", {textContent:titulo, style:"margin:0 0 8px;font-family:var(--mono);font-size:12px;letter-spacing:.04em;text-transform:uppercase"}), extra || null])].concat(filhos));
  }
  function ondeFoi(p){
    var atual = agrupar(p.itens), ant = p.anterior ? agrupar(p.anterior) : null, nivel = trilha.length;
    var chaves = Object.keys(atual).sort(function(a, b){ return atual[b] - atual[a]; });
    var max = Math.max.apply(null, chaves.map(function(k){ return atual[k]; }).concat([1]));
    var corpo = [];
    if(nivel){
      var volta = h("button", {type:"button", className:"tecla", textContent:"‹ " + (nivel === 1 ? "Todos os grupos" : nomeDe(0, trilha[0])), style:"margin-bottom:8px"});
      volta.addEventListener("click", function(){ trilha.pop(); desenhar(); });
      corpo.push(h("div", {}, [volta, h("strong", {textContent:"  " + nomeDe(nivel - 1, trilha[nivel - 1]), style:"margin-left:6px"})]));
    }
    if(!chaves.length) corpo.push(h("p", {style:"color:var(--tinta2)", textContent:"Nenhum gasto neste período" + (est.tipo === "dia" || est.tipo === "semana" ? " (dia e semana contam os lançamentos com data)" : "") + "."}));
    chaves.forEach(function(k){
      var id = k === "∅" ? null : k, cor = corDe(nivel === 0 ? id : trilha[0]), v = atual[k], va = ant ? ant[k] || 0 : null;
      var pode = id != null && nivel < 2;
      var linha = h(pode ? "button" : "div", {type:pode ? "button" : undefined, title: pode ? "Abrir " + nomeDe(nivel, id) : "", className:"pnLinha",
        style:"gap:4px 8px;align-items:center;width:100%;padding:6px 0;background:none;border:0;border-top:1px solid var(--fio);font:inherit;color:inherit;text-align:left;" + (pode ? "cursor:pointer" : "")}, [
        h("span", {style:"overflow:hidden;text-overflow:ellipsis;white-space:nowrap", textContent:nomeDe(nivel, id) + (pode ? " ›" : "")}),
        h("span", {className:"pnBar", style:"height:10px;background:var(--fio);border-radius:0 4px 4px 0;overflow:hidden"}, [h("span", {style:"display:block;height:100%;border-radius:0 4px 4px 0;width:" + Math.max(1, v / max * 100) + "%;background:" + cor})]),
        h("span", {style:"text-align:right;font-family:var(--mono);font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap"}, [brl0(v) + " ", va != null ? delta(v, va) : null])]);
      if(pode) linha.addEventListener("click", function(){ trilha.push(id); desenhar(); });
      linha.addEventListener("mousemove", function(e){ dica(e, nomeDe(nivel, id) + "\n" + brl(v) + (va != null ? "\nanterior: " + brl(va) : "")); });
      linha.addEventListener("mouseleave", function(){ dica(null); });
      corpo.push(linha);
    });
    return secao("Onde foi" + (p.rotAnt ? " · comparado com " + p.rotAnt : ""), corpo);
  }
  /* gráfico de evolução (linha acumulada ou barras), com dica ao passar o mouse e tabela */
  function evolucao(p){
    var s = p.serie;
    if(!s) return null;
    if(!s.atual && !s.anterior) return secao("Evolução", [h("p", {style:"color:var(--tinta2)", textContent:"Ainda não há lançamentos com data neste período. Os novos ganham data sozinhos."})]);
    var W = 520, H = 220, ml = 74, mr = 12, mt = 12, mb = 28, n = s.rotulos.length;
    var todos = (s.atual || []).concat(s.anterior || []), max = Math.max.apply(null, todos.concat([1]));
    var passo = Math.pow(10, Math.floor(Math.log10(max))), topo = Math.ceil(max / passo) * passo;
    var y = function(v){ return mt + (H - mt - mb) * (1 - v / topo); }, x = function(i){ return ml + (W - ml - mr) * (s.tipo === "linha" ? i / Math.max(1, n - 1) : (i + .5) / n); };
    var g = svg("svg", {viewBox:"0 0 " + W + " " + H, width:"100%", role:"img", "aria-label":"Evolução do gasto", style:"display:block;max-height:280px;font-family:var(--mono);font-size:12px"});
    [0, .5, 1].forEach(function(f){ var v = topo * f;
      g.append(svg("line", {x1:ml, x2:W - mr, y1:y(v), y2:y(v), stroke:"var(--fio)", "stroke-width":1}));
      var t = svg("text", {x:ml - 6, y:y(v) + 4, "text-anchor":"end", fill:"var(--tinta2)"}); t.textContent = brl0(v); g.append(t); });
    var cada = Math.ceil(n / 8);
    s.rotulos.forEach(function(r, i){ if(i % cada && i !== n - 1) return; var t = svg("text", {x:x(i), y:H - 8, "text-anchor":"middle", fill:"var(--tinta2)"}); t.textContent = r; g.append(t); });
    if(s.tipo === "linha"){
      function caminhoDe(l, cor, traco){ if(!l) return; g.append(svg("polyline", {points:l.map(function(v, i){ return x(i) + "," + y(v); }).join(" "), fill:"none", stroke:cor, "stroke-width":2, "stroke-dasharray":traco || "", "stroke-linejoin":"round"})); }
      caminhoDe(s.anterior, "var(--fio-ctl)", "5 4"); caminhoDe(s.atual, "var(--tinta)");
      if(s.atual){ var u = s.atual.length - 1; g.append(svg("circle", {cx:x(u), cy:y(s.atual[u]), r:4, fill:"var(--tinta)", stroke:"var(--papel2)", "stroke-width":2})); }
      var mira = svg("line", {y1:mt, y2:H - mb, stroke:"var(--tinta2)", "stroke-width":1, visibility:"hidden"}); g.append(mira);
      var alvo = svg("rect", {x:ml, y:mt, width:W - ml - mr, height:H - mt - mb, fill:"transparent"}); g.append(alvo);
      alvo.addEventListener("mousemove", function(e){
        var r = g.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(n - 1, Math.round((px - ml) / (W - ml - mr) * (n - 1))));
        mira.setAttribute("x1", x(i)); mira.setAttribute("x2", x(i)); mira.setAttribute("visibility", "visible");
        dica(e, s.nomes[i] + (s.atual && i < s.atual.length ? "\n" + p.rotulo + ": " + brl(s.atual[i]) : "") + (s.anterior ? "\n" + (p.rotAnt || "anterior") + ": " + brl(s.anterior[i]) : ""));
      });
      alvo.addEventListener("mouseleave", function(){ mira.setAttribute("visibility", "hidden"); dica(null); });
    } else {
      var larg = (W - ml - mr) / n, dupla = !!s.anterior, bw = Math.max(4, Math.min(28, larg * (dupla ? .36 : .6)));
      s.rotulos.forEach(function(r, i){
        var cx = x(i);
        function barra(v, dx, cor){ var hh = Math.max(0, y(0) - y(v)); if(hh < .5) return null;
          return svg("path", {d:"M" + (cx + dx) + "," + y(0) + "v" + (-hh + 4) + "q0,-4 4,-4h" + (bw - 8) + "q4,0 4,4v" + (hh - 4) + "z", fill:cor}); }
        if(dupla) g.append(barra(s.anterior[i], -bw - 1, "var(--fio-ctl)"));
        g.append(barra(s.atual[i], dupla ? 1 : -bw / 2, "var(--tinta)"));
        var alvo = svg("rect", {x:cx - larg / 2, y:mt, width:larg, height:H - mt - mb, fill:"transparent"}); g.append(alvo);
        alvo.addEventListener("mousemove", function(e){ dica(e, s.nomes[i] + "\n" + brl(s.atual[i]) + (dupla ? "\n" + p.rotAnt + ": " + brl(s.anterior[i]) : "")); });
        alvo.addEventListener("mouseleave", function(){ dica(null); });
      });
    }
    var legenda = h("div", {style:"display:flex;gap:14px;font-size:13px;color:var(--tinta2);flex-wrap:wrap"}, [
      h("span", {}, [h("span", {style:"display:inline-block;width:14px;height:3px;background:var(--tinta);vertical-align:middle;margin-right:4px"}), p.rotulo]),
      s.anterior ? h("span", {}, [h("span", {style:"display:inline-block;width:14px;height:0;border-top:3px dashed var(--fio-ctl);vertical-align:middle;margin-right:4px"}), p.rotAnt]) : null]);
    var tabela = h("table", {style:"width:100%;border-collapse:collapse;font-size:13px;font-family:var(--mono)"}, [h("tr", {}, [h("th", {textContent:"", style:"text-align:left"}), h("th", {textContent:p.rotulo, style:"text-align:right"}), s.anterior ? h("th", {textContent:p.rotAnt, style:"text-align:right"}) : null])]
      .concat(s.nomes.map(function(nm, i){ return h("tr", {}, [h("td", {textContent:nm}), h("td", {style:"text-align:right", textContent:s.atual && i < s.atual.length ? brl(s.atual[i]) : "—"}), s.anterior ? h("td", {style:"text-align:right", textContent:brl(s.anterior[i])}) : null]); })));
    var det = h("details", {style:"margin-top:6px;font-size:13px"}, [h("summary", {textContent:"ver em tabela", style:"cursor:pointer;color:var(--tinta2)"}), tabela]);
    return secao(s.tipo === "linha" ? "Evolução · gasto acumulado no mês" : est.tipo === "ano" ? "Evolução · gasto por mês" : "Evolução · gasto por dia", [g, det], legenda);
  }
  function mudancas(p){
    if(!p.anterior) return null;
    var nivel1 = function(lista){ var o = {}; lista.forEach(function(it){ var c = caminho(it), k = c[2] || c[1] || "∅"; o[k] = (o[k] || 0) + (it.valor || 0); }); return o; };
    var a = nivel1(p.itens), b = nivel1(p.anterior), l = Object.keys(Object.assign({}, a, b)).map(function(k){ return {k:k, d:(a[k] || 0) - (b[k] || 0)}; })
      .filter(function(x){ return Math.abs(x.d) >= 1; }).sort(function(x, y){ return Math.abs(y.d) - Math.abs(x.d); }).slice(0, 6);
    if(!l.length) return null;
    return secao("Maiores mudanças · comparado com " + p.rotAnt, [h("div", {style:"display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px"}, l.map(function(x){
      var c = x.k === "∅" ? null : cat(x.k);
      return h("span", {}, [h("span", {style:"color:" + (x.d > 0 ? "var(--drena)" : "var(--gera)"), textContent:(x.d > 0 ? "▲ " : "▼ ")}), (c ? c.nome : "Sem categoria") + " " + (x.d > 0 ? "+" : "−") + brl0(Math.abs(x.d))]);
    }))]);
  }
  function rodape(p){
    var partes = [];
    if(window.tetosCalc && p.mes){
      var t = tetosCalc.situacao(doc, p.mes), e = t.filter(function(x){ return x.faixa === "estourou"; }), q = t.filter(function(x){ return x.faixa === "perto"; });
      if(t.length) partes.push(h("div", {}, [h("strong", {textContent:"Tetos: "}), e.length || q.length ? e.concat(q).map(function(x){ return (x.faixa === "estourou" ? "🔴 " : "🟡 ") + x.nome + " " + (isFinite(x.uso) ? Math.round(x.uso * 100) + "%" : ""); }).join(" · ") : "🟢 todos dentro"]));
    }
    if(window.desafiosCalc && (doc.desafios || []).length){
      var l = doc.desafios.filter(function(x){ return !x.fim; }).map(function(x){ var s = desafiosCalc.situacao(doc, x); return (s.concluido ? "🏆 " : "🔥 ") + x.nome + " " + (x.tipo === "sem" ? s.atual : s.total) + "d"; });
      if(l.length) partes.push(h("div", {}, [h("strong", {textContent:"Desafios: "}), l.join(" · ")]));
    }
    if(window.analise && p.mes){
      var falta = analise.recorrentesFaltando(doc, p.mes);
      if(falta.length) partes.push(h("div", {}, [h("strong", {textContent:"Recorrentes ainda não lançados: "}), falta.map(function(x){ return "🔁 " + x.nome + " " + brl0(x.valor); }).join(" · ")]));
    }
    return partes.length ? secao("Acompanhamento", partes) : null;
  }
  /* simulação "e se": renda por mês × gasto (média dos últimos meses ou outro) × reserva das caixinhas */
  function simulacao(){
    if(!window.analise) return null;
    var CAMPO = "font:inherit;font-size:15px;padding:6px;border:1px solid var(--fio-ctl);border-radius:4px;background:var(--papel);width:120px";
    var media = analise.mediaGasto(doc, 3), renda = h("input", {type:"number", min:"0", step:"100", placeholder:"renda/mês", style:CAMPO, "aria-label":"Renda por mês"});
    var gasto = h("input", {type:"number", min:"0", step:"100", value:String(Math.round(media)), style:CAMPO, "aria-label":"Gasto por mês"});
    var ini = h("select", {style:CAMPO + ";width:auto", "aria-label":"A partir de"}, MESES.map(function(m){ return h("option", {value:m, textContent:m}); }));
    ini.value = MESES[(new Date().getMonth() + 1) % 12];
    var saida = h("p", {style:"margin:8px 0 0", "aria-live":"polite"});
    function calc(){
      if(renda.value === ""){ saida.textContent = "Escreva a renda para simular."; return; }
      var r = analise.simular(doc, {renda:Number(renda.value), gasto:Number(gasto.value) || 0, inicio:ini.value});
      saida.textContent = "Reserva nas caixinhas: " + brl0(r.reserva) + ". " + (r.deficit <= 0.005 ? "✅ Sobra " + brl0(-r.deficit) + "/mês: a reserva nem é usada."
        : r.meses < 1 ? "🔴 Falta " + brl0(r.deficit) + "/mês e a reserva não cobre nem 1 mês."
        : "⏳ Falta " + brl0(r.deficit) + "/mês: a reserva aguenta " + r.meses + (r.meses === 1 ? " mês" : " meses") + " a partir de " + r.inicio + ", até " + r.ate + ".");
    }
    [renda, gasto, ini].forEach(function(e){ e.addEventListener("input", calc); });
    calc();
    return secao("Simular · e se a renda mudar?", [h("div", {style:"display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:14px"}, ["Renda", renda, "Gasto", gasto, "a partir de", ini]),
      h("p", {style:"margin:4px 0 0;font-size:13px;color:var(--tinta2)", textContent:"Gasto sugerido: média dos últimos 3 meses (" + brl0(media) + "). Nada é alterado."}), saida]);
  }

  var raiz = null;
  function desenhar(){
    dica(null);
    doc = app.dados(); reais = doc.meses.filter(function(m){ return m.tipo !== "cenario"; });
    if(est.mes){ est.mes = reais.filter(function(m){ return m.id === est.mes.id; })[0] || null; }
    if(!est.mes) est.mes = reais.filter(function(m){ return m.id === doc.ativo; })[0] || reais.filter(function(m){ return norm(m.nome) === norm(MESES[new Date().getMonth()]); }).pop() || reais[reais.length - 1];
    if(!est.dia) est.dia = hoje();
    var p = periodo(), gasto = soma(p.itens), gAnt = p.anterior ? soma(p.anterior) : null;
    var corpo = raiz.querySelector("[data-corpo]"); corpo.textContent = "";
    raiz.querySelector("[data-rot]").textContent = p.rotulo;
    Array.prototype.forEach.call(raiz.querySelectorAll("[data-tipo]"), function(b){ var on = b.dataset.tipo === est.tipo; b.classList.toggle("pri", on); b.setAttribute("aria-pressed", String(on)); });
    var cartoes = [cartao("Gasto", brl0(gasto), delta(gasto, gAnt))];
    if(p.entradas != null){
      cartoes.push(cartao("Entradas", brl0(p.entradas), delta(p.entradas, p.entAnt, true)));
      var sobra = p.entradas - gasto, sAnt = p.entAnt != null && gAnt != null ? p.entAnt - gAnt : null;
      cartoes.push(cartao(sobra < 0 ? "Falta" : "Sobra", brl0(Math.abs(sobra)), delta(sobra, sAnt, true)));
    } else {
      cartoes.push(cartao("Lançamentos", String(p.itens.length), h("span", {style:"color:var(--tinta2)", textContent:p.anterior ? p.anterior.length + " no período anterior" : ""})));
      var maior = p.itens.slice().sort(function(a, b){ return (b.valor || 0) - (a.valor || 0); })[0];
      cartoes.push(cartao("Maior gasto", maior ? brl0(maior.valor) : "—", h("span", {style:"color:var(--tinta2)", textContent:maior ? maior.nome : ""})));
    }
    if(est.tipo === "mes" && p.mes){
      var corte = norm(p.mes.nome) === norm(MESES[new Date().getMonth()]) ? new Date().getDate() : 0, total = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
      var comData = soma(p.itens.filter(function(it){ return it.det && it.det.data; }));
      if(corte && comData > 0){
        var ritmo = comData / corte, proj = gasto + ritmo * (total - corte), ok = proj <= p.entradas;
        cartoes.push(cartao("Ritmo", brl0(ritmo) + "/dia", h("span", {style:"color:" + (ok ? "var(--gera)" : "var(--drena)"), textContent:(ok ? "🟢 " : "🔴 ") + "fim do mês ≈ " + brl0(proj)})));
      } else cartoes.push(cartao("Ritmo", "—", h("span", {style:"color:var(--tinta2)", textContent: corte ? "aparece com os lançamentos com data" : "só no mês corrente"})));
    } else if(est.tipo === "dia" && p.mediaDia != null){
      cartoes.push(cartao("Média por dia", brl0(p.mediaDia), h("span", {style:"color:var(--tinta2)", textContent:"últimos 30 dias com gasto"})));
    } else if(est.tipo === "ano"&&p.serie){
      cartoes.push(cartao("Média por mês", brl0(gasto / Math.max(1, p.serie.atual.length)), h("span", {style:"color:var(--tinta2)", textContent:p.serie.atual.length + " meses"})));
    }
    corpo.append(h("div", {style:"display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px"}, cartoes));
    var grade = h("div", {style:"display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:10px;margin-top:10px;align-items:start"});
    grade.append(ondeFoi(p));
    if(est.tipo === "dia"){
      grade.append(secao("Lançamentos do dia", p.lista.length ? p.lista.map(function(it){ var c = caminho(it);
        return h("div", {style:"display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid var(--fio)"}, [h("span", {textContent:it.nome + " · " + nomeDe(1, c[1])}), h("span", {style:"font-family:var(--mono)", textContent:brl(it.valor || 0)})]); })
        : [h("p", {style:"color:var(--tinta2)", textContent:"Nada lançado neste dia."})]));
    } else { var ev = evolucao(p); if(ev) grade.append(ev); }
    corpo.append(grade);
    [mudancas(p), rodape(p), simulacao()].forEach(function(x){ if(x){ x.style.marginTop = "10px"; corpo.append(x); } });
    if(p.semData) corpo.append(h("p", {style:"font-size:13px;color:var(--tinta2);margin:10px 0 0", textContent:p.semData + " lançamento(s) deste mês não têm data: contam no mês, mas não na evolução por dia."}));
  }
  function andar(sentido){
    if(est.tipo === "mes" || est.tipo === "ano"){ var i = reais.indexOf(est.mes) + sentido * (est.tipo === "ano" ? 12 : 1); est.mes = reais[Math.max(0, Math.min(reais.length - 1, i))]; }
    else est.dia = somar(est.dia, sentido * (est.tipo === "semana" ? 7 : 1));
    trilha = []; desenhar();
  }
  function abrir(){
    if(raiz) raiz.remove();
    var tipos = [["dia","Dia"],["semana","Semana"],["mes","Mês"],["ano","Ano"]].map(function(t){
      var b = h("button", {type:"button", className:"tecla", textContent:t[1], "data-tipo":t[0], "aria-pressed":"false"});
      b.addEventListener("click", function(){ est.tipo = t[0]; trilha = []; desenhar(); }); return b; });
    var ant = h("button", {type:"button", className:"tecla", textContent:"‹", "aria-label":"Período anterior"}), prox = h("button", {type:"button", className:"tecla", textContent:"›", "aria-label":"Próximo período"});
    ant.addEventListener("click", function(){ andar(-1); }); prox.addEventListener("click", function(){ andar(1); });
    var fechar = h("button", {type:"button", className:"tecla", textContent:"Fechar"});
    raiz = h("div", {id:"painel", role:"dialog", "aria-label":"Painel de acompanhamento", style:"position:fixed;inset:0;z-index:9998;background:var(--papel);overflow:auto"}, [
      h("div", {style:"max-width:1100px;margin:0 auto;padding:16px"}, [
        h("div", {style:"display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:12px"}, [
          h("h2", {textContent:"Painel", style:"margin:0;font-family:var(--mono);font-size:14px;letter-spacing:.04em;text-transform:uppercase"}),
          h("div", {style:"display:flex;gap:4px;flex-wrap:wrap"}, tipos),
          h("div", {style:"display:flex;gap:6px;align-items:center"}, [ant, h("strong", {"data-rot":"1", style:"min-width:120px;text-align:center"}), prox]), fechar]),
        h("div", {"data-corpo":"1"})])]);
    function sair(){ raiz.remove(); raiz = null; dica(null); document.removeEventListener("keydown", esc); }
    function esc(e){ if(e.key === "Escape") sair(); }
    fechar.addEventListener("click", sair); document.addEventListener("keydown", esc);
    document.body.append(raiz);
    est.mes = null; trilha = [];
    desenhar();
  }
  document.head.append(h("style", {textContent:".pnLinha{display:grid;grid-template-columns:minmax(90px,1.2fr) 2fr auto}" +
    "@media (max-width:600px){.pnLinha{grid-template-columns:1fr auto}.pnLinha .pnBar{grid-column:1/-1;order:3}}"}));
  var botao = h("button", {className:"tecla", id:"fPainel", type:"button", textContent:"Painel", title:"Acompanhamento: dia, semana, mês e 12 meses, por grupo, categoria e subcategoria"});
  botao.addEventListener("click", abrir);
  // A central e o painel tradicional usam exatamente a mesma definição de período e gasto.
  window.lastroPainel={
    resumo:function(tipo){
      var anterior={doc:doc,reais:reais,est:est};
      try{
        doc=app.dados();reais=doc.meses.filter(function(m){return m.tipo!=="cenario";});
        est={tipo:tipo,mes:reais.filter(function(m){return m.id===doc.ativo;})[0]||reais.filter(function(m){return norm(m.nome)===norm(MESES[new Date().getMonth()]);}).pop()||reais[reais.length-1],dia:hoje()};
        var p=periodo(), totais={};p.itens.forEach(function(it){var id=it.cat||"__sem";totais[id]=(totais[id]||0)+(it.valor||0);});
        return {rotulo:p.rotulo,gasto:soma(p.itens),entradas:p.entradas,categorias:totais};
      }finally{doc=anterior.doc;reais=anterior.reais;est=anterior.est;}
    },
    abrirCategoria:function(tipo,cid){
      est.tipo=tipo;est.dia=hoje();abrir();
      var c=cat(cid);if(c){var top=c.pai?cat(c.pai):c;trilha=top?[top.grupo||null,top.id]:[];desenhar();}
    }
  };
  function colocar(){ var f = document.getElementById("ferramentas"); if(f && !botao.parentNode) f.insertBefore(botao, f.firstChild); }
  colocar();
  var antes = app.aoGravar;
  app.aoGravar = function(){ if(antes) antes.apply(this, arguments); colocar(); if(raiz) desenhar(); };
})();
