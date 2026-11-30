/* Contas compartilhadas entre o site (painel) e o robô: simulação de renda × reserva e recorrentes esquecidos.
   Gasto = o que conta na sobra do app (sem Adiado/Cancelado). Saldo das caixinhas = a fórmula do app
   (inicial + guardado − resgatado + transferido, incluindo o guardado a pagar). */
(function(raiz){
  "use strict";
  var MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  function norm(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\(\d+\/\d+\)/g, "").replace(/\s+/g, " ").trim().toLowerCase(); }
  function modo(doc, it){ var s = doc.status.filter(function(x){ return x.id === it.status; })[0]; return s && s.modo ? s.modo : "conta"; }
  function reais(doc){ return doc.meses.filter(function(m){ return m.tipo !== "cenario"; }); }
  function gastoDoMes(doc, m){ return m.itens.reduce(function(s, it){ return (it.nome || it.valor) && ["fora", "adiado"].indexOf(modo(doc, it)) < 0 ? s + (it.valor || 0) : s; }, 0); }
  /* média dos últimos n meses reais fechados (antes do mês do calendário; se não houver, os que existem) com gasto */
  function mediaGasto(doc, n, agora){
    var atual = norm(MESES[(agora || new Date()).getMonth()]), l = reais(doc), i = -1;
    l.forEach(function(m, k){ if(norm(m.nome) === atual) i = k; });
    var base = (i > 0 ? l.slice(0, i) : l).map(function(m){ return gastoDoMes(doc, m); }).filter(function(v){ return v > 0; }).slice(-(n || 3));
    return base.length ? base.reduce(function(a, b){ return a + b; }, 0) / base.length : 0;
  }
  function saldoCx(doc, cx){
    var t = cx.inicial || 0, ids = [cx.id].concat((doc.caixinhas || []).filter(function(c){ return c.pai === cx.id; }).map(function(c){ t += c.inicial || 0; return c.id; }));
    reais(doc).forEach(function(m){
      m.itens.forEach(function(it){ if(ids.indexOf(it.cx) >= 0 && ["pago", "conta"].indexOf(modo(doc, it)) >= 0) t += it.valor || 0; });
      (m.entradas || []).forEach(function(e){ if(ids.indexOf(e.cx) >= 0) t -= e.valor || 0; });
      (m.transferencias || []).forEach(function(x){ if(ids.indexOf(x.para) >= 0) t += x.valor; if(ids.indexOf(x.de) >= 0) t -= x.valor; });
    });
    return t;
  }
  /* reserva: caixinhas principais escolhidas (ids) ou todas */
  function reserva(doc, ids){ return (doc.caixinhas || []).filter(function(c){ return !c.pai && (!ids || !ids.length || ids.indexOf(c.id) >= 0); }).reduce(function(s, c){ return s + saldoCx(doc, c); }, 0); }
  /* {renda, gasto (0 = média), reservaIds, inicio (nome do mês; "" = o próximo)} → {renda, gasto, reserva, deficit, meses, ate} */
  function simular(doc, o, agora){
    var g = o.gasto > 0 ? o.gasto : mediaGasto(doc, 3, agora), r = reserva(doc, o.reservaIds), d = g - (o.renda || 0);
    var ini = MESES.indexOf(o.inicio) >= 0 ? MESES.indexOf(o.inicio) : ((agora || new Date()).getMonth() + 1) % 12;
    var meses = d > 0.005 ? Math.floor(r / d) : Infinity;
    return {renda:o.renda || 0, gasto:g, reserva:r, deficit:d, meses:meses, inicio:MESES[ini], ate: isFinite(meses) ? MESES[(ini + Math.max(0, meses - 1)) % 12] : ""};
  }
  /* contas recorrentes do mês real anterior que ainda não aparecem no mês m */
  function recorrentesFaltando(doc, m){
    var l = reais(doc), i = l.indexOf(m), ant = i > 0 ? l[i - 1] : null;
    if(!ant) return [];
    var tem = {}; m.itens.forEach(function(it){ tem[norm(it.nome)] = 1; });
    return ant.itens.filter(function(it){ return it.det && ["diario", "semanal", "quinzenal", "mensal"].indexOf(it.det.freq) >= 0 && it.nome && !tem[norm(it.nome)]; })
      .map(function(it){ return {nome:it.nome, valor:it.valor || 0, freq:it.det.freq}; });
  }
  var api = {mediaGasto:mediaGasto, reserva:reserva, simular:simular, recorrentesFaltando:recorrentesFaltando, gastoDoMes:gastoDoMes, MESES:MESES};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.analise = api;
})(this);
