// O site não apaga o que não conhece: uma chave nova no documento (gravada pelo robô ou por uma versão futura)
// sobrevive a ser carregada, validada e regravada.
import assert from "assert";
import { abrirSite, docBase } from "./site.mjs";
const s = await abrirSite(docBase({ futuro: { a: 1, l: [1, 2] } }));
try{
  assert.deepStrictEqual((await s.doc()).futuro, { a: 1, l: [1, 2] });
  await s.page.evaluate(() => orcamentoApp.aplicar(orcamentoApp.dados()));     /* outra volta por prepararDados */
  assert.deepStrictEqual((await s.doc()).futuro, { a: 1, l: [1, 2] });
  assert.deepStrictEqual(s.erros, []);
  console.log("preservar: ok");
} finally { await s.fechar(); }

// campo desconhecido dentro de uma caixinha também sobrevive
const s2 = await abrirSite(docBase({ caixinhas: [{ id: "c1", nome: "Viagem", hex: "#2F4E7A", meta: 0, prazo: "", inicial: 0, pai: null, grupo: null, amanha: { z: [3] } }] }));
try{
  assert.deepStrictEqual((await s2.doc()).caixinhas[0].amanha, { z: [3] });
  await s2.page.evaluate(() => orcamentoApp.aplicar(orcamentoApp.dados()));
  assert.deepStrictEqual((await s2.doc()).caixinhas[0].amanha, { z: [3] });
  console.log("preservar (caixinha): ok");
} finally { await s2.fechar(); }
