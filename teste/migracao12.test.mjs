// Formato 12: caixinha ganha tipo/horizonte/fim sem tocar em nenhum lançamento, e o guardado não muda com o mês aberto.
import assert from "assert";
import { abrirSite, docBase } from "./site.mjs";
const item = (valor, cx, status = "c") => ({ nome: "Guardado", valor, cat: "k", status, cx });
const mes = (id, nome, itens, tipo = "real") => ({ id, nome, tipo, entrada: 1000, entradas: [{ nome: "Salário", valor: 1000 }], baseSaidas: false, sobraAnterior: "nao", transferencias: [], itens });
const cx = (id, nome, o = {}) => ({ id, nome, hex: "#2F4E7A", meta: 0, prazo: "", inicial: 0, pai: null, grupo: null, ...o });
const v11 = docBase({ caixinhas: [cx("c1", "Viagem"), cx("c1a", "Hotel", { pai: "c1", inicial: 40 }), cx("c2", "Reserva", { meta: 500 })],
  meses: [mes("m1", "Janeiro", [item(100, "c2"), item(30, "c1a")]), mes("m2", "Fevereiro", [item(50, "c2")]), mes("m3", "Simulação", [item(999, "c2")], "cenario")] });
const saldos = p => p.evaluate(() => Object.fromEntries([...document.querySelectorAll("#tLista .tCx")].map(e => [e.dataset.cx, e.querySelector(".salT").textContent.replace(/\s/g, " ")])));

let s = await abrirSite(v11);
try{
  const d = await s.doc();
  assert.strictEqual(d.versao, 12);
  assert.deepStrictEqual(d.caixinhas.map(c => [c.id, c.tipo, c.horizonte, "fim" in c]), [["c1", "sonho", "", false], ["c1a", "sonho", "", false], ["c2", "sonho", "", false]]);
  assert.deepStrictEqual(d.meses.map(m => [m.itens, m.entradas, m.transferencias]), v11.meses.map(m => [m.itens, m.entradas, m.transferencias]));   // nada tocado
  const noPrimeiro = await saldos(s.page);
  await s.page.click("#abas .aba:has-text('Fevereiro')");
  const noUltimo = await saldos(s.page);
  assert.deepStrictEqual(noPrimeiro, noUltimo);                               // o guardado não depende do mês aberto
  assert.strictEqual(noPrimeiro.c2, "R$ 150,00");
  assert.strictEqual(noPrimeiro.c1, "R$ 70,00");
  assert.deepStrictEqual(s.erros, []);
} finally { await s.fechar(); }

// tipo, horizonte e fim gravados sobrevivem a recarregar; sub fica com o tipo da mãe; valores inválidos caem no padrão
const fim = { data: "2026-12-25", valor: 90, mes: "m1", resgate: 0, pendentes: [] };
const v12 = docBase({ versao: 12, caixinhas: [cx("i1", "Reserva", { tipo: "investimento" }), cx("i1a", "Sub", { pai: "i1", tipo: "sonho" }),
  cx("s1", "Carro", { tipo: "sonho", horizonte: "longo" }), cx("s2", "Feito", { tipo: "sonho", fim }), cx("s3", "Torto", { tipo: "qualquer", horizonte: "nunca" })] });
s = await abrirSite(v12);
try{
  const c = (await s.doc()).caixinhas;
  assert.deepStrictEqual(c.map(x => [x.id, x.tipo, x.horizonte]), [["i1", "investimento", ""], ["i1a", "investimento", ""], ["s1", "sonho", "longo"], ["s2", "sonho", ""], ["s3", "sonho", ""]]);
  assert.deepStrictEqual(c[3].fim, fim);
  assert.deepStrictEqual(s.erros, []);
  console.log("migracao12: ok");
} finally { await s.fechar(); }
