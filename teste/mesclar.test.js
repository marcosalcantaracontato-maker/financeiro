const assert = require("assert");
const m = require("../mesclar.js");
const it = (n, v) => ({nome:n, valor:v, cat:null, status:null});
const base = {ativo:"m1", meses:[{id:"m1", nome:"Jan", itens:[it("a",1), it("b",2), it("c",3)]}], vida:[{id:"v1", nome:"sonho"}]};
const c = x => JSON.parse(JSON.stringify(x));

// 1. bot adiciona no fim, usuário edita um item: os dois ficam, sem duplicar
let L = c(base); L.meses[0].itens[2].valor = 30;
let R = c(base); R.meses[0].itens.push(it("novo", 9));
let r = m(base, L, R);
assert.deepStrictEqual(r.meses[0].itens.map(i=>i.nome+i.valor), ["a1","b2","c30","novo9"]);

// 2. edições em itens vizinhos nos dois lados
L = c(base); L.meses[0].itens[0].valor = 10;
R = c(base); R.meses[0].itens[1].valor = 20;
assert.deepStrictEqual(m(base, L, R).meses[0].itens.map(i=>i.valor), [10, 20, 3]);

// 3. mesmo item editado nos dois lados: os dois ficam (nada se perde)
L = c(base); L.meses[0].itens[0].valor = 11;
R = c(base); R.meses[0].itens[0].valor = 12;
assert.deepStrictEqual(m(base, L, R).meses[0].itens.map(i=>i.valor).sort(), [11, 12, 2, 3].sort());

// 4. apagado de um lado, intocado do outro: fica apagado; apagado de um lado e editado do outro: fica a edição
L = c(base); L.meses[0].itens.splice(1, 1);
R = c(base); R.meses[0].itens[0].nome = "A";
assert.deepStrictEqual(m(base, L, R).meses[0].itens.map(i=>i.nome), ["A", "c"]);
L = c(base); L.meses[0].itens.splice(1, 1);
R = c(base); R.meses[0].itens[1].valor = 99;
assert.deepStrictEqual(m(base, L, R).meses[0].itens.map(i=>i.nome+i.valor), ["a1","b99","c3"]);

// 5. listas com id: mês novo em cada lado, vida editada de um lado e mês renomeado do outro
L = c(base); L.meses.push({id:"m2", nome:"Fev", itens:[]}); L.vida[0].nome = "sonho grande";
R = c(base); R.meses.push({id:"m3", nome:"Mar", itens:[]}); R.meses[0].nome = "Janeiro";
r = m(base, L, R);
assert.deepStrictEqual(r.meses.map(x=>x.nome).sort(), ["Fev","Janeiro","Mar"]);
assert.strictEqual(r.vida[0].nome, "sonho grande");

// 6. remoto apagou mês que local não mexeu: some; sem base (primeiro login): união
L = c(base); R = c(base); R.meses = []; R.vida = [];
r = m(base, L, R); assert.strictEqual(r.meses.length, 0);
r = m(undefined, {meses:[{id:"x", itens:[it("l",1)]}]}, {meses:[{id:"y", itens:[]}]});
assert.deepStrictEqual(r.meses.map(x=>x.id).sort(), ["x","y"]);

// 7. itens duplicados idênticos (duas corridas de Uber iguais) contam certo
const b2 = {itens:[it("uber",20)]};
r = m(b2, {itens:[it("uber",20), it("uber",20)]}, {itens:[it("uber",20), it("pao",5)]});
assert.deepStrictEqual(r.itens.map(i=>i.nome), ["uber","uber","pao"]);
console.log("mesclar: ok");
