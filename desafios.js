/* Desafios: usado pelo site e pelo robô. doc.desafios = [{id, nome, tipo, inicio, meta, alvo, palavra, dias, fim}]
   tipo "sem": "N dias sem gastar com X" — conta sozinho pelos lançamentos (det.data) que caem no grupo/categoria
     "alvo" ou têm "palavra" no nome; cada um recomeça a contagem. tipo "marcar": você marca os dias cumpridos ("dias").
   meta: dias para concluir (0 = sem meta). inicio: AAAA-MM-DD. fim: AAAA-MM-DD quando encerrado (para de contar).
   nao: dias em que você respondeu ao robô que não fez (só para ele não perguntar de novo). */
(function(raiz){
  "use strict";
  function norm(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim(); }
  function dataOk(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || ""); }
  function diasEntre(a, b){ return Math.round((Date.UTC(+b.slice(0, 4), b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), a.slice(5, 7) - 1, +a.slice(8, 10))) / 864e5); }
  function somar(s, n){ var d = new Date(Date.UTC(+s.slice(0, 4), s.slice(5, 7) - 1, +s.slice(8, 10) + n)); return d.toISOString().slice(0, 10); }
  function hojeISO(agora){ var h = agora || new Date(); return h.getFullYear() + "-" + String(h.getMonth() + 1).padStart(2, "0") + "-" + String(h.getDate()).padStart(2, "0"); }
  function cat(doc, id){ return doc.categorias.filter(function(c){ return c.id === id; })[0] || null; }
  function modo(doc, it){ var s = doc.status.filter(function(x){ return x.id === it.status; })[0]; return s && s.modo ? s.modo : "conta"; }
  /* o lançamento quebra o desafio "sem"? (gasto de verdade: não Adiado/Cancelado) */
  function quebra(doc, x, it){
    if(!(it.nome || it.valor) || ["fora", "adiado"].indexOf(modo(doc, it)) >= 0) return false;
    if(x.palavra && norm(it.nome).indexOf(norm(x.palavra)) >= 0) return true;
    if(!x.alvo) return false;
    var c = cat(doc, it.cat); if(!c) return false;
    var p = c.pai ? cat(doc, c.pai) : c;
    return c.id === x.alvo || c.pai === x.alvo || (p && p.grupo === x.alvo);
  }
  function quebras(doc, x, ate){
    var l = [];
    doc.meses.forEach(function(m){ if(m.tipo === "cenario") return; m.itens.forEach(function(it){
      var d = it.det && it.det.data;
      if(dataOk(d) && d >= x.inicio && d <= ate && quebra(doc, x, it)) l.push({data:d, nome:it.nome, valor:it.valor || 0});
    }); });
    return l.sort(function(a, b){ return a.data < b.data ? -1 : 1; });
  }
  /* situação: {atual, recorde, total, progresso (0..1), concluido, hojeFeito, ultimaQuebra} */
  function situacao(doc, x, agora){
    var hoje = hojeISO(agora), ate = x.fim && x.fim < hoje ? x.fim : hoje, r = {atual:0, recorde:0, total:0, hojeFeito:false, ultimaQuebra:null};
    if(x.tipo === "sem"){
      var q = quebras(doc, x, ate), marco = x.inicio;
      q.forEach(function(b){ r.recorde = Math.max(r.recorde, diasEntre(marco, b.data)); marco = b.data; });
      r.atual = Math.max(0, diasEntre(marco, ate)); r.recorde = Math.max(r.recorde, r.atual); r.total = r.atual;
      r.ultimaQuebra = q.length ? q[q.length - 1] : null;
    } else {
      var dias = (x.dias || []).filter(function(d){ return d >= x.inicio && d <= ate; }).sort();
      r.total = dias.length; r.hojeFeito = dias.indexOf(hoje) >= 0;
      var seq = 0, ant = null;
      dias.forEach(function(d){ seq = ant && diasEntre(ant, d) === 1 ? seq + 1 : 1; r.recorde = Math.max(r.recorde, seq); ant = d; });
      r.atual = ant && diasEntre(ant, ate) <= 1 ? seq : 0;   /* sequência viva: termina hoje ou ontem */
    }
    var alvo = x.tipo === "sem" ? r.atual : r.total;
    r.progresso = x.meta > 0 ? Math.min(1, alvo / x.meta) : 0;
    r.concluido = x.meta > 0 && alvo >= x.meta;
    return r;
  }
  function descricao(doc, x){
    if(x.tipo === "marcar") return "marcar os dias";
    var g = doc.grupos.filter(function(y){ return y.id === x.alvo; })[0], c = cat(doc, x.alvo);
    var o = g ? g.nome : c ? c.nome : "";
    return "sem gastar com " + [o, x.palavra ? "“" + x.palavra + "”" : ""].filter(Boolean).join(" ou ");
  }
  function limpar(lista, okAlvo){
    if(!Array.isArray(lista)) return null;
    var l = lista.filter(function(x){ return x && String(x.nome || "").trim() && (x.tipo === "sem" || x.tipo === "marcar") && dataOk(x.inicio); }).map(function(x){
      var r = {id:String(x.id || ("df-" + Math.random().toString(36).slice(2, 9))), nome:String(x.nome).trim(), tipo:x.tipo, inicio:x.inicio, meta:Math.max(0, Math.floor(Number(x.meta) || 0))};
      if(x.tipo === "sem"){ r.alvo = okAlvo(x.alvo) ? String(x.alvo) : ""; r.palavra = String(x.palavra || "").trim(); }
      else {
        r.dias = (Array.isArray(x.dias) ? x.dias : []).filter(dataOk).filter(function(d, i, a){ return a.indexOf(d) === i; }).sort();
        var nao = (Array.isArray(x.nao) ? x.nao : []).filter(dataOk).filter(function(d, i, a){ return a.indexOf(d) === i && r.dias.indexOf(d) < 0; }).sort();
        if(nao.length) r.nao = nao.slice(-60);
      }
      if(dataOk(x.fim)) r.fim = x.fim;
      return r;
    }).filter(function(x){ return x.tipo === "marcar" || x.alvo || x.palavra; });
    return l.length ? l : null;
  }
  function novoId(){ return "df-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  /* desafios "sem" que este lançamento quebra (para avisar na confirmação) */
  function quebrados(doc, it){ return (doc.desafios || []).filter(function(x){ return x.tipo === "sem" && !x.fim && quebra(doc, x, it); }); }
  function marcar(x, data, sim){
    x.dias = x.dias || [];
    if(sim && x.nao){ x.nao = x.nao.filter(function(d){ return d !== data; }); if(!x.nao.length) delete x.nao; }
    var i = x.dias.indexOf(data);
    if(sim && i < 0){ x.dias.push(data); x.dias.sort(); return true; }
    if(!sim && i >= 0){ x.dias.splice(i, 1); return true; }
    return false;
  }
  /* dias sem resposta dos desafios de marcar: dos últimos 7 até ontem, nem marcados nem respondidos "não" */
  function semResposta(doc, agora){
    var hoje = hojeISO(agora), out = [];
    (doc.desafios || []).filter(function(x){ return x.tipo === "marcar" && !x.fim; }).forEach(function(x){
      for(var k = 7; k >= 1; k--){
        var d = somar(hoje, -k);
        if(d >= x.inicio && (x.dias || []).indexOf(d) < 0 && (x.nao || []).indexOf(d) < 0) out.push({id:x.id, nome:x.nome, dia:d});
      }
    });
    return out.sort(function(a, b){ return a.dia < b.dia ? -1 : a.dia > b.dia ? 1 : 0; });
  }
  function responderDia(x, dia, fez){
    if(fez) return marcar(x, dia, true);
    x.nao = x.nao || []; if(x.nao.indexOf(dia) < 0){ x.nao.push(dia); x.nao.sort(); return true; } return false;
  }
  var api = {semResposta:semResposta, responderDia:responderDia, situacao:situacao, descricao:descricao, limpar:limpar, novoId:novoId, quebrados:quebrados, marcar:marcar, hojeISO:hojeISO, somar:somar, diasEntre:diasEntre};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.desafiosCalc = api;
})(this);
