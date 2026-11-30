// Fase 2: parcelado, recorrente em mês novo, caixinhas, regras aprendidas, fechamento do mês (sem Claude)
import assert from "assert";
import { createRequire } from "module";
import * as V from "../whatsapp/conversa.mjs";
import * as C from "../whatsapp/contas.mjs";
import * as X from "../whatsapp/caixas.mjs";
const L = createRequire(import.meta.url)("../lancar.js");
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"a", nome:"Adiado", modo:"adiado"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const novo = () => ({status: st, grupos: [{id:"g", nome:"Futuro"}], vida: [],
  categorias: [{id:"k", nome:"Casa", grupo:"g", pai:null}, {id:"r", nome:"Reserva de Emergência", grupo:null, pai:"k"}, {id:"t", nome:"Transporte", grupo:"g", pai:null}],
  caixinhas: [{id:"cv", nome:"Viagem", hex:"#E4B93F", meta:1000, prazo:"2027-12", inicial:100, pai:null, grupo:null}],
  meses: [{id:"m1", nome:"Novembro", tipo:"real", entrada:1000, entradas:[{nome:"Salário", valor:1000}], sobraAnterior:"nao", transferencias:[], itens:[
    {nome:"Internet", valor:99, cat:"k", status:"c", det:{freq:"mensal", venc:"2026-11-10", obs:"x"}}, {nome:"", valor:0, cat:null, status:null}]}]});
const nov = new Date("2026-11-29T15:00:00-03:00"), dez = new Date("2026-12-01T09:00:00-03:00");
const it = o => ({destino:"mes", nome:"", valor:0, mes:"Novembro", cat:"k", status:"c", venc:"", natureza:"", descricao:"", parcelas:1, freq:"", cx:"", ...o});
const ctx = (d, agora = nov, extra = {}) => ({doc: d, agora, ref: "WhatsApp · ref R1", linhas: V.linhas(d, agora), robo: {lancados: 0, conferir: 0}, ...extra});

// 1. parcelado 300 em 3x: 100,00 em Nov (pago), Dez e Jan criados (Pendente); Dez nasce com a Internet recorrente
let d = novo(), r = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Tênis", valor:300.01, parcelas:3})]}, d, ctx(d));
assert(r.mudou && /em 3x .* até Janeiro/.test(r.resposta), r.resposta);
assert.deepStrictEqual(d.meses.map(m => m.nome), ["Novembro", "Dezembro", "Janeiro"]);
const parc = d.meses.map(m => m.itens.find(i => /Tênis/.test(i.nome)));
assert.deepStrictEqual(parc.map(p => [p.nome, p.valor, p.status]), [["Tênis (1/3)", 100.01, "c"], ["Tênis (2/3)", 100, "p"], ["Tênis (3/3)", 100, "p"]]);
const net = d.meses[1].itens.find(i => i.nome === "Internet");
assert(net && net.status === "p" && net.det.venc === "2026-12-10" && net.det.freq === "mensal" && !net.det.obs);
assert.strictEqual(d.meses[1].sobraAnterior, "pendente");
assert.strictEqual(L.desfazer(d, "WhatsApp · ref R1", []), 3);   // um desfaz tira as 3 parcelas

// 2. recorrente: freq gravado
d = novo(); V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Academia", valor:120, freq:"mensal", status:"p"})]}, d, ctx(d));
assert.strictEqual(d.meses[0].itens.find(i => i.nome === "Academia").det.freq, "mensal");

// 3. caixinhas: guardar (cat de reserva), resgatar, saldo/barra, criar, editar, transferir, excluir com confirmação
d = novo();
r = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Guardar viagem", valor:200, cx:"cv", cat:""})]}, d, ctx(d));
assert(r.mudou && /🐷 Viagem/.test(r.resposta) && /Viagem ███░░░░░░░ 30% · R\$ 300,00 de R\$ 1\.000,00 · faltam R\$ 700,00/.test(r.resposta), r.resposta);
assert.strictEqual(d.meses[0].itens.find(i => i.cx === "cv").cat, "r");
V.executar({acao:"lancar", certeza:true, itens:[it({destino:"entrada", nome:"Resgate viagem", valor:50, cx:"cv", cat:"", status:""})]}, d, {...ctx(d), ref:"WhatsApp · ref R2"});
assert.strictEqual(X.saldo(d, d.caixinhas[0]), 250);
const cx = o => ({op:"", cx:"", nome:"", meta:-1, prazo:"", inicial:-1, mae:"", grupo:"", para:"", valor:-1, ...o});
r = V.executar({acao:"caixinha", caixa:cx({op:"criar", nome:"Carro", meta:20000, prazo:"2028-06"})}, d, ctx(d));
assert(r.mudou && /Caixinha criada: Carro/.test(r.resposta)); const carro = d.caixinhas.find(c => c.nome === "Carro");
assert(!V.executar({acao:"caixinha", caixa:cx({op:"criar", nome:"carro"})}, d, ctx(d)).mudou);   // duplicada
r = V.executar({acao:"caixinha", caixa:cx({op:"editar", cx:carro.id, nome:"Carro novo", meta:25000})}, d, ctx(d));
assert(r.mudou && carro.nome === "Carro novo" && carro.meta === 25000 && carro.prazo === "2028-06");
r = V.executar({acao:"caixinha", caixa:cx({op:"transferir", cx:"cv", para:carro.id, valor:100})}, d, ctx(d));
assert(r.mudou && X.saldo(d, d.caixinhas[0]) === 150 && X.saldo(d, carro) === 100);
r = V.executar({acao:"caixinha", caixa:cx({op:"excluir", cx:carro.id})}, d, ctx(d));
assert(!r.mudou && r.confirmar && r.confirmar.cx === carro.id && /Responda "sim"/.test(r.resposta));
const at = V.atalho("sim", {doc: d, agora: nov, pergunta: r.confirmar});
r = V.executar(at.acao, d, ctx(d, nov, {confirmado: at.confirmado}));
assert(r.mudou && !d.caixinhas.some(c => c.id === carro.id) && !d.meses[0].transferencias.length);
assert(/Viagem/.test(V.atalho("caixinhas", ctx(d)).resposta));

// 4. regras: correção de categoria aprende; "uber 18" depois sai sem Claude; listar
d = novo(); d.meses[0].itens.unshift({nome:"Uber", valor:20, cat:"k", status:"c"});
r = V.executar({acao:"corrigir", certeza:true, alvos:[{n:1, novoStatus:"", nome:"", valor:0, cat:"t", apagar:false}]}, d, ctx(d));
assert.deepStrictEqual(r.aprendidas, [{palavra:"uber", cat:"t"}]); assert(/🧠 Aprendi: "uber" → Transporte/.test(r.resposta));
const regras = r.aprendidas;
const rap = V.atalho("Uber 18,50 no pix", {...ctx(d), regras});
assert(rap && rap.acao && rap.acao.itens[0].cat === "t" && rap.acao.itens[0].valor === 18.5 && rap.acao.itens[0].descricao === "pix");
assert.strictEqual(V.atalho("Uber 1.250,00", {...ctx(d), regras}).acao.itens[0].valor, 1250);
assert.strictEqual(V.atalho("padaria 12", {...ctx(d), regras}), null);   // sem regra → vai para o Claude
assert(/uber → Transporte/.test(V.atalho("regras", {...ctx(d), regras}).resposta));
assert.deepStrictEqual(V.atalho("esquece a regra do Uber", ctx(d)), {esquecerRegra: "uber"});

// 5. fechamento: Dezembro ainda não existe → pergunta; "sim" cria Dezembro com a sobra vinculada; site já decidiu → não pergunta
d = novo();
let f = C.fechamento(d, dez);
assert(f && /Sobrou R\$ 901,00 em Novembro\. Vira entrada de Dezembro\?/.test(f.texto), f && f.texto);
let a = V.atalho("sim", {doc: d, agora: dez, pergunta: f.pergunta});
r = V.executar(a.acao, d, ctx(d, dez, {pergunta: f.pergunta}));
const dzm = d.meses.find(m => m.nome === "Dezembro");
assert(r.mudou && dzm.sobraAnterior === "sim" && dzm.entrada === 901 && dzm.entradas[0].auto.vinculada);
assert.strictEqual(C.fechamento(d, dez), null);   // decidido: não pergunta de novo
d.meses[0].entrada = 1500; d.meses[0].entradas[0].valor = 1500; C.ajustarSobras(d);
assert.strictEqual(dzm.entrada, 1401);   // acompanha Novembro, como no app
d = novo(); f = C.fechamento(d, dez);
r = V.executar(V.atalho("300", {doc: d, agora: dez, pergunta: f.pergunta}).acao, d, ctx(d, dez, {pergunta: f.pergunta}));
const dz2 = d.meses.find(m => m.nome === "Dezembro");
assert(dz2.sobraAnterior === "nao" && dz2.entradas.some(e => e.nome === "Sobra de Novembro" && e.valor === 300 && !e.auto));
d = novo(); L.mesPara(d, "Dezembro"); d.meses[1].sobraAnterior = "nao";
assert.strictEqual(C.fechamento(d, dez), null);   // decidido no site → nada
console.log("fase2: ok");
