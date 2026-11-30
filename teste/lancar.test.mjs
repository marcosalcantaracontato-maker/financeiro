// lancar.js produz dados que o próprio app aceita e mantém (rodado dentro do app, sem login nem banco)
import { chromium } from "playwright";
import { pathToFileURL } from "url";
import assert from "assert";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage(); const erros = []; p.on("pageerror", e => erros.push(e.message));
await p.goto(pathToFileURL("index.html").href); await p.addScriptTag({path: "lancar.js"});
const r = await p.evaluate(() => {
  const d = orcamentoApp.dados(), sub = d.categorias.find(c => c.pai), st = d.status.find(s => s.nome === "Concluído"), pend = d.status.find(s => s.nome === "Pendente");
  const its = [
    {destino:"mes", mes:"novembro", nome:"Mercado", valor:42.9, cat:sub.id, status:st.id, descricao:"nota fiscal"},
    {destino:"mes", mes:"Dezembro", nome:"Luz", valor:120, cat:sub.id, status:pend.id, venc:"2026-12-10"},
    {destino:"vida", nome:"Viagem ao Japão", cat:sub.id, status:pend.id, natureza:"objetivo", valor:15000},
    {destino:"entrada", mes:"Novembro", nome:"Salário", valor:2283.76, cat:"", status:""},
  ];
  const probl = its.map(i => lancamentos.problemas(d, i)), ruim = lancamentos.problemas(d, {destino:"mes", mes:"Nov", nome:"", valor:0, cat:"x", status:"y"});
  lancamentos.lancar(d, its, "WhatsApp 29/11 · ref ABC123");
  const valido = orcamentoApp.valido(d), ok = orcamentoApp.aplicar(d), depois = orcamentoApp.dados();
  return {probl, ruim, valido, ok, meses: depois.meses.map(m => m.nome + ":" + m.itens.filter(i => i.nome).map(i => i.nome + "=" + i.valor + (i.det && i.det.venc ? "@" + i.det.venc : "")).join(",")),
    vida: depois.vida.map(v => v.nome + "/" + (v.det && v.det.natureza) + "/" + v.valor), ref: depois.meses[0].itens[0].det && depois.meses[0].itens[0].det.ref, data: depois.meses[0].itens[0].det.data,
    entradas: depois.meses[0].entradas, entrada: depois.meses[0].entrada,
    ja: lancamentos.jaLancado(depois, "WhatsApp 29/11 · ref ABC123"), nao: lancamentos.jaLancado(depois, "ref OUTRO")};
});
assert.deepStrictEqual(r.probl, [[], [], [], []]);
assert.deepStrictEqual(r.entradas, [{nome:"Salário", valor:2283.76}]); assert.strictEqual(r.entrada, 2283.76);
assert.deepStrictEqual(r.ruim.sort(), ["categoria inexistente", "mês inválido", "sem nome", "sem valor", "status inexistente"].sort());
assert(r.valido && r.ok);
assert.deepStrictEqual(r.meses, ["Novembro:Mercado=42.9", "Dezembro:Luz=120@2026-12-10"]);   // "Novo mês" vazio virou Novembro; Dezembro criado
assert.deepStrictEqual(r.vida, ["Viagem ao Japão/objetivo/15000"]);
assert.strictEqual(r.ref, "WhatsApp 29/11 · ref ABC123"); assert(r.ja && !r.nao);
assert.deepStrictEqual(erros, []);
console.log("lancar: ok");
await b.close();
