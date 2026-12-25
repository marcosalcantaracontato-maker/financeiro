// Regras puras de Sonhos e Investimentos (sonhos.js): tipo, seção, saldo, comprei e reabrir.
import assert from "assert";
import { createRequire } from "module";
const S = createRequire(import.meta.url)("../sonhos.js");
const st = [{id:"p", nome:"Pendente", modo:"conta"}, {id:"c", nome:"Concluído", modo:"pago"}, {id:"a", nome:"Adiado", modo:"adiado"}, {id:"x", nome:"Cancelado", modo:"fora"}];
const cx = (o = {}) => ({id:"s1", nome:"Máquina", hex:"#111111", meta:2000, prazo:"", inicial:100, pai:null, grupo:null, tipo:"sonho", horizonte:"", ...o});
const mes = (id, o = {}) => ({id, nome:id, tipo:"real", entrada:1000, entradas:[{nome:"Salário", valor:1000}], transferencias:[], itens:[{nome:"", valor:0, cat:null, status:null}], ...o});
const guardado = (valor, status) => ({nome:"Guardado", valor, cat:"k", status, cx:"s1"});
const novo = () => ({status: st, categorias:[{id:"k", nome:"Casa"}], caixinhas:[cx()], meses:[
  mes("jan", {itens:[guardado(300, "c"), guardado(200, "p"), {nome:"", valor:0, cat:null, status:null}], entradas:[{nome:"Salário", valor:1000}, {nome:"Volta", valor:50, cx:"s1"}], entrada:1050}),
  mes("fev"), mes("sim", {tipo:"cenario", itens:[guardado(999, "c")]})]});

// campos: padrões e valores inválidos
assert.deepStrictEqual(S.campos({}), {tipo:"sonho", horizonte:""});
assert.deepStrictEqual(S.campos({tipo:"investimento", horizonte:"longo"}), {tipo:"investimento", horizonte:"longo"});
assert.deepStrictEqual(S.campos({tipo:"x", horizonte:"amanha", fim:{data:"ontem"}}), {tipo:"sonho", horizonte:""});
const fimOk = {data:"2026-12-25", valor:1900, mes:"jan", resgate:350, pendentes:[{mes:"jan", nome:"Guardado", valor:200, status:"p"}]};
assert.deepStrictEqual(S.campos({fim:fimOk}).fim, fimOk);

// seção: pelo prazo quando existe (vencido = curto), senão pelo horizonte, senão "sem"
const sec = (prazo, horizonte = "") => S.secao(cx({prazo, horizonte}), "2026-12");
assert.deepStrictEqual([sec("2027-03"), sec("2027-04"), sec("2027-12"), sec("2028-01"), sec("2026-10"), sec("", "longo"), sec("2027-01", "longo"), sec("")],
  ["curto", "medio", "medio", "longo", "curto", "longo", "curto", "sem"]);

// saldo: todos os meses reais; cenário não conta; pendente fica à parte
let d = novo();
assert.deepStrictEqual(S.saldo(d, d.caixinhas[0]), {efetivo:350, aGuardar:200});
// sub herda o tipo da mãe e soma nela
d = novo(); d.caixinhas[0].tipo = "investimento"; d.caixinhas.push(cx({id:"s2", nome:"Sub", pai:"s1", inicial:40, tipo:"sonho"}));
assert.strictEqual(S.tipoDe(d, d.caixinhas[1]), "investimento");
assert.deepStrictEqual(S.saldo(d, d.caixinhas[0]), {efetivo:390, aGuardar:200});
// grupos: só principais; realizados e investimentos à parte
d = novo(); d.caixinhas.push(cx({id:"i1", nome:"Reserva", tipo:"investimento"}), cx({id:"s3", nome:"Carro", horizonte:"longo"}), cx({id:"s4", nome:"Feito", fim:fimOk}));
const g = S.grupos(d, "2026-12"), ids = l => l.map(c => c.id);
assert.deepStrictEqual([ids(g.curto), ids(g.medio), ids(g.longo), ids(g.sem), ids(g.realizados), ids(g.investimentos)], [[], [], ["s3"], ["s1"], ["s4"], ["i1"]]);

// comprei: tira o guardado de fato, lança a compra paga, cancela o "vou guardar" e marca o fim
d = novo(); const antes = JSON.stringify(d);
let r = S.comprar(d, d.caixinhas[0], {mesId:"fev", valor:1900, cat:"k", data:"2026-12-25"});
assert(r.ok, JSON.stringify(r));
const fev = d.meses[1];
assert.deepStrictEqual(fev.entradas[1], {nome:"Sonho realizado: Máquina", valor:350, cx:"s1"});
assert.strictEqual(fev.entrada, 1350);
assert.deepStrictEqual(fev.itens[0], {nome:"Máquina", valor:1900, cat:"k", status:"c", det:{ref:"comprei:s1", data:"2026-12-25", natureza:"despesa"}});
assert.strictEqual(fev.itens[1].nome, "");                                   // a linha em branco continua no fim
assert.strictEqual(d.meses[0].itens[1].status, "x");                          // o "vou guardar" virou Cancelado
assert.deepStrictEqual(d.caixinhas[0].fim, {data:"2026-12-25", valor:1900, mes:"fev", resgate:350, pendentes:[{mes:"jan", nome:"Guardado", valor:200, status:"p"}]});
assert.deepStrictEqual(S.saldo(d, d.caixinhas[0]), {efetivo:0, aGuardar:0});
assert(!S.comprar(d, d.caixinhas[0], {mesId:"fev", valor:1, cat:"k", data:"2026-12-25"}).ok);   // já realizado
// reabrir devolve tudo como era
assert(S.reabrir(d, d.caixinhas[0]).ok);
assert.strictEqual(JSON.stringify(d), antes);

// nada guardado: não cria entrada de resgate, só a despesa
d = novo(); d.caixinhas[0].inicial = 0; d.meses[0].itens = [{nome:"", valor:0, cat:null, status:null}]; d.meses[0].entradas = [{nome:"Salário", valor:1000}];
assert(S.comprar(d, d.caixinhas[0], {mesId:"jan", valor:500, cat:"k", data:"2026-12-25"}).ok);
assert.deepStrictEqual([d.meses[0].entradas.length, d.meses[0].itens[0].valor, d.caixinhas[0].fim.resgate], [1, 500, 0]);
// guardado maior que o valor pago: resgata tudo
d = novo(); assert(S.comprar(d, d.caixinhas[0], {mesId:"jan", valor:100, cat:"k", data:"2026-12-25"}).ok);
assert.strictEqual(d.meses[0].entradas.at(-1).valor, 350);
// recusas: cenário, mês inexistente, valor inválido, investimento, sub, sonho com subs
const nao = (f, o = {}) => { const x = novo(); f(x); const q = S.comprar(x, x.caixinhas[0], {mesId:"jan", valor:10, cat:"k", data:"2026-12-25", ...o}); assert(!q.ok && q.erro, JSON.stringify(q)); };
nao(() => {}, {mesId:"sim"}); nao(() => {}, {mesId:"nao-existe"}); nao(() => {}, {valor:0});
nao(x => { x.caixinhas[0].tipo = "investimento"; });
nao(x => { x.caixinhas.push(cx({id:"s2", pai:"s1"})); });
// reabrir depois de renomear o sonho: a entrada do resgate sai mesmo assim (acha pela ligação e pelo valor, não pelo nome)
d = novo(); const antes2 = JSON.parse(JSON.stringify(d));
assert(S.comprar(d, d.caixinhas[0], {mesId:"fev", valor:1900, cat:"k", data:"2026-12-25"}).ok);
d.caixinhas[0].nome = "Lava e seca";
r = S.reabrir(d, d.caixinhas[0]);
assert(r.ok && !r.aviso, JSON.stringify(r));
antes2.caixinhas[0].nome = "Lava e seca";
assert.strictEqual(JSON.stringify(d), JSON.stringify(antes2));
// entrada do resgate editada à mão: reabre, mas avisa que ela ficou no mês
d = novo(); assert(S.comprar(d, d.caixinhas[0], {mesId:"fev", valor:1900, cat:"k", data:"2026-12-25"}).ok);
d.meses[1].entradas[1].valor = 300;
r = S.reabrir(d, d.caixinhas[0]);
assert(r.ok && /entrada/i.test(r.aviso || ""), JSON.stringify(r));
// compra sem data válida é recusada sem tocar em nada
d = novo(); const antes3 = JSON.stringify(d);
assert(!S.comprar(d, d.caixinhas[0], {mesId:"fev", valor:1900, cat:"k", data:""}).ok && JSON.stringify(d) === antes3);
console.log("sonhos: ok");
