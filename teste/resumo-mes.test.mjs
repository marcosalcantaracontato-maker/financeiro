// Resumo do mês ("como está dezembro?"): formato fixo do código, um item por linha em TODAS as seções
import assert from "assert";
import * as C from "../whatsapp/contas.mjs";
import * as V from "../whatsapp/conversa.mjs";
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"a", nome:"Adiado", modo:"adiado"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const doc = {status: st, grupos:[{id:"g1", nome:"Manutenção"}, {id:"g2", nome:"Futuro"}],
  categorias:[{id:"k", nome:"Casa", grupo:"g1", pai:null}, {id:"q", nome:"Quitação de Dívidas", grupo:"g2", pai:null}],
  dividas:[{id:"dv", nome:"Mercado RNA", valor:1738.94, aumentos:[]}], caixinhas:[], vida:[],
  meses:[{id:"m1", nome:"Dezembro", tipo:"real", entrada:2983.76, entradas:[{nome:"Sobra de Novembro", valor:1483.76}, {nome:"Capirrub", valor:1500}], itens:[
    {nome:"Aluguel", valor:500, cat:"k", status:"p", det:{venc:"2026-12-16"}},
    {nome:"Luz", valor:180, cat:"k", status:"p", det:{venc:"2026-12-10"}},
    {nome:"Pagamento Henrique", valor:1000, cat:"q", status:"p", dv:"dv"},
    {nome:"Mercado", valor:120, cat:"k", status:"c"},
    {nome:"Viagem", valor:300, cat:"k", status:"a"},
    {nome:"Água", valor:40, cat:"k", status:"x"}, {nome:"Transporte", valor:650, cat:"k", status:"x"},
    {nome:"", valor:0, cat:null, status:null}]}]};
const t = C.textoMes(doc, doc.meses[0]);
const linhas = t.split("\n");
// cada item numa linha própria, com marcador
for(const nome of ["Sobra de Novembro", "Capirrub", "Aluguel", "Luz", "Pagamento Henrique", "Mercado", "Viagem", "Água", "Transporte"])
  assert.strictEqual(linhas.filter(l => l.startsWith("• " + nome + " R$")).length, 1, nome + "\n" + t);
assert(!/Água R\$ 40,00, |, Transporte/.test(t), "cancelados não podem vir agrupados numa linha");
// seções e totais
assert(/Gastos: R\$ 1\.800,00 \(pago R\$ 120,00 · a pagar R\$ 1\.680,00\)/.test(t), t);
assert(/Sobra prevista: R\$ 1\.183,76/.test(t), t);
assert(/❌ Cancelados \(R\$ 690,00, fora da conta\)/.test(t), t);
// a pagar: por vencimento, sem vencimento no fim; dívida marcada
const ap = linhas.slice(linhas.findIndex(l => l.startsWith("⏳")) + 1).filter((l, i, a) => i < a.findIndex(x => !x.startsWith("• ")));
assert.deepStrictEqual(ap.map(l => l.split(" R$")[0]), ["• Luz", "• Aluguel", "• Pagamento Henrique"], t);
assert(/Pagamento Henrique R\$ 1\.000,00 · 💳 Mercado RNA · sem vencimento/.test(t), t);
assert(/• Manutenção R\$ 800,00/.test(t) && /• Futuro R\$ 1\.000,00/.test(t), t);
// atalho: "como está dezembro?", "dezembro", "resumo de dezembro" → sem Claude
const ctx = {doc, agora:new Date("2026-11-30T12:00:00-03:00"), robo:{}};
for(const p of ["como está dezembro?", "Dezembro", "resumo de dezembro", "como tá dezembro"]) assert.strictEqual((V.atalho(p, ctx) || {}).resposta, t, p);
// com uma dúvida pendente ("em qual mês?"), "dezembro" sozinho é a resposta, não pedido de resumo
assert.strictEqual(V.atalho("dezembro", {...ctx, aguardando:{pergunta:"Em qual mês?"}}), null);
assert.strictEqual((V.atalho("como está dezembro?", {...ctx, aguardando:{pergunta:"x"}}) || {}).resposta, t);
assert(/não existe o mês Março/i.test(V.atalho("como está março?", ctx).resposta));
assert(/um item por linha/.test(V.SISTEMA));
console.log("resumo do mês: ok");
