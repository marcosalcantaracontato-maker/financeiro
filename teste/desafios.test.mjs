// Desafios: contas (desafios.js) e a tela (coluna à esquerda, botão, formulário, marcar dias)
import assert from "assert";
import { createRequire } from "module";
import { chromium } from "playwright";
import { pathToFileURL } from "url";
const D = createRequire(import.meta.url)("../desafios.js");
const doc = {status:[{id:"c", modo:"pago"}, {id:"x", modo:"fora"}], grupos:[{id:"g", nome:"Qualidade de Vida"}],
  categorias:[{id:"k", nome:"Alimentação", grupo:"g", pai:null}, {id:"s", nome:"Delivery", grupo:null, pai:"k"}],
  meses:[{nome:"Dezembro", tipo:"real", itens:[
    {nome:"iFood pizza", valor:60, cat:"s", status:"c", det:{data:"2026-12-05"}},
    {nome:"Mercado", valor:200, cat:"k", status:"c", det:{data:"2026-12-07"}},
    {nome:"iFood cancelado", valor:40, cat:"s", status:"x", det:{data:"2026-12-10"}},
    {nome:"Sem data", valor:30, cat:"s", status:"c"}]}]};
const agora = new Date(2026, 11, 20, 12);
const sem = {id:"a", nome:"Sem delivery", tipo:"sem", inicio:"2026-12-01", meta:30, alvo:"s", palavra:""};
let s = D.situacao(doc, sem, agora);
assert.deepStrictEqual([s.atual, s.recorde, s.concluido, s.ultimaQuebra.nome], [15, 15, false, "iFood pizza"]);   // quebrou dia 05; cancelado e sem data não contam
assert.strictEqual(D.situacao(doc, {...sem, alvo:"", palavra:"ifood"}, agora).atual, 15);
assert.strictEqual(D.situacao(doc, {...sem, alvo:"k"}, agora).atual, 13);   // categoria mãe pega o Mercado do dia 07
assert.strictEqual(D.situacao(doc, {...sem, meta:10}, agora).concluido, true);
const hab = {id:"b", nome:"Academia", tipo:"marcar", inicio:"2026-12-01", meta:20, dias:["2026-12-15", "2026-12-17", "2026-12-18", "2026-12-19"]};
s = D.situacao(doc, hab, agora);
assert.deepStrictEqual([s.total, s.atual, s.recorde, s.hojeFeito], [4, 3, 3, false]);   // sequência viva termina ontem
assert.strictEqual(D.situacao(doc, {...hab, dias:[...hab.dias, "2026-12-20"]}, agora).atual, 4);
assert.deepStrictEqual(D.quebrados({...doc, desafios:[sem]}, {nome:"iFood", valor:30, cat:"s", status:"c"}).map(x => x.id), ["a"]);
assert.strictEqual(D.limpar([{nome:"x", tipo:"sem", inicio:"2026-12-01", alvo:"zz"}], a => a !== "zz"), null);   // sem alvo válido nem palavra: cai
console.log("desafios (contas): ok");

const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage({viewport:{width:1600, height:900}}); const erros = []; p.on("pageerror", e => erros.push(e.message));
const abrir = async () => { await p.goto(pathToFileURL("index.html").href); await p.evaluate(() => { const l = document.getElementById("login"); if(l) l.style.display = "none"; }); };
await abrir();
assert(await p.isVisible("#trilhoE") && await p.isVisible("#trilho"), "duas colunas em tela larga");
assert(/Criar o primeiro/.test(await p.textContent("#trilhoE")));
await p.click("#trilhoE button:text('Novo desafio')");
await p.fill("#desafioForm input >> nth=0", "Sem delivery");
await p.fill("#desafioForm input[placeholder^='Ex.: ifood']", "ifood");
await p.click("#desafioForm button:text('Criar')");
await p.waitForFunction(() => /Sem Delivery/.test(document.getElementById("trilhoE").innerText));
assert(/0 dias/.test(await p.textContent("#trilhoE")));
await p.click("#trilhoE button:text('Novo desafio')");
await p.fill("#desafioForm input >> nth=0", "Academia"); await p.selectOption("#desafioForm select >> nth=0", "marcar");
await p.click("#desafioForm button:text('Criar')");
await p.waitForSelector("#trilhoE .dfDias button.hoje");
await p.click("#trilhoE .dfDias button.hoje");
await p.waitForFunction(() => document.querySelector("#trilhoE .dfDias button.hoje").classList.contains("on"));
assert(/1 dia/.test(await p.textContent("#trilhoE")));
assert.strictEqual(await p.textContent("#fDesafios"), "Desafios · 2");
await p.screenshot({path: process.env.TEMP + "/desafios-largo.png"});
await abrir();   // recarregou: continua
const l = await p.evaluate(() => orcamentoApp.dados().desafios.map(x => x.nome + ":" + x.tipo + ":" + (x.dias || []).length));
assert.deepStrictEqual(l, ["Sem Delivery:sem:0", "Academia:marcar:1"]);
p.on("dialog", d => d.accept());
await p.click("#trilhoE .nomeT:text('Academia')"); await p.click("#desafioForm button:text('Excluir')");
await p.waitForFunction(() => !/Academia/.test(document.getElementById("trilhoE").innerText));
await p.setViewportSize({width:390, height:800});
assert(!(await p.isVisible("#trilhoE")), "coluna some no celular");
await p.click("#fDesafios"); await p.waitForSelector("#desafios .tCx");
assert.strictEqual(await p.evaluate(() => document.documentElement.scrollWidth <= 390), true);
assert.deepStrictEqual(erros, []);
console.log("desafios (site): ok");
await b.close();
