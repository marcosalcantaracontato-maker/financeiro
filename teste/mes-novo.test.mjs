// Mês/cenário com nome livre pelo WhatsApp (sem Claude): criar, copiar tudo dos outros meses com um status, repetir sem duplicar
import assert from "assert";
import * as V from "../whatsapp/conversa.mjs";
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const mes = (id, nome, itens, tipo = "real") => ({id, nome, tipo, entrada:1000, entradas:[{nome:"Salário", valor:1000}], sobraAnterior:"nao", transferencias:[], itens:[...itens, {nome:"", valor:0, cat:null, status:null}]});
const novo = () => ({status: st, grupos: [], vida: [], caixinhas: [], dividas: [], categorias: [{id:"k", nome:"Casa", grupo:null, pai:null}], meses: [
  mes("m1", "Dezembro", [{nome:"Aluguel", valor:500, cat:"k", status:"c", det:{ref:"WhatsApp · ref A", data:"2026-12-01", venc:"2026-12-16"}}, {nome:"Sorvete", valor:28, cat:"k", status:"c"}, {nome:"Água", valor:40, cat:"k", status:"x"}]),
  mes("m2", "Janeiro", [{nome:"Aluguel", valor:550, cat:"k", status:"p"}, {nome:"Faxina", valor:150, cat:"k", status:"x"}, {nome:"Faxina", valor:100, cat:"k", status:"c"}]),
  mes("m3", "Simulação", [{nome:"Iate", valor:9e6, cat:"k", status:"p"}], "cenario")]});
const ctx = d => ({doc: d, agora: new Date("2026-12-25T12:00:00-03:00"), ref: "WhatsApp · ref M1", linhas: V.linhas(d, new Date("2026-12-25T12:00:00-03:00"))});
const pedido = o => ({acao:"mes", mesNovo:{nome:"Janeiro 2.0", tipo:"", copiar:"tudo", status:"p", entrada:4000, sobra:false, ...o}});

let d = novo(), r = V.executar(pedido(), d, ctx(d));
assert(r.mudou && /Cenário "Janeiro 2\.0" criado · 5 itens copiados como Pendente · entrada R\$\s4\.000,00 · sem sobra/.test(r.resposta), r.resposta);
const m = d.meses.find(x => x.nome === "Janeiro 2.0"), it = m.itens.filter(i => i.nome);
assert.strictEqual(d.meses.indexOf(m), 3);                                              // cenário vai para o fim
assert.deepStrictEqual([m.tipo, m.entrada, m.sobraAnterior, m.entradas], ["cenario", 4000, "nao", [{nome:"Entrada", valor:4000}]]);
// um por nome, valendo o mês mais novo; repetidos dentro do mesmo mês vêm todos; cenário não é fonte
assert.deepStrictEqual(it.map(i => i.nome + " " + i.valor), ["Aluguel 550", "Faxina 150", "Faxina 100", "Sorvete 28", "Água 40"]);
assert(it.every(i => i.status === "p"));
assert(!JSON.stringify(m).includes("ref A") && !JSON.stringify(m).includes("2026-12-01"));   // não leva ref nem data do original
assert.strictEqual(m.itens[m.itens.length - 1].nome, "");                               // linha em branco continua no fim
// repetir não duplica nem troca a entrada
const antes = JSON.stringify(d);
r = V.executar(pedido({entrada:9}), d, ctx(d));
assert(!r.mudou && /nada a copiar/.test(r.resposta) && JSON.stringify(d) === antes, r.resposta);
// item novo em outro mês entra depois
d.meses[1].itens.unshift({nome:"Luz", valor:80, cat:"k", status:"c"});
r = V.executar(pedido({entrada:-1}), d, ctx(d));
assert(r.mudou && /1 item copiado/.test(r.resposta) && m.itens.some(i => i.nome === "Luz" && i.status === "p"), r.resposta);
// nome de calendário = mês real, depois do último real; copiar de um mês só; sem status
d = novo(); r = V.executar(pedido({nome:"fevereiro", copiar:"dezembro", status:"", entrada:-1, sobra:true}), d, ctx(d));
assert.deepStrictEqual([d.meses[2].nome, d.meses[2].tipo, d.meses[2].sobraAnterior, d.meses[2].itens.filter(i => i.nome).length, d.meses[2].itens[0].status], ["fevereiro", "real", "pendente", 3, null]);
// origem inexistente e nome vazio
d = novo(); r = V.executar(pedido({copiar:"Marte"}), d, ctx(d));
assert(/não achei o mês "Marte"/.test(r.resposta), r.resposta);
r = V.executar(pedido({nome:" "}), d, ctx(d)); assert(!r.mudou && /Qual o nome/.test(r.resposta));
assert(JSON.parse(V.ESQUEMA).properties.acao.enum.includes("mes") && V.prompt({quando:new Date(), tipo:"texto", texto:"x"}, novo(), ctx(novo())).includes("Simulação | cenário"));
console.log("mes-novo: ok");
