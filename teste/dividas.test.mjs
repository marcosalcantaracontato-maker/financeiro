// Dívidas: contas (dividas.js) e a tela no site (alternância, criar, pagar, aumentar, quitar, excluir, ligar linha)
import assert from "assert";
import { createRequire } from "module";
const D = createRequire(import.meta.url)("../dividas.js");

const st = [{id:"p", modo:"conta"}, {id:"c", modo:"pago"}, {id:"a", modo:"adiado"}];
const nu = {id:"dv1", nome:"Nubank", hex:"#000000", valor:7000, prazo:"", criada:"2026-11-01T00:00:00.000Z", aumentos:[{mes:"m1", valor:1000}]};
const doc = {status: st, dividas:[nu], meses:[
  {id:"m1", tipo:"real", itens:[{nome:"Pag", valor:3000, dv:"dv1", status:"c"}, {nome:"Sem", valor:99, status:"c"}]},
  {id:"m2", tipo:"real", itens:[{nome:"Pag", valor:2000, dv:"dv1", status:"p"}, {nome:"Adiado", valor:500, dv:"dv1", status:"a"}]},
  {id:"c1", tipo:"cenario", itens:[{nome:"Cenário", valor:8000, dv:"dv1", status:"c"}]}]};
let s = D.situacao(doc, nu);
assert.deepStrictEqual([s.total, s.pago, s.aPagar, s.aumentos, s.falta, s.previstoFalta, s.estado], [8000, 3000, 2000, 1000, 5000, 3000, "aberta"]);
assert.strictEqual(s.meses.length, 2);                                  // cenário fora
assert.deepStrictEqual([s.meses[0].pago, s.meses[0].aumento, s.meses[1].aPagar], [3000, 1000, 2000]);
assert.strictEqual(D.situacao(doc, nu, "m1").aPagar, 0);                 // só até o mês pedido
doc.meses[1].itens.push({nome:"Pag2", valor:3000, dv:"dv1", status:"p"});
assert.strictEqual(D.situacao(doc, nu).estado, "prevista");              // a pagar cobre: ainda não quitada
doc.meses[1].itens.forEach(it => { if(it.status === "p") it.status = "c"; });
s = D.situacao(doc, nu);
assert.deepStrictEqual([s.falta, s.estado], [0, "quitada"]);
assert.strictEqual(D.totalFalta(doc), 0);

const velha = {id:"v", nome:"Velha", valor:100, criada:"2025-01-01T00:00:00.000Z", aumentos:[]};
const nova = {id:"n", nome:"Nova", valor:100, criada:"2026-06-01T00:00:00.000Z", aumentos:[]};
const doc2 = {status: st, dividas:[nu, velha, nova], meses: doc.meses};
assert.deepStrictEqual(D.ordenar(doc2, doc2.dividas).map(x => x.id), ["n", "v", "dv1"]);   // quitada (mais nova) embaixo
assert.strictEqual(D.totalFalta(doc2), 200);

const l = D.limpar([{valor:"x", aumentos:[{mes:"zz", valor:5}, {mes:"m1", valor:-3}, {mes:"m1", valor:7}]}], id => id !== "zz");
assert.strictEqual(l[0].valor, 0);
assert.deepStrictEqual(l[0].aumentos, [{mes:"m1", valor:7}]);
assert.ok(l[0].id && l[0].nome && /^#[0-9a-f]{6}$/i.test(l[0].hex) && l[0].criada);
assert.deepStrictEqual(D.limpar(undefined, () => true), []);
console.log("dividas (contas): ok");

// ---------- site: dados ----------
import { chromium } from "playwright";
import { pathToFileURL } from "url";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage(); const erros = []; p.on("pageerror", e => erros.push(e.message));
p.on("dialog", d => d.accept());
const abrir = async () => { await p.goto(pathToFileURL("index.html").href); await p.evaluate(() => { const l = document.getElementById("login"); if(l) l.style.display = "none"; }); };
await abrir();
assert.deepStrictEqual(await p.evaluate(() => orcamentoApp.dados().dividas), []);   // dados sem dívidas abrem normal
await p.evaluate(() => { const d = orcamentoApp.dados(), m = d.meses.find(x => x.id === d.ativo), st = d.status.find(s => s.modo === "pago");
  d.caixinhas.push({id:"cxT", nome:"CxT", hex:"#123456", meta:0, prazo:"", inicial:0});
  d.dividas = [{id:"dvA", nome:"Nubank", hex:"#C0584A", valor:7000, prazo:"", criada:"2026-11-01T00:00:00.000Z", aumentos:[{mes:m.id, valor:1000}, {mes:"sumiu", valor:5}]}];
  m.entradas = [{nome:"Salário", valor:5000}];
  m.itens = [{nome:"Pag Nubank", valor:500, cat:null, status:st.id, dv:"dvA"}, {nome:"Órfão", valor:1, status:st.id, dv:"naoexiste"},
    {nome:"Os dois", valor:2, status:st.id, dv:"dvA", cx:"cxT"}];
  orcamentoApp.aplicar(d); });
await abrir();   // recarregou
let d0 = await p.evaluate(() => { const d = orcamentoApp.dados(); return {dv:d.dividas, itens:d.meses.find(x => x.id === d.ativo).itens}; });
assert.deepStrictEqual(d0.dv[0].aumentos.length, 1);                      // aumento de mês inexistente cai
assert.strictEqual(d0.itens[0].dv, "dvA");
assert.strictEqual(d0.itens[1].dv, undefined);                            // dv órfão some
assert.deepStrictEqual([d0.itens[2].dv, d0.itens[2].cx], ["dvA", undefined]);   // nunca os dois: fica a dívida
await p.click("#btnMeses"); await p.click("text=Novo mês copiando este");
d0 = await p.evaluate(() => { const d = orcamentoApp.dados(); return d.meses.find(x => x.id === d.ativo).itens; });
assert.strictEqual(d0.find(i => i.nome === "Pag Nubank").dv, "dvA");     // a parcela do mês seguinte nasce ligada
console.log("dividas (dados): ok");

assert.deepStrictEqual(erros, []);
await b.close();
