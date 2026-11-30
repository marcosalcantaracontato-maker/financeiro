/* Merge de 3 vias dos dados do orçamento: base (última versão sincronizada), local (este aparelho), remoto (banco).
   Regra geral: o que só um lado mudou, vale; o que os dois mudaram em campos diferentes, junta; o mesmo campo
   simples mudado nos dois lados fica com o valor deste aparelho (a versão anterior continua no histórico do banco).
   - listas com "id" (meses, grupos, categorias, status, caixinhas, vida): junta elemento a elemento pelo id;
   - listas sem id (itens e entradas de um mês): multiconjunto — quantidade final = local + remoto − base,
     então uma linha editada nos dois lados aparece duas vezes em vez de sumir. Nada se perde. */
(function(raiz){
  "use strict";
  function canon(x){
    if(Array.isArray(x)) return "[" + x.map(canon).join(",") + "]";
    if(x && typeof x === "object") return "{" + Object.keys(x).sort().map(function(k){ return JSON.stringify(k) + ":" + canon(x[k]); }).join(",") + "}";
    return JSON.stringify(x);
  }
  function igual(a, b){ return canon(a) === canon(b); }
  function ehObj(x){ return !!x && typeof x === "object" && !Array.isArray(x); }
  function temIds(l){ return l.every(function(e){ return ehObj(e) && typeof e.id === "string"; }); }
  var tem = Object.prototype.hasOwnProperty;

  function mesclar(base, a, b){
    if(igual(a, b)) return a;
    if(base !== undefined && igual(base, a)) return b;
    if(base !== undefined && igual(base, b)) return a;
    if(ehObj(a) && ehObj(b)) return objetos(ehObj(base) ? base : {}, a, b);
    if(Array.isArray(a) && Array.isArray(b)){
      var bl = Array.isArray(base) ? base : [];
      return (temIds(a) && temIds(b) && temIds(bl)) ? porId(bl, a, b) : multiconjunto(bl, a, b);
    }
    return a;
  }

  function objetos(base, a, b){
    var r = {}, chaves = Object.keys(a).concat(Object.keys(b).filter(function(k){ return !tem.call(a, k); }));
    chaves.forEach(function(k){
      var nb = tem.call(base, k);
      if(!tem.call(a, k)){ if(!(nb && igual(base[k], b[k]))) r[k] = b[k]; return; }   /* local apagou e remoto não mexeu → fica apagado */
      if(!tem.call(b, k)){ if(!(nb && igual(base[k], a[k]))) r[k] = a[k]; return; }
      r[k] = mesclar(nb ? base[k] : undefined, a[k], b[k]);
    });
    return r;
  }

  /* onde inserir o elemento i da lista l no resultado: logo depois do vizinho anterior, senão antes do seguinte, senão no fim */
  function ancora(l, i, achar, fim){
    var p = i > 0 ? achar(l[i - 1]) : -1;
    if(p >= 0) return p + 1;
    for(var j = i + 1; j < l.length; j++){ p = achar(l[j]); if(p >= 0) return p; }
    return i === 0 ? 0 : fim;
  }
  function mapa(l){ var m = {}; l.forEach(function(e){ m[e.id] = e; }); return m; }
  function porId(base, a, b){
    var mb = mapa(base), ma = mapa(a), mr = mapa(b), r = [];
    b.forEach(function(e){
      if(tem.call(ma, e.id)) r.push(mesclar(tem.call(mb, e.id) ? mb[e.id] : undefined, ma[e.id], e));
      else if(!(tem.call(mb, e.id) && igual(mb[e.id], e))) r.push(e);   /* local apagou um que o remoto mudou: fica */
    });
    a.forEach(function(e, i){
      if(tem.call(mr, e.id)) return;
      if(tem.call(mb, e.id) && igual(mb[e.id], e)) return;               /* remoto apagou e local não mexeu */
      r.splice(ancora(a, i, function(x){ return r.findIndex(function(y){ return y.id === x.id; }); }, r.length), 0, e);
    });
    return r;
  }

  function multiconjunto(base, a, b){
    var conta = {};
    function somar(l, s){ l.forEach(function(e){ var k = canon(e); conta[k] = (conta[k] || 0) + s; }); }
    somar(a, 1); somar(b, 1); somar(base, -1);
    var out = [];
    a.forEach(function(e){ var k = canon(e); if(conta[k] > 0){ conta[k]--; out.push({k:k, v:e}); } });
    b.forEach(function(e, j){
      var k = canon(e); if(!(conta[k] > 0)) return;
      conta[k]--;
      out.splice(ancora(b, j, function(x){ var kx = canon(x); for(var i = out.length - 1; i >= 0; i--) if(out[i].k === kx) return i; return -1; }, out.length), 0, {k:k, v:e});
    });
    return out.map(function(o){ return o.v; });
  }

  mesclar.igual = igual;
  if(typeof module === "object" && module.exports) module.exports = mesclar;
  else raiz.mesclar = mesclar;
})(this);
