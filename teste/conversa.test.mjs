import assert from "assert";
import * as V from "../whatsapp/conversa.mjs";
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"a", nome:"Adiado", modo:"adiado"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const novo = () => ({status: st, grupos: [{id:"g", nome:"Manutenção"}], categorias: [{id:"k", nome:"Casa", grupo:"g", pai:null}, {id:"s", nome:"Energia", grupo:null, pai:"k"}, {id:"t", nome:"Transporte", grupo:"g", pai:null}], vida: [],
  meses: [{id:"m1", nome:"Novembro", tipo:"real", entrada:1000, entradas:[{nome:"Salário", valor:1000}], itens:[
    {nome:"Luz", valor:200, cat:"s", status:"p"}, {nome:"Almoço", valor:35, cat:"t", status:"c"}, {nome:"", valor:0, cat:null, status:null}]}]});
const agora = new Date("2026-11-29T15:00:00-03:00");
const ctx = d => ({doc: d, agora, robo: {ultima: "29/11 14:00", lancados: 3, conferir: 1}, ref: "WhatsApp 29/11 · ref NOVA", linhas: V.linhas(d, agora)});
let d = novo();
// prefixo do robô
assert(V.doRobo("🤖 Assistente: ✅ ..." ) && !V.doRobo("almoço 35"));
// atalhos sem Claude
assert(/O que dá para pedir/.test(V.atalho("ajuda", ctx(d)).resposta));
assert(/3 lançados · 1 a conferir/.test(V.atalho("Status", ctx(d)).resposta));
assert.deepStrictEqual(V.atalho("desfaz", ctx(d)), {desfazer: true});
assert(/pode gastar R\$ 765,00/.test(V.atalho("Quanto posso gastar até o fim do mês?", ctx(d)).resposta));
assert(/de R\$ 765,00 para R\$ 465,00/.test(V.atalho("posso gastar 300 num tênis?", ctx(d)).resposta));
assert(/• Luz R\$ 200,00/.test(V.atalho("o que falta pagar?", ctx(d)).resposta));
assert(/^📅 \*Novembro\*/.test(V.atalho("como está novembro?", ctx(d)).resposta));   // resumo do mês: formato fixo do código, sem Claude
assert.strictEqual(V.atalho("quanto gastei com mercado em novembro?", ctx(d)), null);   // pergunta livre continua indo ao Claude
// status: "paguei a luz"
let c = ctx(d), r = V.executar({acao:"status", certeza:true, alvos:[{n:1, novoStatus:"c", nome:"", valor:0, cat:"", apagar:false}]}, d, c);
assert(r.mudou && /Luz → Concluído/.test(r.resposta) && /sobra R\$ 765,00/.test(r.resposta)); assert.strictEqual(d.meses[0].itens[0].status, "c");
// corrigir valor; alvo que mudou no site → não mexe
d = novo(); c = ctx(d);
r = V.executar({acao:"corrigir", certeza:true, alvos:[{n:2, novoStatus:"", nome:"", valor:38, cat:"", apagar:false}]}, d, c);
assert(r.mudou && d.meses[0].itens[1].valor === 38);
d = novo(); c = ctx(d); d.meses[0].itens[1].valor = 99;
r = V.executar({acao:"corrigir", certeza:true, alvos:[{n:2, novoStatus:"", nome:"", valor:38, cat:"", apagar:false}]}, d, c);
assert(!r.mudou && /Não achei "Almoço"/.test(r.resposta) && d.meses[0].itens[1].valor === 99);
// apagar
d = novo(); c = ctx(d);
r = V.executar({acao:"corrigir", certeza:true, alvos:[{n:2, novoStatus:"", nome:"", valor:0, cat:"", apagar:true}]}, d, c);
assert(r.mudou && !d.meses[0].itens.some(i => i.nome === "Almoço"));
// lançar com confirmação; repetir não duplica
d = novo(); c = ctx(d);
const it = {destino:"mes", nome:"Mercado", valor:42.9, mes:"novembro", cat:"t", status:"c", venc:"", natureza:"", descricao:""};
r = V.executar({acao:"lancar", certeza:true, itens:[it]}, d, c);
assert(r.mudou && /✅ Novembro: Mercado R\$ 42,90 · Casa › Energia|✅ Novembro: Mercado R\$ 42,90 · Transporte/.test(r.resposta) && /desfaz/.test(r.resposta) && r.resposta.includes("github.io/financeiro"));
assert(!V.executar({acao:"lancar", certeza:true, itens:[it]}, d, c).mudou);
// dúvida vira pergunta; resposta à dúvida lança com a ref da mensagem original
d = novo(); c = ctx(d);
r = V.executar({acao:"lancar", certeza:false, duvida:"O Pix de R$ 134,72 foi o quê?", itens:[{...it, nome:"Pix Bruna", valor:134.72, cat:""}]}, d, c);
assert(!r.mudou && r.situacao === "conferir" && r.resposta === "❓ O Pix de R$ 134,72 foi o quê?");
c.aguardando = {ref:"WhatsApp 28/11 · ref ORIG"};
r = V.executar({acao:"resposta_duvida", certeza:true, itens:[{...it, nome:"Presente Bruna", valor:134.72}]}, d, c);
assert(r.mudou && r.ref === "WhatsApp 28/11 · ref ORIG" && d.meses[0].itens.some(i => i.det && i.det.ref === "WhatsApp 28/11 · ref ORIG"));
// desfazer
r = V.executar({desfazer:true}, d, {...c, desfazer:{ref:"WhatsApp 28/11 · ref ORIG", entradas:[]}});
assert(r.mudou && /1 lançamento saiu/.test(r.resposta) && !d.meses[0].itens.some(i => i.nome === "Presente Bruna"));
assert(!V.executar({desfazer:true}, d, c).mudou);
// conversa não muda nada
assert(!V.executar({acao:"conversa", resposta:"Bom dia!"}, d, c).mudou);
console.log("conversa: ok");
