/* Coloca lançamentos (vindos do WhatsApp ou aceitos em "A conferir") nos dados do orçamento, no mesmo formato
   que o app usa. Usado pelo robô (Node) e pelo site. Cada lançamento leva em det.obs a referência da mensagem
   ("ref <id>"), que é como o robô sabe, depois de uma queda, se a mensagem já entrou. */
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

  /* acha o mês real com esse nome (o último, se houver mais de um); se não houver, aproveita o "Novo mês"
     vazio ou cria um novo depois do último mês real, como o botão "novo mês" do app */
  function mesPara(doc, nome){
    var reais = doc.meses.filter(function(m){ return m.tipo !== "cenario"; });
    var achados = reais.filter(function(m){ return norm(m.nome) === norm(nome); });
    if(achados.length) return achados[achados.length - 1];
    var livre = reais.filter(function(m){ return norm(m.nome) === "novo mes" && m.itens.every(vazio); })[0];
    if(livre){ livre.nome = nome; return livre; }
    var ultimo = reais[reais.length - 1];
    var novo = {id:idNovo("mes"), nome:nome, tipo:"real", entrada:0, entradas:[{nome:"Entrada", valor:0}],
      baseSaidas: ultimo ? !!ultimo.baseSaidas : false, sobraAnterior: ultimo ? "pendente" : "nao", transferencias:[],
      itens:[{nome:"", valor:0, cat:null, status:null}]};
    doc.meses.splice(ultimo ? doc.meses.indexOf(ultimo) + 1 : 0, 0, novo);
    return novo;
  }

  /* confere um lançamento contra os dados: devolve a lista de problemas (vazia = ok) */
  function problemas(doc, it){
    var p = [];
    if(!it.nome || !String(it.nome).trim()) p.push("sem nome");
    if(it.destino === "mes" || it.destino === "entrada"){
      if(!nomeMes(it.mes)) p.push("mês inválido");
      if(!(Number(it.valor) > 0)) p.push("sem valor");
    } else if(it.destino !== "vida") p.push("destino inválido");
    if(it.destino === "entrada") return p;   /* entrada do mês não tem categoria nem status */
    if(it.cat && !doc.categorias.some(function(c){ return c.id === it.cat; })) p.push("categoria inexistente");
    if(!it.cat) p.push("sem categoria");
    if(!doc.status.some(function(s){ return s.id === it.status; })) p.push("status inexistente");
    return p;
  }

  /* devolve as entradas lançadas ([{mes, nome, valor}]), para o desfazer */
  function lancar(doc, itens, ref){
    var aplicado = [];
    itens.forEach(function(it){
      var det = {obs: ref};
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
      if(it.destino === "entrada"){
        var e = {nome:String(it.nome).trim(), valor:Math.round(Number(it.valor) * 100) / 100};
        /* a linha "Entrada" zerada do mês novo é trocada pela de verdade */
        var i0 = m.entradas.findIndex(function(x){ return !Number(x.valor) && !x.cx && !x.auto; });
        if(i0 >= 0) m.entradas[i0] = e; else m.entradas.push(e);
        m.entrada = m.entradas.reduce(function(s, x){ return s + (Number(x.valor) || 0); }, 0);
        aplicado.push({mes:m.id, nome:e.nome, valor:e.valor});
        return;
      }
      det.natureza = "despesa";
      var novo = {nome:String(it.nome).trim(), valor:Math.round(Number(it.valor) * 100) / 100, cat:it.cat || null, status:it.status || null, det:det};
      var k = m.itens.length;
      while(k > 0 && vazio(m.itens[k - 1])) k--;   /* entra antes das linhas em branco do fim */
      m.itens.splice(k, 0, novo);
    });
    return aplicado;
  }
  /* tira o que a mensagem "ref" lançou: itens e vida pela ref em det.obs; entradas (que não guardam ref) pela
     lista [{mes:id, nome, valor}] registrada quando foram lançadas. Devolve quantos saíram. */
  function desfazer(doc, ref, entradas){
    var n = 0;
    function tem(x){ return x && x.det && x.det.obs === ref; }
    doc.meses.forEach(function(m){
      var antes = m.itens.length;
      m.itens = m.itens.filter(function(it){ return !tem(it); });
      n += antes - m.itens.length;
      if(!m.itens.length) m.itens.push({nome:"", valor:0, cat:null, status:null});
    });
    if(doc.vida){ var a = doc.vida.length; doc.vida = doc.vida.filter(function(v){ return !tem(v); }); n += a - doc.vida.length; }
    (entradas || []).forEach(function(e){
      var m = doc.meses.find(function(x){ return x.id === e.mes; }); if(!m) return;
      var k = m.entradas.findIndex(function(x){ return x.nome === e.nome && x.valor === e.valor && !x.cx && !x.auto; });
      if(k < 0) return;
      m.entradas.splice(k, 1); n++;
      if(!m.entradas.length) m.entradas.push({nome:"Entrada", valor:0});
      m.entrada = m.entradas.reduce(function(s, x){ return s + (Number(x.valor) || 0); }, 0);
    });
    return n;
  }
  function jaLancado(doc, ref){ return JSON.stringify(doc).indexOf(JSON.stringify(ref).slice(1, -1)) >= 0; }

  var api = {lancar:lancar, desfazer:desfazer, problemas:problemas, jaLancado:jaLancado, vazio:vazio, nomeMes:nomeMes, MESES:MESES, NATUREZAS:NATUREZAS};
  if(typeof module === "object" && module.exports) module.exports = api;
  else raiz.lancamentos = api;
})(this);
