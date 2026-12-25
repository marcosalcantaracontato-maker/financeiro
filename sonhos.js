/* Sonhos e Investimentos: o que se guarda para comprar (sonho, com preço, seção de prazo e fim "comprei") e o que se
   guarda para ficar (investimento). Por baixo é a caixinha de sempre (doc.caixinhas, item.cx, entrada.cx,
   transferências), com três campos a mais: tipo "sonho"|"investimento", horizonte "curto"|"medio"|"longo"|"" e
   fim {data, valor, mes, resgate, pendentes} quando o sonho foi realizado. Usado pelo site e pelo robô. */
(function(raiz){
  "use strict";
  var HORIZONTES = ["curto", "medio", "longo"];
  function modo(doc, it){ var s = (doc.status || []).filter(function(x){ return x.id === it.status; })[0]; return s && s.modo ? s.modo : "conta"; }
  function statusDe(doc, md){ var s = (doc.status || []).filter(function(x){ return (x.modo || "conta") === md; })[0]; return s ? s.id : null; }
  function reais(doc){ return (doc.meses || []).filter(function(m){ return m.tipo !== "cenario"; }); }
  function subs(doc, cx){ return (doc.caixinhas || []).filter(function(c){ return c.pai === cx.id; }); }
  function num(v){ return typeof v === "number" && isFinite(v) && v >= 0; }
  function centavos(v){ return Math.round(v * 100) / 100; }
  function vazio(it){ return !it.nome && !Number(it.valor) && !it.cat && !it.status; }

  /* os campos novos de uma caixinha, já validados (o resto continua com o cxLimpa do site) */
  function campos(c){
    var r = {tipo: c && c.tipo === "investimento" ? "investimento" : "sonho", horizonte: c && HORIZONTES.indexOf(c.horizonte) > -1 ? c.horizonte : ""};
    var f = c && c.fim;
    if(f && typeof f === "object" && /^\d{4}-\d{2}-\d{2}$/.test(String(f.data)) && num(f.valor) && typeof f.mes === "string" && f.mes){
      r.fim = {data:f.data, valor:f.valor, mes:f.mes, resgate: num(f.resgate) ? f.resgate : 0,
        pendentes:(Array.isArray(f.pendentes) ? f.pendentes : []).filter(function(p){ return p && typeof p.mes === "string" && typeof p.nome === "string" && num(p.valor); })
          .map(function(p){ return {mes:p.mes, nome:p.nome, valor:p.valor, status: p.status == null ? null : String(p.status)}; })};
    }
    return r;
  }
  function tipoDe(doc, cx){
    var mae = cx.pai ? (doc.caixinhas || []).filter(function(c){ return c.id === cx.pai; })[0] : null;
    return campos(mae || cx).tipo;
  }
  /* seção do sonho: com prazo, pela distância em meses (vencido = curto); sem prazo, a escolhida; sem nada, "sem" */
  function secao(cx, hoje){
    if(/^\d{4}-\d{2}$/.test(String(cx.prazo || "")) && /^\d{4}-\d{2}/.test(String(hoje || ""))){
      var n = (Number(cx.prazo.slice(0, 4)) - Number(hoje.slice(0, 4))) * 12 + Number(cx.prazo.slice(5, 7)) - Number(hoje.slice(5, 7));
      return n <= 3 ? "curto" : n <= 12 ? "medio" : "longo";
    }
    return campos(cx).horizonte || "sem";
  }
  function proprio(doc, cx){
    var s = {efetivo: Number(cx.inicial) || 0, aGuardar: 0};
    reais(doc).forEach(function(m){
      (m.itens || []).forEach(function(it){
        if(it.cx !== cx.id) return;
        var md = modo(doc, it);
        if(md === "pago") s.efetivo += it.valor || 0; else if(md === "conta") s.aGuardar += it.valor || 0;
      });
      (m.entradas || []).forEach(function(e){ if(e.cx === cx.id) s.efetivo -= e.valor || 0; });
      (m.transferencias || []).forEach(function(t){ if(t.para === cx.id) s.efetivo += t.valor; if(t.de === cx.id) s.efetivo -= t.valor; });
    });
    return s;
  }
  /* guardado de fato e ainda a guardar, somando todos os meses reais (a mãe soma as subs) */
  function saldo(doc, cx){
    var s = proprio(doc, cx);
    subs(doc, cx).forEach(function(sb){ var q = proprio(doc, sb); s.efetivo += q.efetivo; s.aGuardar += q.aGuardar; });
    return {efetivo: centavos(s.efetivo), aGuardar: centavos(s.aGuardar)};
  }
  function grupos(doc, hoje){
    var g = {curto:[], medio:[], longo:[], sem:[], realizados:[], investimentos:[]};
    (doc.caixinhas || []).forEach(function(cx){
      if(cx.pai) return;
      var c = campos(cx);
      if(c.tipo === "investimento") g.investimentos.push(cx);
      else if(c.fim) g.realizados.push(cx);
      else g[secao(cx, hoje)].push(cx);
    });
    return g;
  }

  function comprar(doc, cx, o){
    var m = reais(doc).filter(function(x){ return x.id === o.mesId; })[0];
    if(tipoDe(doc, cx) !== "sonho") return {ok:false, erro:"só um sonho pode ser marcado como comprado"};
    if(cx.pai || subs(doc, cx).length) return {ok:false, erro:"sonho com subcaixinhas: junte as subs antes de marcar como comprado"};
    if(campos(cx).fim) return {ok:false, erro:"esse sonho já foi realizado"};
    if(!m) return {ok:false, erro:"escolha um mês real"};
    if(!(Number(o.valor) > 0)) return {ok:false, erro:"informe o valor pago"};
    if(!/^\d{4}-\d{2}-\d{2}$/.test(String(o.data))) return {ok:false, erro:"falta a data da compra"};
    var s = saldo(doc, cx), fora = statusDe(doc, "fora"), pend = [];
    reais(doc).forEach(function(x){
      (x.itens || []).forEach(function(it){
        if(it.cx !== cx.id || modo(doc, it) !== "conta") return;
        pend.push({mes:x.id, nome:it.nome, valor:it.valor || 0, status: it.status == null ? null : it.status});
        it.status = fora;
      });
    });
    var resgate = Math.max(0, s.efetivo);
    if(resgate > 0){
      m.entradas = m.entradas || [];
      m.entradas.push({nome:"Sonho realizado: " + cx.nome, valor:resgate, cx:cx.id});
      m.entrada = centavos(m.entradas.reduce(function(t, e){ return t + (Number(e.valor) || 0); }, 0));
    }
    var det = {ref:"comprei:" + cx.id, data:o.data, natureza:"despesa"};
    var k = m.itens.length;
    while(k > 0 && vazio(m.itens[k - 1])) k--;
    m.itens.splice(k, 0, {nome:cx.nome, valor:centavos(Number(o.valor)), cat:o.cat || null, status:statusDe(doc, "pago"), det:det});
    cx.fim = {data:det.data, valor:centavos(Number(o.valor)), mes:m.id, resgate:resgate, pendentes:pend};
    return {ok:true, resgate:resgate};
  }
  function reabrir(doc, cx){
    var f = campos(cx).fim;
    if(!f) return {ok:false, erro:"esse sonho não está realizado"};
    var m = (doc.meses || []).filter(function(x){ return x.id === f.mes; })[0], aviso = "";
    if(m){
      m.itens = (m.itens || []).filter(function(it){ return !(it.det && it.det.ref === "comprei:" + cx.id); });
      if(!m.itens.length) m.itens.push({nome:"", valor:0, cat:null, status:null});
      var k = -1;
      /* a entrada do resgate é achada pela ligação e pelo valor (o sonho pode ter sido renomeado depois) */
      (m.entradas || []).forEach(function(e, i){ if(k < 0 && f.resgate > 0 && e.cx === cx.id && e.valor === f.resgate) k = i; });
      if(k < 0 && f.resgate > 0) aviso = "A entrada de " + f.resgate.toFixed(2).replace(".", ",") + " do que estava guardado não foi encontrada em " + (m.nome || "seu mês") + " (foi alterada ou removida): confira as entradas desse mês.";
      if(k > -1){
        m.entradas.splice(k, 1);
        if(!m.entradas.length) m.entradas.push({nome:"Entrada", valor:0});
        m.entrada = centavos(m.entradas.reduce(function(t, e){ return t + (Number(e.valor) || 0); }, 0));
      }
    } else if(f.resgate > 0) aviso = "O mês da compra não existe mais: a entrada do que estava guardado não pôde ser desfeita.";
    f.pendentes.forEach(function(p){
      var x = (doc.meses || []).filter(function(y){ return y.id === p.mes; })[0];
      var it = x && (x.itens || []).filter(function(i){ return i.cx === cx.id && i.nome === p.nome && (i.valor || 0) === p.valor && modo(doc, i) === "fora"; })[0];
      if(it) it.status = p.status;
    });
    delete cx.fim;
    return aviso ? {ok:true, aviso:aviso} : {ok:true};
  }

  var api = {campos:campos, tipoDe:tipoDe, secao:secao, saldo:saldo, grupos:grupos, comprar:comprar, reabrir:reabrir, HORIZONTES:HORIZONTES};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.sonhosCalc = api;
})(this);
