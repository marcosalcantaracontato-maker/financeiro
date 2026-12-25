// O que dá para tirar é o guardado de fato (nunca o "vou guardar" de meses futuros); sonho realizado não recebe dinheiro.
import assert from "assert";
import { abrirSite, docBase } from "./site.mjs";
const cx = (id, nome, o = {}) => ({ id, nome, hex: "#2F4E7A", meta: 1000, prazo: "", inicial: 0, pai: null, grupo: null, tipo: "sonho", horizonte: "curto", ...o });
const mes = (id, nome, itens) => ({ id, nome, tipo: "real", entrada: 1000, entradas: [{ nome: "Salário", valor: 1000 }], baseSaidas: false, sobraAnterior: "nao", transferencias: [], itens });
const g = (status) => ({ nome: "Guardado para Viagem", valor: 200, cat: "k", status, cx: "s1" });
const doc = docBase({ versao: 12, caixinhas: [cx("s1", "Viagem"), cx("s2", "Feito", { fim: { data: "2026-12-20", valor: 90, mes: "m1", resgate: 0, pendentes: [] } })],
  meses: [mes("m1", "Janeiro", [{ nome: "Aluguel", valor: 500, cat: "k", status: "p" }, g("c")]), mes("m2", "Fevereiro", [g("p")]), mes("m3", "Março", [g("p")])] });
const s = await abrirSite(doc);
try{
  const p = s.page;
  await p.click('#tLista .tCx[data-cx="s1"] button:text("Tirar…")');
  const tudo = await p.evaluate(() => [...document.querySelectorAll(".pop *")].map(e => e.textContent).find(t => /^tudo ·/.test(t)).replace(/\s/g, " "));
  assert.strictEqual(tudo, "tudo · R$ 200,00");
  await p.keyboard.press("Escape");
  // menu da linha: guardar para… não oferece o sonho realizado
  await p.locator("#tabConta tbody tr").first().locator("button.pegar").press("Enter");
  await p.click(".pop button:has-text('Guardar para um sonho ou investimento…')");
  await p.waitForFunction(() => /Novo sonho/.test((document.querySelector(".pop") || {}).innerText || ""));
  const opcoes = await p.evaluate(() => [...document.querySelectorAll(".pop button")].map(b => b.textContent));
  assert(opcoes.some(t => /Viagem/.test(t)) && !opcoes.some(t => /Feito/.test(t)), JSON.stringify(opcoes));
  assert.deepStrictEqual(s.erros, []);
  console.log("guardado-de-fato: ok");
} finally { await s.fechar(); }
