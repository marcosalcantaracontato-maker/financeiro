// Confere o site publicado: abre, mostra login, sem erros, e abre de novo sem internet (service worker).
import { chromium } from "playwright";
import assert from "assert";
const URL_ = process.argv[2];
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const ctx = await b.newContext(), p = await ctx.newPage(), erros = [];
p.on("pageerror", e => erros.push(e.message));
await p.goto(URL_); await p.waitForSelector("#login");
await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForTimeout(1500);
const cats = await p.evaluate(() => orcamentoApp.dados().categorias.length);
await ctx.setOffline(true); await p.reload(); await p.waitForSelector("#login");
const offCats = await p.evaluate(() => orcamentoApp.dados().categorias.length);
const m = await b.newPage({viewport: {width: 390, height: 844}, isMobile: true});
await m.goto(URL_).catch(()=>{});
assert.strictEqual(cats, 295); assert.strictEqual(offCats, 295); assert.deepStrictEqual(erros, []);
console.log("publicado ok: login aparece, 295 categorias, abre offline, sem erros JS");
await b.close();
