// Dívidas pelo WhatsApp (sem Claude): pagar via lançamento com dv, criar, aumentar, editar, excluir com confirmação, consultar
import assert from "assert";
import * as V from "../whatsapp/conversa.mjs";
import * as Y from "../whatsapp/dividas.mjs";
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}];
const novo = () => ({status: st, grupos: [], vida: [], caixinhas: [{id:"cv", nome:"Viagem", hex:"#E4B93F", meta:0, prazo:"", inicial:0, pai:null, grupo:null}],
  categorias: [{id:"k", nome:"Casa", grupo:null, pai:null}, {id:"q", nome:"Quitação de Dívidas", grupo:null, pai:"k"}],
  dividas: [{id:"dn", nome:"Nubank", hex:"#C0584A", valor:7000, prazo:"", criada:"2026-11-01T00:00:00.000Z", aumentos:[]}],
  meses: [{id:"m1", nome:"Novembro", tipo:"real", entrada:5000, entradas:[{nome:"Salário", valor:5000}], sobraAnterior:"nao", transferencias:[], itens:[{nome:"", valor:0, cat:null, status:null}]}]});
const nov = new Date("2026-11-29T15:00:00-03:00");
const it = o => ({destino:"mes", nome:"", valor:0, mes:"Novembro", cat:"", status:"c", venc:"", natureza:"", descricao:"", parcelas:1, freq:"", cx:"", dv:"", data:"", ...o});
const ctx = (d, extra = {}) => ({doc: d, agora: nov, ref: "WhatsApp · ref D1", linhas: V.linhas(d, nov), robo: {lancados: 0, conferir: 0}, ...extra});
const op = o => ({op:"", dv:"", nome:"", valor:-1, prazo:"", mes:"", busca:"", ...o});

// 1. pagar = lançar com dv: categoria Quitação de Dívidas, item ligado, confirmação mostra a dívida
let d = novo(), r = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Pagamento Nubank", valor:500, dv:"dn"})]}, d, ctx(d));
assert(r.mudou, r.resposta);
const pg = d.meses[0].itens.find(i => i.dv === "dn");
assert.deepStrictEqual([pg.valor, pg.cat, pg.cx], [500, "q", undefined]);
assert(/💳 Nubank/.test(r.resposta) && /falta R\$ 6\.500,00 de R\$ 7\.000,00/.test(r.resposta), r.resposta);
// dv e cx juntos: fica só a dívida; dv inexistente = problema (vai para a dúvida)
d = novo(); V.executar({acao:"lancar", certeza:true, itens:[it({nome:"X", valor:10, dv:"dn", cx:"cv", cat:"q"})]}, d, ctx(d));
assert.deepStrictEqual([d.meses[0].itens.find(i => i.nome === "X").dv, d.meses[0].itens.find(i => i.nome === "X").cx], ["dn", undefined]);
d = novo(); r = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Y", valor:10, dv:"zz", cat:"q"})]}, d, ctx(d));
assert(!r.mudou && /dívida inexistente/.test(r.resposta), r.resposta);

// 2. criar, aumentar (no mês atual, sem mexer em itens), editar, consultar
d = novo();
r = V.executar({acao:"divida", dividas:[op({op:"criar", nome:"Henrique", valor:1000, prazo:"2027-03"})]}, d, ctx(d));
assert(r.mudou && /Henrique/.test(r.resposta), r.resposta);
const he = d.dividas.find(x => x.nome === "Henrique");
assert(he && he.valor === 1000 && he.prazo === "2027-03" && he.criada && he.aumentos.length === 0);
r = V.executar({acao:"divida", dividas:[op({op:"criar", nome:"henrique", valor:5})]}, d, ctx(d));
assert(!r.mudou && /Já existe/.test(r.resposta));
const itensAntes = JSON.stringify(d.meses[0].itens);
r = V.executar({acao:"divida", dividas:[op({op:"aumentar", dv:"dn", valor:1000})]}, d, ctx(d));
assert(r.mudou && /8\.000,00/.test(r.resposta), r.resposta);
assert.deepStrictEqual(d.dividas[0].aumentos, [{mes:"m1", valor:1000}]);
assert.strictEqual(JSON.stringify(d.meses[0].itens), itensAntes);            // aumento não vira gasto
r = V.executar({acao:"divida", dividas:[op({op:"editar", dv:"dn", nome:"Nubank cartão", valor:7500})]}, d, ctx(d));
assert(r.mudou && d.dividas[0].nome === "Nubank cartão" && d.dividas[0].valor === 7500);
assert(/Nubank cartão/.test(V.atalho("dívidas", ctx(d)).resposta));
assert(/Henrique/.test(V.atalho("minhas dividas", ctx(d)).resposta));
assert(/dn \| Nubank cartão/.test(Y.lista(d)));

// 3. excluir pede confirmação; "sim" exclui e solta os lançamentos
V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Pag", valor:100, dv:"dn"})]}, d, ctx(d, {ref:"WhatsApp · ref D2"}));
r = V.executar({acao:"divida", dividas:[op({op:"excluir", dv:"dn"})]}, d, ctx(d));
assert(!r.mudou && r.confirmar && r.confirmar.tipo === "excluirDv");
const a = V.atalho("sim", {...ctx(d), pergunta:r.confirmar});
r = V.executar(a.acao, d, {...ctx(d), confirmado:a.confirmado});
assert(r.mudou && !d.dividas.some(x => x.id === "dn"));
assert.strictEqual(d.meses[0].itens.find(i => i.nome === "Pag").dv, undefined);

// 4. quitada
d = novo(); d.dividas[0].valor = 100;
V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Quita", valor:100, dv:"dn"})]}, d, ctx(d));
assert(/quitada/i.test(Y.texto(d, d.dividas[0])));

// 5. aumento em outro mês ("subiu 1000 em outubro"): vai para o mês pedido; mês que não existe = aviso
d = novo(); d.meses.unshift({id:"m0", nome:"Outubro", tipo:"real", entrada:0, entradas:[], sobraAnterior:"nao", transferencias:[], itens:[]});
r = V.executar({acao:"divida", dividas:[op({op:"aumentar", dv:"dn", valor:1000, mes:"outubro"})]}, d, ctx(d));
assert(r.mudou && /outubro/i.test(r.resposta), r.resposta);
assert.deepStrictEqual(d.dividas[0].aumentos, [{mes:"m0", valor:1000}]);
r = V.executar({acao:"divida", dividas:[op({op:"aumentar", dv:"dn", valor:50, mes:"março"})]}, d, ctx(d));
assert(!r.mudou && /Março/.test(r.resposta), r.resposta);

// 6. ligar lançamento que já existe (em qualquer mês real, pelo nome) e desligar
d = novo(); d.meses.push({id:"m2", nome:"Dezembro", tipo:"real", entrada:0, entradas:[], sobraAnterior:"nao", transferencias:[], itens:[
  {nome:"Pagamento dívida Henrique (R&A)", valor:1000, cat:"q", status:"p", cx:"cv"}, {nome:"Luz", valor:90, cat:"k", status:"p"}]});
d.meses.push({id:"cn", nome:"Cenário", tipo:"cenario", entrada:0, entradas:[], itens:[{nome:"Pagamento dívida Henrique (R&A)", valor:1000, status:"p"}]});
r = V.executar({acao:"divida", dividas:[op({op:"ligar", dv:"dn", busca:"henrique"})]}, d, ctx(d));
assert(r.mudou && /Pagamento dívida Henrique \(R&A\)/.test(r.resposta) && /Dezembro/.test(r.resposta), r.resposta);
const hen = d.meses[1].itens[0];
assert.deepStrictEqual([hen.dv, hen.cx], ["dn", undefined]);              // ligou e saiu da caixinha
assert.strictEqual(d.meses[2].itens[0].dv, undefined);                    // cenário não é tocado
r = V.executar({acao:"divida", dividas:[op({op:"ligar", dv:"dn", busca:"aluguel"})]}, d, ctx(d));
assert(!r.mudou && /Não achei/.test(r.resposta), r.resposta);
r = V.executar({acao:"divida", dividas:[op({op:"desligar", dv:"dn", busca:"henrique"})]}, d, ctx(d));
assert(r.mudou && hen.dv === undefined, r.resposta);
console.log("dividas (robô): ok");
