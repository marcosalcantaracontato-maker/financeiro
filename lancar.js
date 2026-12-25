/* Coloca lançamentos (vindos do WhatsApp ou aceitos em "A conferir") nos dados do orçamento, no mesmo formato
   que o app usa. Usado pelo robô (Node) e pelo site. Cada lançamento leva em det.ref (campo que o app guarda e não
   mostra) a referência da mensagem, que é como o robô sabe, depois de uma queda, se ela já entrou, e o que "desfaz"
   tira; e em det.data a data do lançamento (it.data, senão a data padrão recebida). Lançamentos antigos têm a
   referência em det.obs: continuam valendo para o desfazer. */
(function(raiz){
  "use strict";
  var MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  var NATUREZAS = ["despesa","objetivo","obrigacao","projeto","atividade"];
  function norm(s){ return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase(); }
  function dataOk(s){ return /^\d{4}-\d{2}-\d{2}$/.test(s || ""); }
  function vazio(it){ return !it.nome && !Number(it.valor) && !it.cat && !it.status; }
  function idNovo(p){ return p + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7); }

  /* nome canônico do mês ("novembro" → "Novembro"); "" se não for nome de mês */
  function nomeMes(s){ var n = norm(s); for(var i = 0; i < 12; i++) if(norm(MESES[i]) === n) return MESES[i]; return ""; }

  var PASSO = {diario:[1,"d"], semanal:[7,"d"], quinzenal:[14,"d"], mensal:[1,"m"], bimestral:[2,"m"], trimestral:[3,"m"], semestral:[6,"m"], anual:[12,"m"]};
  function iso(d){ return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  /* mesmas contas do app (somarPeriodo / vencNoMesSeguinte) */
  function somarPeriodo(s, freq){
    var p = PASSO[freq], a = s.split("-").map(Number);
    if(p[1] === "d") return iso(new Date(a[0], a[1] - 1, a[2] + p[0]));
    var alvo = new Date(a[0], a[1] - 1 + p[0], 1), ult = new Date(alvo.getFullYear(), alvo.getMonth() + 1, 0).getDate();
    return iso(new Date(alvo.getFullYear(), alvo.getMonth(), Math.min(a[2], ult)));
  }
  function vencNoMesSeguinte(s, freq){
    var a = s.split("-").map(Number), inicio = iso(new Date(a[0], a[1], 1)), d = somarPeriodo(s, freq), g = 0;
    while(d < inicio && g++ < 400) d = somarPeriodo(d, freq);
    return d;
  }
  function statusConta(doc){ var s = doc.status.filter(function(x){ return (x.modo || "conta") === "conta"; })[0]; return s ? s.id : null; }
  function recorrente(it){ return !!(it.det && PASSO[it.det.freq]); }

  /* acha o mês real com esse nome: o último (ou, com "depois", o primeiro depois desse mês); se não houver,
     aproveita o "Novo mês" vazio ou cria um depois do último mês real, como "Novo mês copiando" do app faz com
     as contas recorrentes: elas vêm do mês real anterior, Pendente e com o vencimento do período seguinte */
  function mesPara(doc, nome, depois){
    var reais = doc.meses.filter(function(m){ return m.tipo !== "cenario"; });
    var achados = reais.filter(function(m){ return norm(m.nome) === norm(nome) && (!depois || doc.meses.indexOf(m) > doc.meses.indexOf(depois)); });
    if(achados.length) return depois ? achados[0] : achados[achados.length - 1];
    var livre = reais.filter(function(m){ return norm(m.nome) === "novo mes" && m.itens.every(vazio); })[0];
    if(livre && !depois){ livre.nome = nome; return livre; }
    var ultimo = reais[reais.length - 1];
    var fixas = ultimo ? ultimo.itens.filter(recorrente).map(function(it){
      var r = {nome:it.nome, valor:it.valor, cat:it.cat, status:statusConta(doc)}, d = {};
      for(var k in it.det) if(k !== "venc" && k !== "obs" && k !== "ref" && k !== "data") d[k] = it.det[k];
      if(it.det.venc) d.venc = vencNoMesSeguinte(it.det.venc, it.det.freq);
      if(it.cx) r.cx = it.cx;
      if(it.dv) r.dv = it.dv;   /* dívida: a parcela do mês novo nasce ligada */
      r.det = d; return r;
    }) : [];
    var novo = {id:idNovo("mes"), nome:nome, tipo:"real", entrada:0, entradas:[{nome:"Entrada", valor:0}],
      baseSaidas: ultimo ? !!ultimo.baseSaidas : false, sobraAnterior: ultimo ? "pendente" : "nao", transferencias:[],
      itens:fixas.concat([{nome:"", valor:0, cat:null, status:null}])};
    doc.meses.splice(ultimo ? doc.meses.indexOf(ultimo) + 1 : 0, 0, novo);
    return novo;
  }
  function proximoNome(nome){ var i = MESES.indexOf(nomeMes(nome)); return MESES[(i + 1) % 12]; }

  /* confere um lançamento contra os dados: devolve a lista de problemas (vazia = ok) */
  function problemas(doc, it){
    var p = [];
    if(!it.nome || !String(it.nome).trim()) p.push("sem nome");
    if(it.destino === "mes" || it.destino === "entrada"){
      if(!nomeMes(it.mes)) p.push("mês inválido");
      if(!(Number(it.valor) > 0)) p.push("sem valor");
    } else if(it.destino !== "vida") p.push("destino inválido");
    if(it.destino === "entrada") return p.concat(extras(doc, it));   /* entrada do mês não tem categoria nem status */
    if(it.cat && !doc.categorias.some(function(c){ return c.id === it.cat; })) p.push("categoria inexistente");
    if(!it.cat) p.push("sem categoria");
    if(!doc.status.some(function(s){ return s.id === it.status; })) p.push("status inexistente");
    return p.concat(extras(doc, it));
  }
  function extras(doc, it){
    var p = [];
    if(it.cx && !(doc.caixinhas || []).some(function(c){ return c.id === it.cx; })) p.push("caixinha inexistente");
    if(it.cx && it.destino === "mes" && (doc.caixinhas || []).some(function(c){ return c.id === it.cx && c.fim; })) p.push("esse sonho já foi realizado; reabra-o antes de guardar mais");
    if(it.dv && !(doc.dividas || []).some(function(x){ return x.id === it.dv; })) p.push("dívida inexistente");
    if(it.parcelas != null && !(Number(it.parcelas) >= 1 && Number(it.parcelas) <= 48)) p.push("parcelas inválidas");
    return p;
  }

  /* devolve as entradas lançadas ([{mes, nome, valor}]), para o desfazer */
  function lancar(doc, itens, ref, dataPadrao){
    var aplicado = [];
    itens.forEach(function(it){
      var det = {ref: ref};
      if(dataOk(it.data) || dataOk(dataPadrao)) det.data = dataOk(it.data) ? it.data : dataPadrao;
      if(it.descricao && String(it.descricao).trim()) det.descricao = String(it.descricao).trim();
      if(dataOk(it.venc)) det.venc = it.venc;
      if(it.destino === "vida"){
        if(NATUREZAS.indexOf(it.natureza) >= 0) det.natureza = it.natureza;
        var v = {id:idNovo("vd"), nome:String(it.nome).trim(), cat:it.cat || null, status:it.status || null, det:det,
          criado:new Date().toISOString().slice(0, 10)};
        if(Number(it.valor) > 0) v.valor = Number(it.valor);
        (doc.vida = doc.vida || []).push(v);
        return;
      }
      var m = mesPara(doc, nomeMes(it.mes));
      var cx = it.cx && (doc.caixinhas || []).some(function(c){ return c.id === it.cx; }) ? it.cx : null;
      var dv = it.destino === "mes" && it.dv && (doc.dividas || []).some(function(x){ return x.id === it.dv; }) ? it.dv : null;   /* pagamento de dívida */
      if(dv) cx = null;   /* dívida OU caixinha, nunca as duas */
      if(it.destino === "entrada"){
        var e = {nome:String(it.nome).trim(), valor:Math.round(Number(it.valor) * 100) / 100};
        if(cx) e.cx = cx;   /* resgate de caixinha */
        /* a linha "Entrada" zerada do mês novo é trocada pela de verdade */
        var i0 = m.entradas.findIndex(function(x){ return !Number(x.valor) && !x.cx && !x.auto; });
        if(i0 >= 0) m.entradas[i0] = e; else m.entradas.push(e);
        m.entrada = m.entradas.reduce(function(s, x){ return s + (Number(x.valor) || 0); }, 0);
        aplicado.push({mes:m.id, nome:e.nome, valor:e.valor, cx:cx});
        return;
      }
      det.natureza = "despesa";
      if(PASSO[it.freq]) det.freq = it.freq;
      /* parcelado: um lançamento por mês, centavos que sobram na 1ª; a partir da 2ª, Pendente */
      var n = Math.max(1, Math.floor(Number(it.parcelas) || 1)), total = Math.round(Number(it.valor) * 100);
      var parte = Math.floor(total / n), nome = String(it.nome).trim();
      for(var p = 0; p < n; p++){
        var novo = {nome: n > 1 ? nome + " (" + (p + 1) + "/" + n + ")" : nome, valor:(p === 0 ? total - parte * (n - 1) : parte) / 100,
          cat:it.cat || null, status: p === 0 ? (it.status || null) : statusConta(doc), det:JSON.parse(JSON.stringify(det))};
        if(p > 0){ delete novo.det.venc; delete novo.det.data; }
        if(cx) novo.cx = cx;
        if(dv) novo.dv = dv;
        var k = m.itens.length;
        while(k > 0 && vazio(m.itens[k - 1])) k--;   /* entra antes das linhas em branco do fim */
        m.itens.splice(k, 0, novo);
        if(p < n - 1) m = mesPara(doc, proximoNome(m.nome), m);
      }
    });
    return aplicado;
  }
  /* tira o que a mensagem "ref" lançou: itens e vida pela ref em det.obs; entradas (que não guardam ref) pela
     lista [{mes:id, nome, valor}] registrada quando foram lançadas. Devolve quantos saíram. */
  function desfazer(doc, ref, entradas){
    var n = 0;
    function tem(x){ return x && x.det && (x.det.ref === ref || x.det.obs === ref); }
    doc.meses.forEach(function(m){
      var antes = m.itens.length;
      m.itens = m.itens.filter(function(it){ return !tem(it); });
      n += antes - m.itens.length;
      if(!m.itens.length) m.itens.push({nome:"", valor:0, cat:null, status:null});
    });
    if(doc.vida){ var a = doc.vida.length; doc.vida = doc.vida.filter(function(v){ return !tem(v); }); n += a - doc.vida.length; }
    (entradas || []).forEach(function(e){
      var m = doc.meses.find(function(x){ return x.id === e.mes; }); if(!m) return;
      var k = m.entradas.findIndex(function(x){ return x.nome === e.nome && x.valor === e.valor && (x.cx || null) === (e.cx || null) && !x.auto; });
      if(k < 0) return;
      m.entradas.splice(k, 1); n++;
      if(!m.entradas.length) m.entradas.push({nome:"Entrada", valor:0});
      m.entrada = m.entradas.reduce(function(s, x){ return s + (Number(x.valor) || 0); }, 0);
    });
    return n;
  }
  function jaLancado(doc, ref){ return JSON.stringify(doc).indexOf(JSON.stringify(ref).slice(1, -1)) >= 0; }

  var api = {lancar:lancar, desfazer:desfazer, problemas:problemas, jaLancado:jaLancado, vazio:vazio, nomeMes:nomeMes, mesPara:mesPara,
    proximoNome:proximoNome, statusConta:statusConta, MESES:MESES, NATUREZAS:NATUREZAS, FREQS:Object.keys(PASSO)};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.lancamentos = api;
})(this);
