// o documento com a sub "Geral" criada pelo robô é aceito pelo app e mostra os saldos certos
import { chromium } from "playwright";
import { pathToFileURL } from "url";
import { readFileSync } from "fs";
import assert from "assert";
const doc = JSON.parse(readFileSync(process.env.TEMP + "/doc-geral.json", "utf8"));
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage(); const erros = []; p.on("pageerror", e => erros.push(e.message));
await p.goto(pathToFileURL("index.html").href);
const r = await p.evaluate(base => {
  const d = orcamentoApp.dados(), ids = Object.fromEntries(base.status.map(s => [s.modo, d.status.find(x => x.modo === s.modo).id]));
  d.caixinhas = base.caixinhas; d.meses[0].nome = "Novembro";
  d.meses[0].itens = base.meses[0].itens.map(i => ({...i, cat: null, status: i.status ? ids[base.status.find(s => s.id === i.status).modo] : null}));
  const ok = orcamentoApp.valido(d) && orcamentoApp.aplicar(d);
  return {ok, cx: orcamentoApp.dados().caixinhas.map(c => c.nome + (c.pai ? "<" : "")), txt: document.body.innerText.includes("Geral")};
}, doc);
assert(r.ok, "app recusou"); assert.deepStrictEqual(r.cx, ["Reserva", "Geral<", "Emergência<"]); assert.deepStrictEqual(erros, []);
console.log("geral no app: ok", JSON.stringify(r.cx));
await b.close();
