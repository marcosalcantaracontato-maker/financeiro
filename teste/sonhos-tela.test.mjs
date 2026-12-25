// Telas de Sonhos e Investimentos: seções de prazo, cartão com guardado/falta, alternador, Comprei e Reabrir, celular.
import assert from "assert";
import { abrirSite, docBase } from "./site.mjs";
const cx = (id, nome, o = {}) => ({ id, nome, hex: "#2F4E7A", meta: 0, prazo: "", inicial: 0, pai: null, grupo: null, tipo: "sonho", horizonte: "", ...o });
const agora = new Date(), prazoCurto = new Date(agora.getFullYear(), agora.getMonth() + 2, 1);
const aaaamm = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
const base = () => docBase({ versao: 12,
  caixinhas: [cx("s1", "Máquina de Lavar", { meta: 2000, prazo: aaaamm(prazoCurto), inicial: 350 }), cx("s2", "Carro", { meta: 60000, horizonte: "longo" }),
    cx("i1", "Reserva", { tipo: "investimento", inicial: 1000 })],
  meses: [{ id: "m1", nome: "Janeiro", tipo: "real", entrada: 1000, entradas: [{ nome: "Salário", valor: 1000 }], baseSaidas: false, sobraAnterior: "nao", transferencias: [],
      itens: [{ nome: "Aluguel", valor: 500, cat: "k", status: "p" }] },
    { id: "m2", nome: "Plano B", tipo: "cenario", entrada: 0, entradas: [{ nome: "Entrada", valor: 0 }], baseSaidas: false, sobraAnterior: "nao", transferencias: [], itens: [{ nome: "", valor: 0, cat: null, status: null }] }] });
const txt = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].map(e => e.textContent.replace(/\s+/g, " ").trim()), sel);

let s = await abrirSite(base());
try{
  const p = s.page;
  // trilho abre em Sonhos, por seção, sem o investimento
  assert.strictEqual(await p.getAttribute("#tVista button[data-v=sonhos]", "aria-pressed"), "true");
  const secoes = await txt(p, "#tLista .tSec");
  assert(secoes.length === 2 && /^Curto prazo/.test(secoes[0]) && /^Longo prazo/.test(secoes[1]), JSON.stringify(secoes));
  assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll("#tLista .tCx")].map(e => e.dataset.cx)), ["s1", "s2"]);
  const cartao = (await txt(p, '#tLista .tCx[data-cx="s1"]'))[0];
  assert(/R\$ 350,00/.test(cartao) && /de R\$ 2\.000,00/.test(cartao) && /falta R\$ 1\.650,00/.test(cartao), cartao);
  assert(await p.isHidden("#btnVida"), "Gestão da Vida fora da tela");
  // Investimentos mostra só o investimento
  await p.click("#tVista button[data-v=investimentos]");
  assert.deepStrictEqual(await p.evaluate(() => [...document.querySelectorAll("#tLista .tCx")].map(e => e.dataset.cx)), ["i1"]);
  assert(/R\$ 1\.000,00/.test((await txt(p, "#tTotal"))[0]));
  await p.click("#tVista button[data-v=sonhos]");
  // Comprei: só meses reais; lança a compra, tira o guardado, vai para Realizados
  await p.click('#tLista .tCx[data-cx="s1"] button:text("Comprei…")');
  const meses = await p.evaluate(() => [...document.querySelectorAll('.campoForm')].find(l => /mês/i.test(l.firstChild.textContent)).querySelectorAll("option").length);
  assert.strictEqual(meses, 1, "cenário não recebe a compra");
  await p.fill('.campoForm:has-text("Valor pago") input', "1900");
  await p.selectOption('.campoForm:has-text("Categoria") select', "k");
  await p.click('.rodape button:text("Comprei")');
  let d = await s.doc(), m1 = d.meses[0];
  assert.deepStrictEqual([d.caixinhas[0].fim.valor, d.caixinhas[0].fim.resgate, d.caixinhas[0].fim.mes], [1900, 350, "m1"]);
  assert(m1.entradas.some(e => e.cx === "s1" && e.valor === 350) && m1.itens.some(i => i.nome === "Máquina de Lavar" && i.valor === 1900 && i.status === "c" && i.cat === "k"));
  assert((await txt(p, "#tLista .tSec")).some(t => /^Realizados/.test(t)));
  assert(/por R\$ 1\.900,00/.test((await txt(p, '#tLista [data-cx="s1"]'))[0]));
  // Reabrir desfaz tudo
  await p.click('#tLista [data-cx="s1"] button:text("Reabrir")');
  d = await s.doc();
  assert(!d.caixinhas[0].fim && d.meses[0].entradas.length === 1 && d.meses[0].itens.every(i => i.nome !== "Máquina de Lavar"));
  // painel completo: mesma vista, com título e botão de criar do tipo certo
  await p.click("#tPainel");
  assert.strictEqual((await txt(p, "#caixas h2"))[0], "Sonhos");
  assert(/Curto prazo/.test((await txt(p, "#listaCaixas"))[0]) && !/Reserva/.test((await txt(p, "#listaCaixas"))[0]));
  assert.strictEqual((await txt(p, "#novaCaixa"))[0], "Novo sonho");
  // novo sonho pelo painel: nasce na seção escolhida
  await p.click("#novaCaixa");
  await p.fill('.campoForm:has-text("Nome") input', "Monitor");
  await p.fill('.campoForm:has-text("Preço") input', "650");
  await p.selectOption('.campoForm:has-text("Seção") select', "medio");
  await p.click('.rodape button:text("Criar")');
  d = await s.doc();
  assert.deepStrictEqual(d.caixinhas.filter(c => c.nome === "Monitor").map(c => [c.tipo, c.horizonte, c.meta]), [["sonho", "medio", 650]]);
  assert.deepStrictEqual(s.erros, []);
} finally { await s.fechar(); }

// celular: barra com Sonhos e Investimentos, nada estoura a largura
s = await abrirSite(base(), { largura: 390, altura: 844 });
try{
  const p = s.page;
  assert(await p.isVisible("#fSonhos") && await p.isVisible("#fInvest"));
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390), "sem rolagem lateral no celular");
  await p.click("#fInvest");
  assert.strictEqual((await txt(p, "#caixas h2"))[0], "Investimentos");
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390 && [...document.querySelectorAll("#caixas .visao.seg button")].every(b => b.scrollWidth <= b.clientWidth + 1)), "alternador cabe no celular");
  assert.deepStrictEqual(s.erros, []);
  console.log("sonhos-tela: ok");
} finally { await s.fechar(); }
