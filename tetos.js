/* Tetos de gasto: % da base do mês por grupo, categoria ou subcategoria. Usado pelo site e pelo robô.
   Dados: doc.tetos = {alerta: 80, lista: [{id, alvo, pct}]} — alvo é o id de um grupo ou de uma categoria/subcategoria.
   Base do mês = entradas do mês + sobra trazida do mês anterior; resgates de caixinha (entrada com cx) ficam fora.
   Gasto = o que conta na sobra do app: itens que não estão Adiado/Cancelado (Concluído e Pendente). */
(function(raiz){
  "use strict";
  function modo(doc, it){ var s = doc.status.filter(function(x){ return x.id === it.status; })[0]; return s && s.modo ? s.modo : "conta"; }
  function cat(doc, id){ return doc.categorias.filter(function(c){ return c.id === id; })[0] || null; }
  function grupoDe(doc, c){ if(!c) return null; var p = c.pai ? cat(doc, c.pai) : c; return p ? p.grupo : null; }
  function base(m){ return (m.entradas || []).reduce(function(s, e){ return e.cx ? s : s + (Number(e.valor) || 0); }, 0); }
  /* o item cai no alvo? grupo: pela categoria (ou a mãe dela); categoria: ela ou uma sub dela; sub: ela */
  function cai(doc, it, alvo){
    var c = cat(doc, it.cat); if(!c) return false;
    return c.id === alvo || c.pai === alvo || grupoDe(doc, c) === alvo;
  }
  function gasto(doc, m, alvo){
    return m.itens.reduce(function(s, it){ return (it.nome || it.valor) && ["fora", "adiado"].indexOf(modo(doc, it)) < 0 && cai(doc, it, alvo) ? s + (it.valor || 0) : s; }, 0);
  }
  function nomeAlvo(doc, alvo){
    var g = doc.grupos.filter(function(x){ return x.id === alvo; })[0]; if(g) return g.nome;
    var c = cat(doc, alvo); if(!c) return "";
    var p = c.pai ? cat(doc, c.pai) : null;
    return (p ? p.nome + " › " : "") + c.nome;
  }
  function alerta(doc){ var a = doc.tetos && Number(doc.tetos.alerta); return a > 0 && a < 100 ? a : 80; }
  function lista(doc){ return (doc.tetos && Array.isArray(doc.tetos.lista) ? doc.tetos.lista : []).filter(function(t){ return nomeAlvo(doc, t.alvo); }); }
  /* situação de cada teto no mês m: {id, alvo, nome, pct, teto, gasto, uso (0..), faixa: ok|perto|estourou} */
  function situacao(doc, m){
    var b = base(m), a = alerta(doc) / 100;
    return lista(doc).map(function(t){
      var teto = Math.round(b * t.pct) / 100, g = gasto(doc, m, t.alvo), uso = teto > 0 ? g / teto : (g > 0 ? Infinity : 0);
      return {id:t.id, alvo:t.alvo, nome:nomeAlvo(doc, t.alvo), pct:t.pct, teto:teto, gasto:g, uso:uso, faixa: uso > 1 ? "estourou" : uso >= a ? "perto" : "ok"};
    });
  }
  /* dias que faltam para acabar o mês, se m é o mês do calendário (nome); senão null */
  function diasRestantes(m, agora){
    var MESES = ["janeiro","fevereiro","marco","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
    var h = agora || new Date(), nome = String(m.nome || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
    if(MESES[h.getMonth()] !== nome) return null;
    return new Date(h.getFullYear(), h.getMonth() + 1, 0).getDate() - h.getDate();
  }
  function limpar(x, okAlvo){
    if(!x || typeof x !== "object") return null;
    var vistos = {}, l = (Array.isArray(x.lista) ? x.lista : []).filter(function(t){
      var ok = t && okAlvo(t.alvo) && Number(t.pct) > 0 && Number(t.pct) <= 1000 && !vistos[t.alvo];
      if(ok) vistos[t.alvo] = 1; return ok;
    }).map(function(t){ return {id:String(t.id || ("tt-" + t.alvo)), alvo:String(t.alvo), pct:Math.round(Number(t.pct) * 100) / 100}; });
    var a = Number(x.alerta);
    if(!l.length && !(a > 0 && a < 100 && a !== 80)) return null;
    return {alerta: a > 0 && a < 100 ? a : 80, lista:l};
  }
  function definir(doc, alvo, pct){
    doc.tetos = doc.tetos || {alerta:80, lista:[]};
    var t = doc.tetos.lista.filter(function(x){ return x.alvo === alvo; })[0];
    if(t) t.pct = pct; else doc.tetos.lista.push({id:"tt-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), alvo:alvo, pct:pct});
  }
  function remover(doc, alvo){
    if(!doc.tetos) return false;
    var n = doc.tetos.lista.length;
    doc.tetos.lista = doc.tetos.lista.filter(function(x){ return x.alvo !== alvo; });
    return doc.tetos.lista.length < n;
  }
  var api = {base:base, gasto:gasto, situacao:situacao, alerta:alerta, nomeAlvo:nomeAlvo, diasRestantes:diasRestantes, limpar:limpar, definir:definir, remover:remover, cai:cai};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.tetosCalc = api;
})(this);
