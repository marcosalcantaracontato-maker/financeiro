// Documento gravado por uma versão mais nova do app: este site não consegue ler e NUNCA pode gravar por cima dele.
import assert from "assert";
import { abrirSite, docBase } from "./site.mjs";
const futuro = docBase({ versao: 99, novidade: { x: 1 } });
const s = await abrirSite(futuro, { esperar: false });
try{
  await s.page.waitForTimeout(6000);                       // tempo de sobra para a primeira sincronização (1,5 s) e uma repetição
  assert.strictEqual(s.gravacoes(), 0, "o site gravou por cima de um documento mais novo");
  assert.deepStrictEqual(s.banco(), futuro);
  assert(/atualiz|recarreg/i.test(await s.page.evaluate(() => document.body.innerText + " " + [...document.querySelectorAll("[title]")].map(e => e.title).join(" "))), "avisa que o app está desatualizado");
  console.log("versao-futura: ok");
} finally { await s.fechar(); }
