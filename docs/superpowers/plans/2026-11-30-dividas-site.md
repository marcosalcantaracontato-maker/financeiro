# Dívidas (parte 1: site) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dívidas no site, em lista própria, com alternância Caixinhas | Dívidas no trilho e no painel.

**Architecture:** Contas e limpeza em `dividas.js` (UMD como `tetos.js`, vira `window.dividasCalc`; o robô usa na parte 2).
Tela dentro do `index.html`, ao lado do código das caixinhas, reaproveitando `formulario`, `popup`, `comDesfazer`,
`avisoRapido`, `statusPara`, `modoDoItem`, `mesesReaisAte`. O código das caixinhas não muda de comportamento.

**Tech Stack:** JS puro no navegador; testes `node teste/<arquivo>` com `assert` + Playwright (padrão de `teste/tetos.test.mjs`).

**Spec:** `docs/superpowers/specs/2026-11-30-dividas-design.md`

## Global Constraints
- Dívida nunca entra em conta de caixinha (total guardado, reserva, menus de caixinha).
- Aumento não mexe na sobra do mês. Pagamento é saída normal (mexe).
- Sem juros automáticos.
- Ordem: em aberto em cima (mais nova primeiro, por `criada`), quitadas embaixo.
- Item liga a `cx` **ou** `dv`, nunca aos dois.
- Meses de cenário não contam.
- Textos em português; comentários no estilo do arquivo.

## Review Focus
1. Arquivo/nuvem antigo sem `dividas` → abre normal, lista vazia (teste na Task 2).
2. Dívida excluída com itens ligados → itens ficam, sem `dv` (Task 2).
3. Pagamento "a pagar" cobrindo o total → "quitação prevista", não "Quitada" (Task 1).
4. Ligar à dívida um item que estava numa caixinha → perde o `cx` (Task 4).
5. Mês de cenário com pagamento ligado → não reduz o "falta" (Task 1).

---

### Task 1: `dividas.js` — contas e limpeza

**Files:** Create `dividas.js`, `teste/dividas.test.mjs`

**Interfaces — Produces** (`window.dividasCalc` / `module.exports`):
- `limpar(lista, okMes) -> Divida[]` — `{id, nome, hex, valor≥0, prazo:"AAAA-MM"|"", criada:ISO, aumentos:[{mes, valor>0}]}`; descarta aumento com `mes` que `okMes(id)` recusa.
- `situacao(doc, dv, ateMesId?) -> {total, pago, aPagar, aumentos, falta, previstoFalta, estado:"aberta"|"prevista"|"quitada", meses:[{m, pago, aPagar, aumento}]}`
  - total = valor + Σ aumentos (em meses reais até `ateMesId`); pago/aPagar pelos itens `it.dv===dv.id` com modo `pago`/`conta` (status sem `modo` = `conta`, como `tetos.js`); falta = total − pago; previstoFalta = falta − aPagar; estado: falta ≤ 0.005 → quitada; previstoFalta ≤ 0.005 → prevista; senão aberta.
- `ordenar(doc, lista) -> Divida[]` — abertas/previstas primeiro por `criada` desc; quitadas depois por `criada` desc.
- `totalFalta(doc, ateMesId?) -> number` — Σ max(0, falta) das não quitadas.

- [ ] Teste: dívida 7000 + aumento 1000; pagos 3000 pago + 2000 conta → total 8000, falta 5000, previstoFalta 3000, aberta; +3000 conta → prevista; trocar para pago → quitada; item ligado em mês `tipo:"cenario"` não conta; `ordenar` põe quitada mais nova abaixo de aberta mais velha; `limpar([{valor:"x", aumentos:[{mes:"zz", valor:5}]}], id=>id!=="zz")` → valor 0, aumentos [].
- [ ] Rodar `node teste/dividas.test.mjs` → falha (módulo não existe).
- [ ] Implementar `dividas.js`.
- [ ] Rodar → `dividas (contas): ok`.
- [ ] Commit `feat: contas das dívidas (dividas.js)`.

### Task 2: dados no `index.html`

**Files:** Modify `index.html` (script tag perto da linha 1262; `estado` ~1297; `mesLimpo` ~6545; `prepararDados` ~6719; `aplicarDados` ~6746; `novoMes` ~1955); Test: `teste/dividas.test.mjs` (parte Playwright)

**Interfaces — Produces:** `estado.dividas`; `item.dv`; `dividaDe(id)`; `excluirDivida(dv)` (confirma, solta `dv` dos itens, com `comDesfazer`).

- [ ] Teste (Playwright, como `tetos.test.mjs`): `orcamentoApp.aplicar` de doc sem `dividas` → `dados().dividas` é `[]`; doc com dívida e item `dv` → sobrevive a recarregar; item com `dv` inexistente → `dv` some; item com `cx` e `dv` → fica só `dv`; "Novo mês copiando" leva o `dv`.
- [ ] Rodar → falha.
- [ ] Implementar: `<script src="dividas.js">`; `n.dividas = dividasCalc.limpar(...)` (sem o módulo: copia intacto, como `tetos`); `mesLimpo` ganha `resolverDv`; `aplicarDados` define `estado.dividas`; `novoMes` copia `dv`; `limparRefsVida` não muda.
- [ ] Rodar → ok; rodar os testes antigos de `teste/*.test.*` → todos passam.
- [ ] Commit `feat: dívidas nos dados do app`.

### Task 3: trilho, painel e régua

**Files:** Modify `index.html` (trilho HTML ~1224, painel `#caixas` ~1233, régua ~1086, `desenharTrilho` ~5987, `desenharCaixas` ~5827, `calcular` ~3446 onde atualiza `rgCaixas`)

**Interfaces — Consumes:** Task 1 (`situacao`, `ordenar`, `totalFalta`), Task 2 (`estado.dividas`, `excluirDivida`).
**Produces:** `novaDivida(ancora)`, `pagarDivida(ancora, dv)`, `aumentarDivida(ancora, dv)`, `ajustarDivida(ancora, dv)`, `abrirDividas(foco?)`; vista atual em `vistaTrilho` ("caixinhas"|"dividas", lembrada em `localStorage` com try/catch).

- [ ] Teste Playwright: alternar para Dívidas mostra "Nova dívida" e esconde caixinhas; criar "Nubank" 7000; Pagar 500 "Já paguei" → item no mês com `dv`, nome "Pagamento da dívida Nubank", categoria Quitação de Dívidas, sobra cai 500; Aumentar 1000 → falta 7500 e sobra igual; régua "Dívidas" mostra R$ 7.500,00; dívida quitada vai para baixo com "Quitada"; Excluir pede confirmação e some.
- [ ] Rodar → falha.
- [ ] Implementar. Cartão do trilho: nome, falta pagar, barra pago/total, "Pagar…" e "Aumentar…"; prazo → "R$ X/mês". Painel: + Ajustar, Lançamentos (tabela Mês | Pago | A pagar | Aumento | Falta), Excluir. Pagar = mesmo formulário do `guardarEm` (valor, mês, "Já paguei/Vou pagar", repetir); categoria padrão via nome `/quita[cç][aã]o de d[ií]vidas/i`. Aumentar: valor + mês real. Célula da régua some quando `totalFalta` = 0.
- [ ] Rodar → ok; testes antigos ok.
- [ ] Commit `feat: dívidas no trilho, painel e régua`.

### Task 4: linha do lançamento

**Files:** Modify `index.html` (etiqueta ~2496, menu do item ~3067)

- [ ] Teste Playwright: item com `dv` mostra etiqueta "Dívida · Nubank"; menu "Ligar a uma dívida…" liga e remove `cx`; "Desligar da dívida" remove `dv` com Desfazer.
- [ ] Rodar → falha.
- [ ] Implementar (mesmo padrão de `cxTag` e `menuLigarCaixa`); ligar a caixinha remove `dv`.
- [ ] Rodar → ok; todos os testes ok.
- [ ] Commit `feat: ligar lançamentos a dívidas`.

Parte 2 (robô) tem plano próprio depois desta.
