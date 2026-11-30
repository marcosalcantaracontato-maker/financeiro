// Teste ponta a ponta contra o Supabase real: login, sincronismo entre 2 aparelhos, edição offline simultânea.
// Abre 2 janelas; você entra (marcos + senha) nas duas; o resto é automático.
// Uso: site servido em http://localhost:8765 (python -m http.server 8765) e depois: node teste/e2e.mjs
import { chromium } from "playwright";
import assert from "assert";
const SITE = "http://localhost:8765/";
const espera = ms => new Promise(r => setTimeout(r, ms));
async function ate(f, ms = 20000){ const t = Date.now(); while(Date.now() - t < ms){ const v = await f().catch(() => null); if(v) return v; await espera(300); } throw new Error("tempo esgotado"); }
const exe = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe";
const erros = [];

/* lê o banco com a própria sessão do aparelho (mesmo acesso do site) */
const banco = p => p.evaluate(async () => {
  const s = JSON.parse(localStorage.getItem("financeiro-sessao"));
  const src = [...document.scripts].find(x => /nuvem\.js/.test(x.src)).src;
  const txt = await (await fetch(src)).text();
  const SB = txt.match(/var SB = "([^"]+)"/)[1], K = txt.match(/CHAVE_PUB = "([^"]+)"/)[1];
  const r = await fetch(SB + "/rest/v1/orcamento?id=eq.principal&select=versao,dados", {headers: {apikey: K, Authorization: "Bearer " + s.access_token}});
  return (await r.json())[0] || null;
});
const lancar = (p, nome, valor) => p.evaluate(([n, v]) => { const d = orcamentoApp.dados(); const m = d.meses.find(x => x.id === d.ativo); m.itens.push({nome: n, valor: v, cat: null, status: null}); orcamentoApp.aplicar(d); }, [nome, valor]);
const nomes = p => p.evaluate(() => { const d = orcamentoApp.dados(); return d.meses.find(x => x.id === d.ativo).itens.map(i => i.nome).filter(Boolean).sort(); });

// 1. sem sessão: login cobre o app; senha errada é recusada
const hl = await chromium.launch({executablePath: exe});
const z = await (await hl.newContext()).newPage();
await z.goto(SITE);
assert(await z.isVisible("#login"), "login deveria aparecer");
await z.fill("#login input[name=u]", "marcos"); await z.fill("#login input[name=s]", "senha-errada-123"); await z.click("#login button");
await z.waitForFunction(() => /incorretos/.test(document.querySelector("#login p").textContent));
await hl.close();
console.log("1 ok: login exigido e senha errada recusada");

// 2. duas janelas = dois aparelhos; você entra nas duas
const b = await chromium.launch({executablePath: exe, headless: false});
async function aparelho(nome, x){
  const ctx = await b.newContext({viewport: {width: 640, height: 700}});
  const p = await ctx.newPage(); p.on("pageerror", e => erros.push(nome + ": " + e.message));
  await p.goto(SITE);
  await p.evaluate(n => { document.title = "APARELHO " + n + " — entre aqui"; }, nome);
  return {ctx, p};
}
const A = await aparelho("A"), B = await aparelho("B");
console.log("AGUARDANDO LOGIN nas duas janelas (até 10 min)…");
await ate(() => A.p.evaluate(() => !!localStorage.getItem("financeiro-sessao")), 600000);
console.log("A entrou");
await ate(() => banco(A.p), 30000);
await ate(() => B.p.evaluate(() => !!localStorage.getItem("financeiro-sessao")), 600000);
console.log("B entrou");
const r0 = await banco(A.p);
assert.strictEqual(r0.dados.categorias.length, 295); assert.strictEqual(r0.dados.meses.length, 1);
console.log("2 ok: banco criado zerado (295 categorias, 1 mês), versão", r0.versao);

// 3. B fica offline e lança; A lança ao mesmo tempo
await ate(async () => (await B.p.textContent("#nuvem")).includes("Nuvem "));
await B.ctx.setOffline(true);
await lancar(B.p, "TESTE mercado offline", 50);
await lancar(A.p, "TESTE luz", 120);
await ate(async () => (await banco(A.p)).dados.meses[0].itens.some(i => i.nome === "TESTE luz"));
await espera(2500);
assert(/Sem internet/.test(await B.p.textContent("#nuvem")), "B deveria mostrar sem internet");
await B.ctx.setOffline(false); await B.p.evaluate(() => dispatchEvent(new Event("online")));
await ate(async () => { const it = (await banco(A.p)).dados.meses[0].itens.map(i => i.nome); return it.includes("TESTE luz") && it.includes("TESTE mercado offline"); });
console.log("3 ok: B offline + A ao mesmo tempo → os dois lançamentos no banco");

// 4. A recebe o de B sem recarregar; recarregar B mantém tudo
await A.p.evaluate(() => dispatchEvent(new Event("online")));
await ate(async () => (await nomes(A.p)).includes("TESTE mercado offline"));
await B.p.reload(); await espera(2000);
const esperado = ["TESTE luz", "TESTE mercado offline"];
assert.deepStrictEqual(await nomes(B.p), esperado);
assert.deepStrictEqual(await nomes(A.p), esperado);
console.log("4 ok: os dois aparelhos iguais depois de sincronizar");

// 5. limpa os lançamentos de teste pelo próprio app (sincroniza o mês vazio de novo)
await A.p.evaluate(() => { const d = orcamentoApp.dados(); d.meses.forEach(m => { m.itens = m.itens.filter(i => !/^TESTE /.test(i.nome)); if(!m.itens.length) m.itens.push({nome: "", valor: 0, cat: null, status: null}); }); orcamentoApp.aplicar(d); });
await ate(async () => !(await banco(A.p)).dados.meses[0].itens.some(i => /^TESTE /.test(i.nome)));
await B.p.evaluate(() => dispatchEvent(new Event("online")));
await ate(async () => !(await nomes(B.p)).length);
console.log("5 ok: lançamentos de teste removidos do banco e dos dois aparelhos");
console.log(erros.length ? "ERROS JS: " + erros.join(" | ") : "sem erros de JavaScript");
await b.close();
