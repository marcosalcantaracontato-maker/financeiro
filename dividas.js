/* Dívidas: o que se deve e vai sendo pago aos poucos. Lista própria (doc.dividas), separada das caixinhas.
   Dados: {id, nome, hex, valor, prazo "AAAA-MM"|"", criada ISO, aumentos:[{mes, valor}]}.
   Pagar = item de saída num mês com it.dv (sai da sobra). Aumentar = aumento no mês (não mexe na sobra).
   Total = valor + aumentos; pago/a pagar pelos itens ligados (modo pago/conta), só meses reais. Sem juros. */
(function(raiz){
  "use strict";
  var PAL = ["#C0584A","#D98E3A","#B5527E","#8B6FB5","#7A8B3F","#4FA3A0"];
  function modo(doc, it){ var s = (doc.status || []).filter(function(x){ return x.id === it.status; })[0]; return s && s.modo ? s.modo : "conta"; }
  function mesesReais(doc, ateMesId){
    var l = doc.meses || [], k = -1;
    if(ateMesId) l.forEach(function(m, i){ if(m.id === ateMesId && m.tipo !== "cenario") k = i; });
    return l.filter(function(m, i){ return m.tipo !== "cenario" && (k < 0 || i <= k); });
  }
  function situacao(doc, dv, ateMesId){
    var r = {total:dv.valor || 0, pago:0, aPagar:0, aumentos:0, meses:[]};
    mesesReais(doc, ateMesId).forEach(function(m){
      var x = {m:m, pago:0, aPagar:0, aumento:0};
      (m.itens || []).forEach(function(it){
        if(it.dv !== dv.id) return;
        var md = modo(doc, it);
        if(md === "pago") x.pago += it.valor || 0; else if(md === "conta") x.aPagar += it.valor || 0;
      });
      (dv.aumentos || []).forEach(function(a){ if(a.mes === m.id) x.aumento += a.valor; });
      r.pago += x.pago; r.aPagar += x.aPagar; r.aumentos += x.aumento;
      if(x.pago || x.aPagar || x.aumento) r.meses.push(x);
    });
    r.total += r.aumentos;
    r.falta = r.total - r.pago;
    r.previstoFalta = r.falta - r.aPagar;
    r.estado = r.falta <= 0.005 ? "quitada" : r.previstoFalta <= 0.005 ? "prevista" : "aberta";
    return r;
  }
  /* em aberto (e quitação prevista) em cima, mais novas primeiro; quitadas embaixo, mais novas primeiro */
  function ordenar(doc, lista){
    function novas(a, b){ return String(b.criada).localeCompare(String(a.criada)); }
    var q = [], a = [];
    lista.forEach(function(dv){ (situacao(doc, dv).estado === "quitada" ? q : a).push(dv); });
    return a.sort(novas).concat(q.sort(novas));
  }
  function totalFalta(doc, ateMesId){
    return (doc.dividas || []).reduce(function(t, dv){ var s = situacao(doc, dv, ateMesId); return t + Math.max(0, s.falta); }, 0);
  }
  function limpar(lista, okMes){
    return (Array.isArray(lista) ? lista : []).filter(function(d){ return d && typeof d === "object"; }).map(function(d, i){
      return {id:String(d.id || "dv-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)),
        nome:String(d.nome || "Dívida"), hex:/^#[0-9a-f]{6}$/i.test(String(d.hex)) ? String(d.hex) : PAL[i % PAL.length],
        valor:Math.max(0, Number(d.valor) || 0), prazo:/^\d{4}-\d{2}$/.test(String(d.prazo || "")) ? String(d.prazo) : "",
        criada:typeof d.criada === "string" && d.criada ? d.criada : new Date().toISOString(),
        aumentos:(Array.isArray(d.aumentos) ? d.aumentos : []).filter(function(a){ return a && Number(a.valor) > 0 && okMes(String(a.mes)); })
          .map(function(a){ return {mes:String(a.mes), valor:Number(a.valor)}; })};
    });
  }
  var api = {situacao:situacao, ordenar:ordenar, totalFalta:totalFalta, limpar:limpar, PAL:PAL};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.dividasCalc = api;
})(this);
