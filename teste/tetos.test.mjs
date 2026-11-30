// Tetos: contas (tetos.js) e a tela no site (criar, editar, excluir, sobreviver a recarregar e ao .json)
import assert from "assert";
import { createRequire } from "module";
import { chromium } from "playwright";
import { pathToFileURL } from "url";
const T = createRequire(import.meta.url)("../tetos.js");
const st = [{id:"p", modo:"conta"}, {id:"c", modo:"pago"}, {id:"a", modo:"adiado"}, {id:"x", modo:"fora"}];
const doc = {status: st, grupos: [{id:"g", nome:"Manutenção"}],
  categorias: [{id:"k", nome:"Despesas Pessoais", grupo:"g", pai:null}, {id:"s", nome:"Restaurantes", grupo:null, pai:"k"}, {id:"o", nome:"Outra", grupo:"g", pai:null}],
  tetos: {alerta: 80, lista: [{id:"t1", alvo:"k", pct:10}, {id:"t2", alvo:"s", pct:3}, {id:"t3", alvo:"g", pct:50}]}};
const m = {nome:"Novembro", entradas:[{nome:"Salário", valor:4000}, {nome:"Sobra de Outubro", valor:1000, auto:{tipo:"sobra", vinculada:true}}, {nome:"Resgate", valor:2000, cx:"cv"}], itens:[
  {nome:"Almoço", valor:120, cat:"s", status:"c"}, {nome:"Roupa", valor:300, cat:"k", status:"p"}, {nome:"Adiado", valor:999, cat:"k", status:"a"}, {nome:"Outra", valor:50, cat:"o", status:"c"}]};
assert.strictEqual(T.base(m), 5000);   // entradas + sobra; resgate fora
const s = Object.fromEntries(T.situacao(doc, m).map(x => [x.alvo, x]));
assert.deepStrictEqual([s.k.teto, s.k.gasto, s.k.faixa], [500, 420, "perto"]);   // 84%: sub conta na categoria mãe; adiado não conta
assert.deepStrictEqual([s.s.teto, s.s.gasto, s.s.faixa], [150, 120, "perto"]);   // 80% exatos = perto
assert.deepStrictEqual([s.g.teto, s.g.gasto, s.g.faixa], [2500, 470, "ok"]);
m.itens.push({nome:"Jantar", valor:40, cat:"s", status:"c"});
assert.strictEqual(Object.fromEntries(T.situacao(doc, m).map(x => [x.alvo, x])).s.faixa, "estourou");
assert.strictEqual(T.limpar({lista:[{alvo:"zz", pct:5}]}, a => a !== "zz"), null);   // alvo que não existe cai
assert.strictEqual(T.nomeAlvo(doc, "s"), "Despesas Pessoais › Restaurantes");
console.log("tetos (contas): ok");

const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage(); const erros = []; p.on("pageerror", e => erros.push(e.message));
const abrir = async () => { await p.goto(pathToFileURL("index.html").href); await p.evaluate(() => { const l = document.getElementById("login"); if(l) l.style.display = "none"; }); };
await abrir();
await p.evaluate(() => { const d = orcamentoApp.dados(), sub = d.categorias.find(c => c.pai), st = d.status.find(s => s.modo === "pago");
  d.meses[0].entradas = [{nome:"Salário", valor:1000}]; d.meses[0].itens = [{nome:"Almoço", valor:90, cat:sub.id, status:st.id}]; orcamentoApp.aplicar(d); window.__sub = sub; });
assert.strictEqual(await p.textContent("#fTetos"), "Tetos");
await p.click("#fTetos"); await p.waitForSelector("#tetos");
const sub = await p.evaluate(() => window.__sub);
await p.selectOption("#tetos select", sub.id); await p.fill("#tetos input[placeholder='%']", "10"); await p.click("#tetos button:text('Adicionar teto')");
await p.waitForFunction(() => /R\$\s?90,00 de R\$\s?100,00 · 90%/.test(document.getElementById("tetos").innerText));
assert(/1🟡/.test(await p.textContent("#fTetos")));
await p.fill("#tetos input[type=number] >> nth=0", "5"); await p.locator("#tetos input[type=number] >> nth=0").dispatchEvent("change");
await p.waitForFunction(() => /90,00 de R\$\s?50,00/.test(document.getElementById("tetos").innerText));
assert(/1🔴/.test(await p.textContent("#fTetos")));
await abrir();   // recarregou: o teto continua (guardado no navegador, dentro dos dados)
const t = await p.evaluate(() => orcamentoApp.dados().tetos);
assert.deepStrictEqual(t.lista.map(x => [x.alvo, x.pct]), [[sub.id, 5]]);
p.on("dialog", d => d.accept());
await p.click("#fTetos"); await p.click("#tetos button[title='Excluir este teto']");
await p.waitForFunction(() => /Nenhum teto ainda/.test(document.getElementById("tetos").innerText));
assert.strictEqual(await p.evaluate(() => orcamentoApp.dados().tetos), undefined);   // sem tetos, o .json fica como antes
assert.deepStrictEqual(erros, []);
console.log("tetos (site): ok");
await b.close();
