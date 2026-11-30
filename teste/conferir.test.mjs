// Painel "A conferir" com o banco simulado (rotas do Playwright): corrigir e aceitar lança no mês e marca a mensagem.
import { chromium } from "playwright";
import assert from "assert";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const ctx = await b.newContext(); const p = await ctx.newPage(); const erros = []; p.on("pageerror", e => erros.push(e.message));
let doc = null, versao = 1; const patches = [], regrasGravadas = [];
const msg = {id: "MSG1", recebida: "2026-11-28T22:42:00Z", tipo: "foto", texto: "", situacao: "conferir", detalhe: null,
  proposta: {itens: [{destino: "mes", nome: "Farmácia São João", valor: 77.79, mes: "Novembro", cat: "", status: "", venc: "", natureza: "", descricao: ""}], conteudo: "Nota da farmácia", duvida: "compra mista", ref: "WhatsApp 28/11 19:42 · ref MSG1"}};
await ctx.route("**/rest/v1/**", async r => {
  const u = new URL(r.request().url()), m = r.request().method(), t = u.pathname.split("/").pop();
  const json = x => r.fulfill({status: 200, contentType: "application/json", body: JSON.stringify(x)});
  if(t === "orcamento"){
    if(m === "GET") return json(doc ? [{versao, dados: doc}] : []);
    const body = JSON.parse(r.request().postData()); doc = body.dados; versao++; return json([{versao}]);
  }
  if(t === "regras" && m === "GET") return json([]);
  if(t === "regras"){ regrasGravadas.push(...JSON.parse(r.request().postData())); return r.fulfill({status: 201}); }
  if(t === "robo") return json([{ultima_leitura: "2026-11-29T21:00:00Z", detalhe: "conectado"}]);
  if(t === "mensagens"){
    if(m === "PATCH"){ patches.push(JSON.parse(r.request().postData())); msg.situacao = patches.at(-1).situacao; return r.fulfill({status: 204}); }
    if(u.search.includes("situacao=in")) return json(msg.situacao === "conferir" ? [msg] : []);
    return json([{situacao: "lancado"}, {situacao: "lancado"}, {situacao: msg.situacao}]);
  }
  r.continue();
});
await ctx.addInitScript(() => localStorage.setItem("financeiro-sessao", JSON.stringify({access_token: "x", refresh_token: "y", expira: Date.now() + 9e6})));
await p.goto("http://localhost:8765/");
await p.waitForSelector("#whats");
await p.waitForFunction(() => /1 a conferir/.test(document.querySelector("#whats").textContent));
assert(/2 lançados/.test(await p.getAttribute("#whats", "title")));
await p.click("#whats");
await p.waitForSelector("#conferir section");
await p.click("#conferir button:text('Aceitar')");
assert(/sem categoria/.test(await p.textContent("#conferir section p")), "deveria pedir categoria");
const sel = p.locator("#conferir section select");
const [cat, st] = await p.evaluate(() => { const d = orcamentoApp.dados(); return [d.categorias.find(c => c.pai).id, d.status.find(s => s.nome === "Concluído").id]; });
await sel.nth(2).selectOption(cat); await sel.nth(3).selectOption(st);
await p.click("#conferir button:text('Aceitar')");
await p.waitForFunction(() => ![...document.querySelectorAll("#conferir section")].some(s => /Aceitar/.test(s.textContent)));
assert.strictEqual(patches.at(-1).situacao, "aceito");
assert.deepStrictEqual(regrasGravadas.map(x => x.palavra), ["farmacia sao joao"]);   // categoria escolhida ao aceitar vira regra
const it = await p.evaluate(() => orcamentoApp.dados().meses.find(m => m.nome === "Novembro").itens[0]);
assert.strictEqual(it.nome, "Farmácia São João"); assert.strictEqual(it.valor, 77.79); assert.strictEqual(it.cat, cat);
await p.waitForFunction(() => /^WhatsApp$/.test(document.querySelector("#whats").textContent));
for(let i = 0; i < 40 && !(doc && JSON.stringify(doc).includes("Farmácia São João")); i++) await p.waitForTimeout(250);
assert(doc && doc.meses.some(m => m.nome === "Novembro" && m.itens.some(i => i.nome === "Farmácia São João")), "deveria ter subido ao banco");
await p.keyboard.press("Escape"); await p.setViewportSize({width: 390, height: 800}); await p.click("#whats"); await p.waitForSelector("#conferir p");
const larg = await p.evaluate(() => document.documentElement.scrollWidth); assert(larg <= 390, "sem rolagem lateral no celular: " + larg);
assert.deepStrictEqual(erros, []);
console.log("conferir: ok (corrigir → aceitar → lançado no mês, mensagem marcada, enviado ao banco; cabe no celular)");
await b.close();
