// Ajudante dos testes de tela: sobe um servidor próprio com a raiz do projeto numa porta livre, abre o Chromium
// com o banco simulado (o site carrega o documento recebido como se viesse da nuvem) e devolve a página.
import { chromium } from "playwright";
import http from "http";
import { readFile } from "fs/promises";
import { existsSync } from "fs";
import path from "path";
import { fileURLToPath } from "url";
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml" };
const CHROME = process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe";

/* documento mínimo válido no formato pedido (padrão 11): um mês real, cinco status, uma categoria */
export function docBase(extra = {}){
  return { versao: 11, ativo: "m1", grupos: [], vida: [], dividas: [], caixinhas: [],
    categorias: [{ id: "k", nome: "Casa", hex: "#2F4E7A", grupo: null, pai: null }],
    status: [{ id: "p", nome: "Pendente", hex: "#D98E3A", modo: "conta" }, { id: "c", nome: "Concluído", hex: "#4E9A6B", modo: "pago" },
      { id: "a", nome: "Adiado", hex: "#9333EA", modo: "adiado" }, { id: "x", nome: "Cancelado", hex: "#888888", modo: "fora" }],
    meses: [{ id: "m1", nome: "Janeiro", tipo: "real", entrada: 1000, entradas: [{ nome: "Salário", valor: 1000 }], baseSaidas: false, sobraAnterior: "nao", transferencias: [],
      itens: [{ nome: "Aluguel", valor: 500, cat: "k", status: "p" }] }], ...extra };
}

/* servidor próprio com a raiz do projeto, numa porta livre */
export async function servir(){
  const srv = http.createServer(async (req, res) => {
    const u = decodeURIComponent(new URL(req.url, "http://x").pathname), f = path.join(RAIZ, u === "/" ? "index.html" : u);
    if(!f.startsWith(RAIZ) || !existsSync(f)){ res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TIPOS[path.extname(f)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(await readFile(f));
  });
  await new Promise(ok => srv.listen(0, "127.0.0.1", ok));
  return { url: "http://127.0.0.1:" + srv.address().port + "/", fechar: () => new Promise(ok => { srv.closeAllConnections(); srv.close(ok); }) };
}
export const navegador = () => chromium.launch(existsSync(CHROME) ? { executablePath: CHROME } : {});

export async function abrirSite(doc, { largura = 1440, altura = 900, esperar = true } = {}){
  const srv = await servir();
  const b = await navegador();
  const ctx = await b.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: "block" }), page = await ctx.newPage(), erros = [];
  page.on("pageerror", e => erros.push(e.message));
  let versao = 1, banco = doc;
  await ctx.route("**/rest/v1/**", r => {
    const t = new URL(r.request().url()).pathname.split("/").pop(), m = r.request().method();
    const json = x => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(x) });
    if(t === "orcamento"){
      if(m === "GET") return json([{ versao, dados: banco }]);
      banco = JSON.parse(r.request().postData()).dados; versao++; return json([{ versao }]);
    }
    if(t === "robo") return json([{ ultima_leitura: new Date().toISOString(), detalhe: "conectado" }]);
    return json([]);
  });
  await ctx.route("**/auth/v1/**", r => r.fulfill({ status: 200, contentType: "application/json", body: "{}" }));
  await ctx.addInitScript(() => localStorage.setItem("financeiro-sessao", JSON.stringify({ access_token: "x", refresh_token: "y", expira: Date.now() + 9e6 })));
  await page.goto(srv.url);
  if(esperar) await page.waitForFunction(id => window.orcamentoApp && orcamentoApp.dados().meses.some(m => m.id === id), doc.meses[0].id, { timeout: 15000 });
  return { page, erros, gravacoes: () => versao - 1, doc: () => page.evaluate(() => orcamentoApp.dados()), banco: () => banco,
    fechar: async () => { await b.close(); await srv.fechar(); } };
}
