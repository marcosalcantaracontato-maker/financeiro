// Data do lançamento no site: item digitado ganha a data de hoje; itens já existentes não mudam; nada muda na linha
import { chromium } from "playwright";
import { pathToFileURL } from "url";
import assert from "assert";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage(); const erros = []; p.on("pageerror", e => erros.push(e.message));
await p.goto(pathToFileURL("index.html").href);
await p.evaluate(() => { const l = document.getElementById("login"); if(l) l.style.display = "none"; });
// item "antigo" (como se viesse do banco/arquivo), sem data
await p.evaluate(() => { const d = orcamentoApp.dados(); d.meses[0].itens.unshift({nome:"Antigo", valor:10, cat:null, status:null}); orcamentoApp.aplicar(d); });
const campo = p.locator("tbody tr td .txt").last();
await campo.click(); await campo.fill("Padaria"); await p.keyboard.press("Tab");
await p.keyboard.type("12"); await p.keyboard.press("Tab"); await p.waitForTimeout(600);
const r = await p.evaluate(() => { const its = orcamentoApp.dados().meses[0].itens; const h = new Date(); const iso = h.getFullYear() + "-" + String(h.getMonth() + 1).padStart(2, "0") + "-" + String(h.getDate()).padStart(2, "0");
  return {padaria: (its.find(i => i.nome === "Padaria") || {}).det, antigo: its.find(i => i.nome === "Antigo").det, iso, meta: document.querySelectorAll("tbody .metaIt").length}; });
assert.deepStrictEqual(r.padaria, {data: r.iso}, JSON.stringify(r));
assert.strictEqual(r.antigo, undefined);
assert.strictEqual(r.meta, 0, "a data não pode acender a linha de detalhes");
// a referência escondida e a data passam por salvar/abrir sem sumir
const ok = await p.evaluate(() => { const d = orcamentoApp.dados(); d.meses[0].itens[0].det = {ref:"WhatsApp · ref X", data:"2026-11-28"}; orcamentoApp.aplicar(d); return orcamentoApp.dados().meses[0].itens[0].det; });
assert.deepStrictEqual(ok, {ref:"WhatsApp · ref X", data:"2026-11-28"});
assert.deepStrictEqual(erros, []);
console.log("data: ok");
await b.close();
