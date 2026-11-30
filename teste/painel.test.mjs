// Painel: abre, calcula com a regra do app, navega por períodos e grupos, cabe no celular, sem erros
import { chromium } from "playwright";
import { pathToFileURL } from "url";
import assert from "assert";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage({viewport:{width:1600, height:1000}}); const erros = []; p.on("pageerror", e => erros.push(e.message));
await p.goto(pathToFileURL("index.html").href);
await p.evaluate(() => { document.getElementById("login").style.display = "none"; });
// dois meses de exemplo: Outubro e Novembro, com datas nos lançamentos de novembro
const r = await p.evaluate(() => {
  const d = orcamentoApp.dados(), pago = d.status.find(s => s.modo === "pago").id, adiado = d.status.find(s => s.modo === "adiado").id;
  const sub = n => d.categorias.find(c => c.pai && c.nome === n) || d.categorias.find(c => c.pai);
  const subs = d.categorias.filter(c => c.pai).slice(0, 40), a = subs[0], b2 = subs[15], c3 = subs[30];
  const h = new Date(), mesNome = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
  const iso = k => { const x = new Date(h.getFullYear(), h.getMonth(), k); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); };
  const atual = mesNome[h.getMonth()], ant = mesNome[(h.getMonth() + 11) % 12];
  d.meses = [
    {id:"m0", nome:ant, tipo:"real", entrada:4000, entradas:[{nome:"Salário", valor:4000}], baseSaidas:false, sobraAnterior:"nao", transferencias:[], itens:[
      {nome:"Mercado", valor:800, cat:a.id, status:pago}, {nome:"Cinema", valor:200, cat:b2.id, status:pago}, {nome:"Curso", valor:300, cat:c3.id, status:pago}]},
    {id:"m1", nome:atual, tipo:"real", entrada:5000, entradas:[{nome:"Salário", valor:5000}], baseSaidas:false, sobraAnterior:"nao", transferencias:[], itens:[
      {nome:"Mercado", valor:500, cat:a.id, status:pago, det:{data:iso(1)}}, {nome:"Mercado 2", valor:400, cat:a.id, status:pago, det:{data:iso(Math.min(h.getDate(), 3))}},
      {nome:"Cinema", valor:120, cat:b2.id, status:pago, det:{data:iso(h.getDate())}}, {nome:"Adiado", valor:999, cat:b2.id, status:adiado}, {nome:"Sem data", valor:80, cat:c3.id, status:pago}]}];
  d.ativo = "m1"; orcamentoApp.aplicar(d); return {atual, ant};
});
await p.click("#fPainel"); await p.waitForSelector("#painel [data-corpo] section");
const txt = await p.textContent("#painel");
assert(/Gasto\s*R\$\s?1\.100/.test(txt), "gasto do mês = 500+400+120+80 (adiado fora): " + txt.slice(0, 300));
assert(/Entradas\s*R\$\s?5\.000/.test(txt) && /Sobra\s*R\$\s?3\.900/.test(txt));
assert(/▼ 15% vs anterior/.test(txt), "gasto caiu de 1.300 para 1.100");
assert(/1 lançamento\(s\) deste mês não têm data/.test(txt));
await p.screenshot({path: process.env.TEMP + "/painel-mes.png", fullPage: false});
await p.click("#painel [data-corpo] section button[title^='Abrir']");   // drill no grupo
await p.waitForFunction(() => /Todos os grupos/.test(document.getElementById("painel").textContent));
for(const t of ["semana", "dia", "ano"]){ await p.click(`#painel [data-tipo=${t}]`); await p.waitForTimeout(100); }
assert(/Média por mês/.test(await p.textContent("#painel")));
await p.click("#painel [data-tipo=semana]"); await p.screenshot({path: process.env.TEMP + "/painel-semana.png"});
await p.setViewportSize({width:390, height:840}); await p.click("#painel [data-tipo=mes]");
assert(await p.evaluate(() => document.getElementById("painel").scrollWidth <= 390), "cabe no celular");
await p.screenshot({path: process.env.TEMP + "/painel-cel.png"});
assert.deepStrictEqual(erros, []);
console.log("painel: ok");
await b.close();
// simulação no painel (projeto 5)
{
  const b2 = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
  const q = await b2.newPage(); const er = []; q.on("pageerror", e => er.push(e.message));
  await q.goto(pathToFileURL("index.html").href); await q.evaluate(() => { document.getElementById("login").style.display = "none"; });
  await q.click("#fPainel"); await q.waitForSelector("#painel section");
  await q.fill("#painel input[aria-label='Renda por mês']", "3000"); await q.fill("#painel input[aria-label='Gasto por mês']", "1000");
  assert(/Sobra R\$\s?2\.000\/mês/.test(await q.textContent("#painel")));
  assert.deepStrictEqual(er, []); await b2.close(); console.log("painel simulação: ok");
}
