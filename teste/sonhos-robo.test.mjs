// Sonhos e investimentos pelo WhatsApp (sem Claude): criar com tipo e seção, guardar, texto com "a guardar", comprei, atalhos.
import assert from "assert";
import * as V from "../whatsapp/conversa.mjs";
import * as X from "../whatsapp/caixas.mjs";
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const novo = () => ({status: st, grupos: [], vida: [], dividas: [], caixinhas: [],
  categorias: [{id:"k", nome:"Casa", grupo:null, pai:null}, {id:"r", nome:"Reserva de Emergência", grupo:null, pai:null}, {id:"b", nome:"Aquisições e Bens Desejados", grupo:null, pai:null}],
  meses: [{id:"m1", nome:"Dezembro", tipo:"real", entrada:5000, entradas:[{nome:"Salário", valor:5000}], sobraAnterior:"nao", transferencias:[], itens:[{nome:"", valor:0, cat:null, status:null}]}]});
const dez = new Date("2026-12-25T15:00:00-03:00");
const ctx = (d, extra = {}) => ({doc: d, agora: dez, ref: "WhatsApp · ref S1", linhas: V.linhas(d, dez), robo: {lancados: 0, conferir: 0}, ...extra});
const cx = o => ({op:"", cx:"", nome:"", meta:-1, prazo:"", inicial:-1, mae:"", grupo:"", para:"", valor:-1, origem:"", tipo:"", horizonte:"", ...o});
const it = o => ({destino:"mes", nome:"", valor:0, mes:"Dezembro", cat:"", status:"c", venc:"", natureza:"", descricao:"", parcelas:1, freq:"", cx:"", dv:"", data:"", ...o});

// criar: sem tipo = sonho; com seção; investimento
let d = novo(), r = V.executar({acao:"caixinha", caixas:[cx({op:"criar", nome:"Máquina de Lavar", meta:2000, horizonte:"curto"})]}, d, ctx(d));
assert(r.mudou && /Sonho criado: Máquina de Lavar/.test(r.resposta), r.resposta);
const maq = d.caixinhas[0];
assert.deepStrictEqual([maq.tipo, maq.horizonte, maq.meta], ["sonho", "curto", 2000]);
r = V.executar({acao:"caixinha", caixas:[cx({op:"criar", nome:"Independência Financeira", tipo:"investimento"})]}, d, ctx(d));
assert(r.mudou && /Investimento criado: Independência Financeira/.test(r.resposta) && d.caixinhas[1].tipo === "investimento", r.resposta);
// guardar (pago e pendente): o número é o guardado de fato; o pendente aparece à parte
V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Guardar máquina", valor:350, cx:maq.id})]}, d, ctx(d));
V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Guardar máquina depois", valor:200, cx:maq.id, status:"p"})]}, d, ctx(d, {ref:"WhatsApp · ref S2"}));
assert.deepStrictEqual([X.saldo(d, maq), X.aGuardar(d, maq)], [350, 200]);
assert(/Máquina de Lavar █+░+ 18% · R\$ 350,00 de R\$ 2\.000,00 · faltam R\$ 1\.650,00 · \+ R\$ 200,00 a guardar/.test(X.texto(d, maq).replace(/ /g, " ")), X.texto(d, maq));
// atalhos, sem Claude
const at = t => V.atalho(t, ctx(d)).resposta.replace(/ /g, " ");
assert(/Curto prazo/.test(at("sonhos")) && /Máquina de Lavar/.test(at("sonhos")) && !/Independência/.test(at("sonhos")), at("sonhos"));
assert(/Independência Financeira/.test(at("investimentos")) && !/Máquina/.test(at("investimentos")));
assert(/Sonhos/.test(at("caixinhas")) && /Investimentos/.test(at("caixinhas")) && /Máquina/.test(at("caixinhas")) && /Independência/.test(at("caixinhas")));
// editar a seção e o tipo
r = V.executar({acao:"caixinha", caixas:[cx({op:"editar", cx:maq.id, horizonte:"medio"})]}, d, ctx(d));
assert(r.mudou && maq.horizonte === "medio", r.resposta);
// comprei: tira o guardado, lança a compra paga no mês atual, marca o fim; categoria vem do último guardado
r = V.executar({acao:"caixinha", caixas:[cx({op:"comprar", cx:maq.id, valor:1900})]}, d, ctx(d));
assert(r.mudou && /Sonho realizado: Máquina de Lavar/.test(r.resposta) && /1\.900,00/.test(r.resposta), r.resposta);
const m = d.meses[0];
assert(m.entradas.some(e => e.cx === maq.id && e.valor === 350) && m.itens.some(i => i.nome === "Máquina de Lavar" && i.valor === 1900 && i.status === "c" && i.cat === "r"));
assert.deepStrictEqual([maq.fim.valor, maq.fim.resgate, X.saldo(d, maq)], [1900, 350, 0]);
assert(/Realizados/.test(at("sonhos")) && /comprado/i.test(at("sonhos")));
assert(!V.executar({acao:"caixinha", caixas:[cx({op:"comprar", cx:maq.id, valor:10})]}, d, ctx(d)).mudou);   // já realizado
// "comprei" não é um lançamento que o "desfaz" tira: o robô esquece o último lançamento e ensina a reabrir
assert(r === r && V.executar({acao:"caixinha", caixas:[cx({op:"criar", nome:"Cabo", meta:60})]}, d, ctx(d)).mudou);
const cabo = d.caixinhas.find(c => c.nome === "Cabo");
r = V.executar({acao:"caixinha", caixas:[cx({op:"comprar", cx:cabo.id})]}, d, ctx(d));
assert(r.mudou && r.limparUltimo === true && /reabr/i.test(r.resposta), JSON.stringify(r));
// guardar em sonho já realizado é recusado (o dinheiro sumiria dos totais)
r = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Guardar cabo", valor:10, cx:cabo.id})]}, d, ctx(d, {ref:"WhatsApp · ref S9"}));
assert(!r.mudou && /já foi realizado/.test(r.resposta), r.resposta);
// reabrir pelo robô desfaz a compra
r = V.executar({acao:"caixinha", caixas:[cx({op:"reabrir", cx:cabo.id})]}, d, ctx(d));
assert(r.mudou && !cabo.fim && !m.itens.some(i => i.nome === "Cabo"), r.resposta);
// comprei sem valor usa o preço; sem nada guardado usa a categoria de bens; investimento não se compra
V.executar({acao:"caixinha", caixas:[cx({op:"criar", nome:"Monitor", meta:650})]}, d, ctx(d));
const mon = d.caixinhas.find(c => c.nome === "Monitor");
r = V.executar({acao:"caixinha", caixas:[cx({op:"comprar", cx:mon.id})]}, d, ctx(d));
assert(r.mudou && mon.fim.valor === 650 && m.itens.find(i => i.nome === "Monitor").cat === "b", r.resposta);
assert(!V.executar({acao:"caixinha", caixas:[cx({op:"comprar", cx:d.caixinhas[1].id, valor:10})]}, d, ctx(d)).mudou);
V.executar({acao:"caixinha", caixas:[cx({op:"criar", nome:"Sem preço"})]}, d, ctx(d));
r = V.executar({acao:"caixinha", caixas:[cx({op:"comprar", cx:d.caixinhas.find(c => c.nome === "Sem preço").id})]}, d, ctx(d));
assert(!r.mudou && /quanto/i.test(r.resposta), r.resposta);
// esquema e prompt: sem Gestão da Vida; lista com tipo e seção; "comprar" existe
const esq = JSON.parse(V.ESQUEMA);
assert(!esq.properties.itens.items.properties.destino.enum.includes("vida"));
assert(esq.properties.caixas.items.properties.op.enum.includes("comprar") && esq.properties.caixas.items.required.includes("tipo") && esq.properties.caixas.items.required.includes("horizonte"));
const pr = V.prompt({quando: dez, tipo: "texto", texto: "x"}, d, ctx(d));
assert(/Independência Financeira \| investimento/.test(pr) && !/Gestão da Vida/.test(pr) && !/Gestão da Vida/.test(V.SISTEMA), "prompt");
assert(/comprei/i.test(V.atalho("ajuda", ctx(d)).resposta));
console.log("sonhos (robô): ok");
// o robô carimba o formato do documento (nunca para trás)
assert.deepStrictEqual([V.carimbar({versao: 11}).versao, V.carimbar({}).versao, V.carimbar({versao: 13}).versao], [12, 12, 13]);
console.log("sonhos (robô, formato): ok");
