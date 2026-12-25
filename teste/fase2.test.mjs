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
assert(r.mudou && /Sonho criado: Carro/.test(r.resposta)); const carro = d.caixinhas.find(c => c.nome === "Carro");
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

// 6. primeira sub numa caixinha que já tem R$ 500: o que era dela vai para a sub "Geral" (nada apagado)
for(const [origem, geral, sub, mae] of [["novo", 500, 100, 600], ["geral", 400, 100, 500]]){
  const d6 = novo(); d6.caixinhas = [{id:"res", nome:"Reserva", hex:"#7FB2D9", meta:1000, prazo:"2027-06", inicial:0, pai:null, grupo:null}];
  d6.meses[0].itens.unshift({nome:"Guardar reserva", valor:500, cat:"r", status:"c", cx:"res"});
  const r6 = V.executar({acao:"caixinha", caixa:cx({op:"criar", nome:"Emergência", mae:"res", valor:100, origem})}, d6, {...ctx(d6), ref:"WhatsApp · ref S" + origem});
  const g = d6.caixinhas.find(c => c.nome === "Geral"), e = d6.caixinhas.find(c => c.nome === "Emergência"), m = d6.caixinhas.find(c => c.id === "res");
  assert(r6.mudou && g && e && g.pai === "res" && e.pai === "res", r6.resposta);
  assert.deepStrictEqual([X.saldo(d6, g), X.saldo(d6, e), X.saldo(d6, m)], [geral, sub, mae], origem);
  assert(g.meta === 1000 && g.prazo === "2027-06" && m.meta === 0 && !m.prazo);           // meta/prazo da mãe passam para o Geral, como no site
  assert.strictEqual(d6.meses[0].itens.find(i => i.nome === "Guardar reserva").cx, g.id);  // histórico continua ligado
  assert.deepStrictEqual(d6.caixinhas.map(c => c.nome), ["Reserva", "Geral", "Emergência"]);
  assert(/foi para a sub "Geral"/.test(r6.resposta));
  if(origem === "novo") globalThis.docGeral = d6;
}
console.log("fase2 geral: ok");
import { writeFileSync } from "fs";
writeFileSync(process.env.TEMP + "/doc-geral.json", JSON.stringify(globalThis.docGeral));

// 7. tetos pelo grupo: definir, listar, aviso na confirmação, remover
{
  const d7 = novo(); d7.meses[0].entradas = [{nome:"Salário", valor:1000}]; d7.meses[0].entrada = 1000;
  let r7 = V.executar({acao:"teto", teto:{op:"definir", alvo:"k", pct:10}}, d7, ctx(d7));
  assert(r7.mudou && /🎯 Teto de Casa: 10%/.test(r7.resposta) && /🔴 Casa: 99%|🟡 Casa: 99%/.test(r7.resposta), r7.resposta);   // Internet 99 já conta
  r7 = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Lâmpada", valor:20, cat:"k"})]}, d7, {...ctx(d7), ref:"WhatsApp · ref T1"});
  assert(/⚠️ 🔴 Casa: 119% · R\$ 119,00 de R\$ 100,00 \(10%\)/.test(r7.resposta), r7.resposta);
  assert(/Tetos de Novembro \(base R\$ 1\.000,00/.test(V.atalho("tetos", ctx(d7)).resposta));
  assert.deepStrictEqual(V.tetosDoDia(d7, nov), ["🔴 Casa 119%"]);
  r7 = V.executar({acao:"teto", teto:{op:"remover", alvo:"k", pct:0}}, d7, ctx(d7));
  assert(r7.mudou && !d7.tetos.lista.length);
}
console.log("fase2 tetos: ok");

// 8. desafios pelo grupo: criar (sem / marcar), marcar dia, gasto recomeça, excluir com confirmação
{
  const d8 = novo(), c8 = (o = {}) => ({...ctx(d8, new Date("2026-12-10T12:00:00-03:00")), ...o});
  const df = o => ({op:"", id:"", nome:"", tipo:"", alvo:"", palavra:"", meta:0, inicio:"", data:"", ...o});
  let r8 = V.executar({acao:"desafio", desafio:df({op:"criar", nome:"sem delivery", tipo:"sem", alvo:"t", meta:30, inicio:"2026-12-01"})}, d8, c8());
  assert(r8.mudou && /🏁 Desafio criado: Sem delivery \(sem gastar com Transporte, meta 30 dias\)/.test(r8.resposta) && /9 dias/.test(r8.resposta), r8.resposta);
  r8 = V.executar({acao:"desafio", desafio:df({op:"criar", nome:"Academia", tipo:"marcar", meta:20})}, d8, c8());
  const acad = d8.desafios.find(x => x.nome === "Academia");
  r8 = V.executar({acao:"desafio", desafio:df({op:"marcar", id:acad.id})}, d8, c8());
  assert(r8.mudou && /✅ Marcado 10\/12/.test(r8.resposta) && /Academia: 1 dia/.test(r8.resposta), r8.resposta);
  assert(/Sem delivery: 9 dias/.test(V.atalho("desafios", c8()).resposta));
  r8 = V.executar({acao:"lancar", certeza:true, itens:[it({nome:"Uber", valor:18, cat:"t", mes:"Novembro"})]}, d8, {...c8(), ref:"WhatsApp · ref U"});
  assert(/💥 Desafio "Sem delivery" recomeçou do zero/.test(r8.resposta), r8.resposta);
  r8 = V.executar({acao:"desafio", desafio:df({op:"excluir", id:acad.id})}, d8, c8());
  assert(!r8.mudou && r8.confirmar.tipo === "excluirDesafio");
  const at8 = V.atalho("sim", {doc:d8, agora:new Date(), pergunta:r8.confirmar});
  r8 = V.executar(at8.acao, d8, c8({confirmado:at8.confirmado}));
  assert(r8.mudou && d8.desafios.length === 1);
}
console.log("fase2 desafios: ok");

// 9. robô pergunta pelos dias sem resposta dos desafios de marcar
{
  const d9 = novo(), quando = new Date("2026-12-10T12:00:00-03:00");
  d9.desafios = [{id:"ac", nome:"Academia", tipo:"marcar", inicio:"2026-12-08", meta:0, dias:["2026-12-08"]}];
  let q = V.perguntaDesafio(d9, quando);
  assert.strictEqual(q.texto, '🔥 Desafio "Academia": e no dia 09/12, você fez? (sim/não)');   // 08 marcado, hoje (10) não pergunta
  let a9 = V.atalho("foi feito", {doc:d9, agora:quando, pergunta:q.pergunta});
  let r9 = V.executar(a9.acao, d9, {...ctx(d9, quando), pergunta:q.pergunta});
  assert(r9.mudou && /✅ 09\/12 marcado/.test(r9.resposta) && r9.limparPergunta && d9.desafios[0].dias.includes("2026-12-09"));
  assert.strictEqual(V.perguntaDesafio(d9, quando), null);
  // "não" grava e não pergunta de novo; marcar pelo site depois tira do "não"
  const amanha = new Date("2026-12-11T12:00:00-03:00"); q = V.perguntaDesafio(d9, amanha);
  r9 = V.executar({acao:"desafioDia", resp:"nao"}, d9, {...ctx(d9, amanha), pergunta:q.pergunta});
  assert(r9.mudou && /Ok, 10\/12 ficou sem/.test(r9.resposta) && d9.desafios[0].nao.includes("2026-12-10") && V.perguntaDesafio(d9, amanha) === null);
  const Dc = createRequire(import.meta.url)("../desafios.js"); Dc.marcar(d9.desafios[0], "2026-12-10", true);
  assert(!d9.desafios[0].nao && d9.desafios[0].dias.includes("2026-12-10"));
}
console.log("fase2 desafio-dia: ok");

// 10. projeto 5: duplicata, nota, cenário, recorrentes esquecidos, agenda (diferença)
{
  const d0 = novo(), q = new Date("2026-11-29T15:00:00-03:00"), c0 = (o = {}) => ({...ctx(d0, q), ...o});
  const merc = it({nome:"Mercado", valor:42.9});
  V.executar({acao:"lancar", certeza:true, itens:[merc]}, d0, c0({ref:"R-a"}));
  let r0 = V.executar({acao:"lancar", certeza:true, itens:[merc]}, d0, c0({ref:"R-b"}));
  assert(!r0.mudou && r0.confirmar.tipo === "duplicata" && /Você já lançou Mercado R\$ 42,90 hoje\. É outro\?/.test(r0.resposta), r0.resposta);
  const sim = V.atalho("sim", {doc:d0, agora:q, pergunta:r0.confirmar});
  r0 = V.executar(sim.acao, d0, c0({pergunta:r0.confirmar}));
  assert(r0.mudou && r0.limparPergunta && d0.meses[0].itens.filter(i => i.nome === "Mercado").length === 2);
  assert.strictEqual(V.executar({acao:"duplicata", resp:"nao"}, d0, c0({pergunta:{itens:[merc], ref:"R-c"}})).situacao, "ignorado");
  // nota: "obs:" vai para as Observações dos lançamentos daquela mensagem
  assert.deepStrictEqual(V.atalho("obs: presente da festa", c0()), {nota:"presente da festa"});
  r0 = V.executar({acao:"nota", texto:"presente da festa"}, d0, c0({alvoNota:{ref:"R-a"}}));
  assert(r0.mudou && d0.meses[0].itens.find(i => i.det && i.det.ref === "R-a").det.obs === "presente da festa");
  // cenário: renda 500, gasto médio dos meses anteriores, reserva das caixinhas
  const dc = novo(); dc.meses.unshift({id:"m0", nome:"Outubro", tipo:"real", entrada:0, entradas:[], itens:[{nome:"X", valor:1000, cat:"k", status:"c"}]});
  r0 = V.executar({acao:"cenario", cenario:{renda:500, gasto:0, inicio:"Janeiro", reserva:[]}}, dc, {...ctx(dc, q)});
  assert(/gasto R\$ 1\.000,00\/mês \(média dos últimos meses\)/.test(r0.resposta) && /reserva R\$ 100,00/.test(r0.resposta) && /reserva não cobre nem 1 mês/.test(r0.resposta), r0.resposta);
  r0 = V.executar({acao:"cenario", cenario:{renda:900, gasto:0, inicio:"Janeiro", reserva:[]}}, dc, {...ctx(dc, q)});
  assert(/aguenta 1 mês a partir de Janeiro, até Janeiro/.test(r0.resposta), r0.resposta);
  // recorrentes esquecidos: Internet (mensal) de Novembro não está em Dezembro
  const dr = novo(); dr.meses.push({id:"m2", nome:"Dezembro", tipo:"real", entrada:0, entradas:[], itens:[]});
  assert.deepStrictEqual(V.recorrentesDoDia(dr, new Date("2026-12-02T12:00:00-03:00")), ["🔁 Internet ainda não está em Dezembro"]);
  // agenda: contas a pagar com vencimento viram eventos; paga → sai
  const G = await import("../whatsapp/agenda.mjs");
  const da = novo(); da.meses[0].itens.unshift({nome:"Luz", valor:187.4, cat:"k", status:"p", det:{venc:"2026-12-05"}});
  const des = G.desejados(da, q);
  assert.deepStrictEqual(Object.values(des), [{data:"2026-12-05", titulo:"💸 Luz R$ 187,40"}]);
  let dif = G.diferenca(des, {});
  assert.strictEqual(dif.criar.length, 1);
  da.meses[0].itens[0].status = "c";
  dif = G.diferenca(G.desejados(da, q), {[Object.keys(des)[0]]: "ev1"});
  assert.deepStrictEqual(dif, {criar:[], apagar:[{chave:Object.keys(des)[0], eventId:"ev1"}]});
}
console.log("fase2 projeto5: ok");

// 11. várias caixinhas (e subs da mãe criada na mesma mensagem), vários tetos e desafios numa mensagem só
{
  const dm = novo(), cm = ctx(dm), cxo = o => ({op:"criar", cx:"", nome:"", meta:-1, prazo:"", inicial:-1, mae:"", grupo:"", para:"", valor:-1, origem:"", ...o});
  let rm = V.executar({acao:"caixinha", caixas:[cxo({nome:"Habilitação", meta:3000}), cxo({nome:"Passaporte", meta:500}), cxo({nome:"Casamento", meta:20000}),
    cxo({nome:"Festa", mae:"Casamento", meta:12000}), cxo({nome:"Lua de mel", mae:"Casamento", meta:8000})]}, dm, cm);
  assert(rm.mudou, rm.resposta);
  assert.deepStrictEqual(dm.caixinhas.map(c => c.nome + (c.pai ? "<" + dm.caixinhas.find(x => x.id === c.pai).nome : "")),
    ["Viagem", "Habilitação", "Passaporte", "Casamento", "Festa<Casamento", "Lua de mel<Casamento"]);
  assert.strictEqual((rm.resposta.match(/(Sonho|Investimento) criado/g) || []).length, 5);
  assert.strictEqual((rm.resposta.match(/github\.io/g) || []).length, 1);   // link uma vez só
  rm = V.executar({acao:"teto", tetos:[{op:"definir", alvo:"k", pct:10}, {op:"definir", alvo:"t", pct:5}]}, dm, cm);
  assert(rm.mudou && dm.tetos.lista.length === 2);
  const df = o => ({op:"criar", id:"", nome:"", tipo:"marcar", alvo:"", palavra:"", meta:0, inicio:"", data:"", ...o});
  rm = V.executar({acao:"desafio", desafios:[df({nome:"Academia"}), df({nome:"Leitura"})]}, dm, cm);
  assert(rm.mudou && dm.desafios.length === 2);
  // uma só continua funcionando, e o formato antigo (caixa) também
  rm = V.executar({acao:"caixinha", caixas:[cxo({nome:"Carro"})]}, dm, cm); assert(rm.mudou && /Carro/.test(rm.resposta));
  rm = V.executar({acao:"caixinha", caixa:cxo({nome:"Moto"})}, dm, cm); assert(rm.mudou);
}
console.log("fase2 várias: ok");
