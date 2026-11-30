// "Por grupo e categoria": o mesmo valor não aparece repetido; quem se divide mostra total discreto
import { chromium } from "playwright";
import { pathToFileURL } from "url";
import assert from "assert";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage({viewport:{width:1100, height:1400}, reducedMotion:"reduce"}); const erros = []; p.on("pageerror", e => erros.push(e.message));
await p.goto(pathToFileURL("index.html").href); await p.evaluate(() => { document.getElementById("login").style.display = "none"; });
await p.evaluate(() => {
  const d = orcamentoApp.dados(), pago = d.status.find(s => s.modo === "pago").id, por = n => d.categorias.find(c => c.nome === n);
  const it = (nome, valor, cat) => ({nome, valor, cat: por(cat).id, status: pago});
  d.meses[0].entradas = [{nome:"Salário", valor:5000}]; d.meses[0].entrada = 5000;
  d.meses[0].itens = [it("Bar", 100, "Bares e Passeios"), it("Mercado", 500, "Supermercado"), it("Luz", 200, "Energia Elétrica"), it("Uber", 100, "Transporte Público"), it("Avulso", 50, "Despesas Pessoais e Domésticas")];
  orcamentoApp.aplicar(d);
});
await p.waitForTimeout(1500);
const espaco = t => t.split(/\s+/).join(" ");   /* o valor em reais usa espaço que não quebra */
const linhas = (await p.evaluate(() => [...document.querySelectorAll("#porCat .lin:not(.cab)")].filter(l => getComputedStyle(l).display !== "none")
  .map(l => (l.classList.contains("totalD") ? "TOTAL " : "") + l.querySelector(".nm").textContent + " = " + l.querySelector(".n").textContent))).map(espaco);
assert.deepStrictEqual(linhas, [
  "TOTAL Manutenção › Despesas Pessoais e Domésticas = R$ 850,00",
  "(sem subcategoria) = R$ 50,00", "Supermercado = R$ 500,00", "Energia Elétrica = R$ 200,00", "Transporte Público = R$ 100,00",
  "Qualidade de Vida › Lazer e Entretenimento › Bares e Passeios = R$ 100,00"]);
await p.locator("#porCat").screenshot({path: process.env.TEMP + "/porcat2.png"});
assert.deepStrictEqual(erros, []);
console.log("porcat: ok");
await b.close();
