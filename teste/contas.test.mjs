import assert from "assert";
import { createRequire } from "module";
import * as C from "../whatsapp/contas.mjs";
const L = createRequire(import.meta.url)("../lancar.js");
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"a", nome:"Adiado", modo:"adiado"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const novo = () => ({status: st, grupos: [], categorias: [], vida: [], meses: [
  {id:"m1", nome:"Novembro", tipo:"real", entrada:1000, entradas:[{nome:"Salário", valor:1000}], itens:[
    {nome:"Mercado", valor:100, cat:null, status:"c"}, {nome:"Luz", valor:200, cat:null, status:"p", det:{venc:"2026-12-01"}},
    {nome:"Academia", valor:90, cat:null, status:"a"}, {nome:"Spotify", valor:20, cat:null, status:"x"}, {nome:"Sem status", valor:10, cat:null, status:null}]},
  {id:"m2", nome:"Teste", tipo:"cenario", entrada:0, entradas:[], itens:[]}]});
const agora = new Date("2026-11-29T15:00:00-03:00");
let d = novo(), m = C.mesAtual(d, agora);
assert.strictEqual(m.id, "m1");
const r = C.resumoMes(d, m);
assert.deepStrictEqual([r.entradas, r.gastos, r.pago, r.aPagar, r.sobra], [1000, 310, 100, 210, 690]);   // Adiado e Cancelado fora; sem status conta como a pagar
assert.deepStrictEqual(r.pendentes.map(p => p.nome), ["Luz", "Sem status"]);
assert(C.textoPossoGastar(d, m, 0, agora).startsWith("Você ainda pode gastar R$ 690,00"));
assert(/de R\$ 690,00 para R\$ 390,00/.test(C.textoPossoGastar(d, m, 300, agora)));
assert(/para −R\$ 110,00 \(fica faltando\)/.test(C.textoPossoGastar(d, m, 800, agora)));
assert(/• Luz R\$ 200,00 · vence 01\/12/.test(C.textoPendentes(d, m, agora)));
assert.deepStrictEqual(C.vencendo(d, agora).map(v => v.nome + v.dias), ["Luz2"]);
assert.strictEqual(C.textoVencendo(C.vencendo(d, agora)), "Luz vence em 2 dias");
assert.strictEqual(C.mesAtual(d, new Date("2026-12-05T12:00:00-03:00")), null);
assert(/Ainda não existe o mês Dezembro/.test(C.textoPendentes(d, null, new Date("2026-12-05T12:00:00-03:00"))));
// lancar devolve as entradas aplicadas; desfazer tira itens, vida e entradas daquela ref
const ref = "WhatsApp 29/11 · ref Z1";
const ap = L.lancar(d, [{destino:"mes", mes:"Novembro", nome:"Almoço", valor:35, cat:null, status:"c"}, {destino:"entrada", mes:"Novembro", nome:"CapiHub", valor:1500},
  {destino:"vida", nome:"Japão", cat:null, status:"p", natureza:"objetivo"}], ref);
assert.deepStrictEqual(ap, [{mes:"m1", nome:"CapiHub", valor:1500, cx:null}]);
assert.strictEqual(C.resumoMes(d, m).entradas, 2500);
assert.strictEqual(L.desfazer(d, ref, ap), 3);
assert.strictEqual(C.resumoMes(d, m).entradas, 1000); assert.strictEqual(d.vida.length, 0);
assert(!m.itens.some(i => i.nome === "Almoço"));
assert.strictEqual(L.desfazer(d, ref, ap), 0);   // de novo: nada muda
console.log("contas: ok");
