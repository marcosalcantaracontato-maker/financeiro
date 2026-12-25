# Sonhos e Investimentos — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar a área Caixinhas por Sonhos (com seções de prazo e "Comprei") e Investimentos, no site e no robô, sem perder nenhum dado.

**Architecture:** caixinha ganha `tipo`, `horizonte` e `fim`; a lógica nova e pura mora em `sonhos.js` (UMD, `window.sonhosCalc` no site, `require` no robô, como `dividas.js`). O site filtra o trilho e o painel de caixinhas por tipo; o robô passa a usar o mesmo cálculo de saldo.

**Tech Stack:** JavaScript puro (site estático, sem build), Node para robô e testes, Playwright 1.58 para testes de tela, Supabase REST.

**Spec:** `docs/superpowers/specs/2026-12-25-sonhos-investimentos-design.md`

## Global Constraints

- Sem biblioteca nova. Sem framework.
- `VERSAO` do documento sobe de 11 para 12; campo novo entra primeiro no site.
- Nenhum lançamento, entrada ou transferência existente muda de valor na migração.
- Repositório público: nenhum dado pessoal, chave ou valor real no código ou nos testes.
- Textos de tela e do robô em português; respostas do robô começam com "🤖 Assistente:" (já garantido por `robo.mjs`).
- Prazos: curto = até 3 meses; médio = até 12 meses; longo = acima.
- Número principal de um sonho/investimento = guardado de fato (efetivo); "a guardar" aparece à parte.

## Review Focus

1. "Comprei" com R$ 0 guardado: não cria entrada de resgate; só a despesa.
2. Guardado maior que o valor pago: resgata o saldo inteiro; a diferença vira sobra do mês.
3. Prazo já vencido (mês anterior ao atual): seção "curto", nunca erro nem seção vazia.
4. "Comprei" só oferece meses reais; cenário nunca recebe a compra.
5. Documento antigo (v11) com caixinha sem `tipo` e com subcaixinhas: abre, sub herda o tipo da mãe, saldo igual ao de antes.

---

### Task 1: Arrumação (etapa 0)

**Files:**
- Create: `teste/site.mjs` (ajudante: sobe servidor http próprio numa porta livre servindo a raiz, abre Chromium, simula `**/rest/v1/**` e `**/auth/v1/**` com um documento recebido, devolve `{page, doc(), fechar()}`), `teste/rodar.mjs`, `teste/preservar.test.mjs`
- Modify: `index.html` (`prepararDados`, ~6968–7046), `package.json` (`scripts.test`), `whatsapp/package.json` (remover `@whiskeysockets/baileys`)

**Interfaces:**
- Produces: `abrirSite(doc, {largura, altura}) → Promise<{page, doc: () => objeto gravado por último, fechar}>` em `teste/site.mjs`; `npm test`.

- [ ] **Step 1:** escrever `teste/preservar.test.mjs`: abre o site com um documento v11 mínimo acrescido de `futuro: {a: 1}` no primeiro nível; força uma gravação (`orcamentoApp.aplicar(orcamentoApp.dados())` ou edição de um nome); afirma `doc().futuro` igual a `{a: 1}`.
- [ ] **Step 2:** rodar `node teste/preservar.test.mjs` → falha (campo some).
- [ ] **Step 3:** em `prepararDados`, depois de montar `n`, copiar (clone profundo) toda chave de `d` que não esteja em `n` nem seja `versao`/`ativo`/`trocaAuto`. Conferir onde `ativo` e `versao` são tratados para não duplicar.
- [ ] **Step 4:** `teste/rodar.mjs`: roda em sequência todo `teste/*.test.mjs` e `teste/mesclar.test.js`, imprime o resumo e sai com código 1 se algum falhar. `package.json`: `"test": "node teste/rodar.mjs"`. Migrar `conferir.test.mjs` para usar `teste/site.mjs` (deixa de precisar da porta 8765).
- [ ] **Step 5:** `npm test` → tudo verde.
- [ ] **Step 6:** commit `chore: site preserva campos desconhecidos; npm test roda tudo; baileys estável`, incluindo as mudanças soltas de `whatsapp/robo.mjs`, `whatsapp/package.json`, `whatsapp/package-lock.json`.

### Task 2: `sonhos.js` — regras puras

**Files:**
- Create: `sonhos.js`, `teste/sonhos.test.mjs`

**Interfaces:**
- Produces (todas em `sonhosCalc` / `module.exports`):
  - `campos(c) → {tipo, horizonte, fim?}`: `tipo` ∈ `"sonho"|"investimento"` (inválido ou ausente → `"sonho"`); `horizonte` ∈ `"curto"|"medio"|"longo"|""`; `fim` só se `{data: "AAAA-MM-DD", valor ≥ 0, mes: string, resgate ≥ 0}` válido.
  - `tipoDe(doc, cx) → "sonho"|"investimento"`: o da mãe quando `cx.pai`.
  - `secao(cx, hojeAAAAMM) → "curto"|"medio"|"longo"|"sem"`: com `prazo`, pela diferença em meses (≤3 curto, ≤12 médio, >12 longo; vencido = curto); sem prazo, `horizonte`; sem os dois, `"sem"`.
  - `saldo(doc, cx) → {efetivo, aGuardar}`: todos os meses com `tipo !== "cenario"`, somando subs; `efetivo = inicial + pagos − resgates ± transferências`; `aGuardar` = itens ligados em modo `conta`.
  - `grupos(doc, hojeAAAAMM) → {curto:[], medio:[], longo:[], sem:[], realizados:[], investimentos:[]}`: só caixinhas principais; realizados = sonhos com `fim`.
  - `comprar(doc, cx, {mesId, valor, cat, data}) → {ok, erro?}`: exige sonho principal sem subs, sem `fim`, mês real existente, `valor > 0`. Se `efetivo > 0`, acrescenta em `m.entradas` `{nome: "Sonho realizado: <nome>", valor: efetivo, cx: cx.id}` e recalcula `m.entrada`. Acrescenta em `m.itens` (antes das linhas em branco do fim) `{nome: cx.nome, valor, cat, status: <id do primeiro status de modo "pago">, det: {ref: "comprei:" + cx.id, data, natureza: "despesa"}}`. Itens ligados em modo `conta` passam para o primeiro status de modo `fora`, guardando os ids originais não é possível (itens não têm id): marcar cada um com `det.ref = "adiado-por-comprei:" + cx.id` para o `reabrir`. Grava `cx.fim = {data, valor, mes: mesId, resgate: efetivo}`.
  - `reabrir(doc, cx) → {ok}`: remove o item `det.ref === "comprei:" + cx.id`, remove de `fim.mes` a entrada com `cx === cx.id` e `valor === fim.resgate` e nome "Sonho realizado: …", devolve ao primeiro status de modo `conta` os itens marcados e limpa a marca, apaga `cx.fim`.

- [ ] **Step 1:** escrever `teste/sonhos.test.mjs` cobrindo: `campos` (padrões e inválidos); `secao` com hoje `"2026-12"`: prazo `2027-03` → curto, `2027-04` → médio, `2027-12` → médio, `2028-01` → longo, `2026-10` → curto, sem prazo + horizonte `longo` → longo, nada → sem; `saldo` com item pago 300, item pendente 200, resgate 50, inicial 100, um mês cenário com item pago 999 → `{efetivo: 350, aGuardar: 200}`; sub herda tipo e soma na mãe; `comprar` com 350 guardados e valor 1900 → entrada 350, item 1900 pago, pendente vira fora, `fim` gravado, `saldo.efetivo === 0`; os casos 1, 2 e 4 do Review Focus; `reabrir` devolve o documento idêntico ao de antes do `comprar` (comparar JSON).
- [ ] **Step 2:** `node teste/sonhos.test.mjs` → falha (módulo não existe).
- [ ] **Step 3:** implementar `sonhos.js` no formato UMD de `dividas.js`.
- [ ] **Step 4:** `node teste/sonhos.test.mjs` → passa.
- [ ] **Step 5:** commit `feat: sonhos.js — tipo, seção, saldo, comprei e reabrir`.

### Task 3: Site — dados v12

**Files:**
- Modify: `index.html` (`VERSAO` 1331; `cxLimpa` 6819; `ajustarHierarquiaCx` 6826; `saldoProprio`/`saldoCaixa` 4501–4530; `<script src>` dos módulos), `teste/` novo `migracao12.test.mjs`
- Conferir: `mesLimpo` (6840–6871) mantém `det.ref` de itens (necessário para o "Comprei").

**Interfaces:**
- Consumes: `sonhosCalc.campos`, `sonhosCalc.saldo`.
- Produces: caixinhas no estado com `tipo`, `horizonte`, `fim`; `saldoCaixa(cx)` continua devolvendo `{efetivo, previsto, meses, …}`, agora somando todos os meses reais (o parâmetro `ateMes` deixa de limitar).

- [ ] **Step 1:** `teste/migracao12.test.mjs` com `abrirSite`: documento v11 com duas caixinhas (uma com sub), itens ligados em dois meses reais e um cenário, mês aberto = o primeiro. Afirma: documento gravado tem `versao: 12`; toda caixinha principal tem `tipo: "sonho"`; itens, entradas e transferências idênticos aos de entrada; o total exibido de cada caixinha é o mesmo com o primeiro e com o último mês aberto; `tipo: "investimento"` gravado sobrevive a um recarregar.
- [ ] **Step 2:** rodar → falha.
- [ ] **Step 3:** `VERSAO = 12` (comentário v12); `cxLimpa` mescla `sonhosCalc.campos(c)`; `ajustarHierarquiaCx` copia o tipo da mãe para a sub; `saldoProprio` usa todos os meses reais; incluir `<script src="sonhos.js">` junto dos outros módulos.
- [ ] **Step 4:** `npm test` → verde.
- [ ] **Step 5:** commit `feat: formato 12 — caixinha com tipo, horizonte e fim; saldo soma todos os meses reais`.

### Task 4: Site — telas

**Files:**
- Modify: `index.html`: barra (`#fCaixas` 1120 → `#fSonhos` e `#fInvest`), trilho (1248–1256 e `desenharTrilho` 6041), painel `#caixas` (1258–1266 e `desenharCaixas` 5881, `blocoCaixa` 5919), `camposCaixa` 5636, `novaCaixa` 5690, `ajustarCaixa`, etapa 4 do mês (2287–2298), "Criar caixinhas" do modo Marcar vários (`#selCriar`, ~6452), `#btnVida` 1064, alternador do painel `#dividas` (1269), textos que dizem "caixinha" ao usuário; CSS só o necessário.
- Create: `teste/sonhos-tela.test.mjs`

**Interfaces:**
- Consumes: `sonhosCalc.grupos`, `secao`, `comprar`, `reabrir`, `tipoDe`.
- Produces: `vistaTrilho` ∈ `"sonhos"|"investimentos"|"dividas"` (padrão `"sonhos"`); o painel `#caixas` mostra a vista escolhida.

Decisões fixas:
- Alternador de três lados nos três lugares (trilho, painel `#caixas`, painel `#dividas`): Sonhos | Investimentos | Dívidas.
- Sonhos: cabeçalhos "Curto prazo · até 3 meses", "Médio prazo · até 1 ano", "Longo prazo", "Sem prazo", "Realizados"; seção vazia não aparece. Cada cabeçalho com "guardado de preço" somado.
- Cartão de sonho: nome; `efetivo` "de" preço; barra; "falta R$ X" ou "pronto para comprar"; "+ R$ Y a guardar" quando `aGuardar > 0`; "R$ Z por mês até mm/aa" quando há prazo e falta; botões Guardar, Tirar, Comprei, Editar. Realizado: "comprado em dd/mm/aaaa por R$ X" e botão Reabrir.
- Investimento: nome; `efetivo`; meta e barra se `meta > 0`; "+ a guardar"; botões Guardar, Tirar, Editar.
- Total do topo (trilho e painel): soma dos `efetivo` da vista; subtítulo com o "a guardar".
- Formulário de sonho: Nome, Preço, Seção (Curto/Médio/Longo/Sem prazo), Prazo (opcional; "com prazo, a seção acompanha a data"), Já tenho guardado hoje, Cor. De investimento: Nome, Meta (opcional), Já tenho guardado hoje, Cor. Editar inclui "Tipo" (Sonho/Investimento). Sem campo Grupo; sem "dentro de…" para sonho.
- "Comprei": formulário com Mês (só meses reais; padrão `mesRealPadrao()`), Valor pago (padrão = preço), Categoria (padrão: a do último item ligado ao sonho, senão vazia e obrigatória). Usa `comDesfazer`. Sonho com subs: botão desligado com `title` "Sonho com subcaixinhas: junte as subs antes de marcar como comprado".
- `#selCriar` passa a "Virar sonho…"; cria sonhos com preço = valor e seção "curto".
- Etapa 4 do mês: menu com cabeças "Sonhos" e "Investimentos"; "Nova caixinha…" vira "Novo sonho…" e "Novo investimento…".
- `#btnVida` ganha `hidden`; nada mais da Gestão da Vida muda.
- Barra: `#fCaixas` vira dois botões `#fSonhos` ("Sonhos") e `#fInvest` ("Investimentos"), mostrando o total como hoje.

- [ ] **Step 1:** `teste/sonhos-tela.test.mjs` com `abrirSite` (1440×900): documento v12 com um sonho de prazo curto com 350 guardados e preço 2000, um sonho sem prazo e horizonte longo, um investimento com 1000. Afirma: trilho abre em Sonhos com as seções "Curto prazo" e "Longo prazo" e sem o investimento; o cartão mostra "R$ 350,00" e "falta R$ 1.650,00"; alternar para Investimentos mostra só o investimento; `#btnVida` invisível; clicar Comprei, valor 1900, confirmar → documento gravado tem `fim.valor === 1900`, entrada de 350 e item de 1900 no mês real, e a tela mostra "Realizados"; clicar Reabrir → documento igual ao inicial nesses pontos; nenhum `pageerror`. Repetir abertura em 390×844 e afirmar que nenhum botão do alternador ultrapassa a largura da tela (`scrollWidth <= clientWidth` do `body`).
- [ ] **Step 2:** rodar → falha.
- [ ] **Step 3:** implementar na ordem: alternador e filtro por tipo → seções e cartões → formulários → Comprei/Reabrir → Virar sonho, etapa 4, barra, `#btnVida`.
- [ ] **Step 4:** `npm test` → verde. Tirar prints (PC e celular) das vistas Sonhos e Investimentos com o documento do teste e olhar: nada cortado, nada sobreposto.
- [ ] **Step 5:** commit `feat: Sonhos e Investimentos no lugar de Caixinhas (seções, Comprei, Realizados)`.

### Task 5: Robô

**Files:**
- Modify: `whatsapp/caixas.mjs`, `whatsapp/conversa.mjs` (AJUDA, `atalho`, `CAIXA`, `ITEM.destino`, `SISTEMA`, `prompt`, `linhas`, `executar`), `teste/` novo `sonhos-robo.test.mjs`; ajustar asserts de testes existentes que esperam o saldo previsto.

**Interfaces:**
- Consumes: `sonhosCalc` via `createRequire("../sonhos.js")`.
- Produces: `X.saldo(doc, cx) → {efetivo, aGuardar}`; `X.texto` mostra efetivo e, se houver, "· + R$ Y a guardar"; `X.textoTodas(doc, tipo?)` em seções para sonhos; operações de `CAIXA`: `op` ganha `"comprar"`, e os campos `tipo` (`""|"sonho"|"investimento"`) e `horizonte` (`""|"curto"|"medio"|"longo"`).

Decisões fixas:
- `criar` sem `tipo` → sonho. `comprar`: `cx`, `valor` (−1 = usa o preço), no mês atual (`C.mesAtual`); sem mês atual → responde que o mês não existe; categoria: a do último item ligado, senão a primeira que casar `/aquisi|bens|compra/i`, senão pergunta.
- Atalhos sem Claude: `sonhos`, `meus sonhos` → sonhos; `investimentos`, `meus investimentos` → investimentos; `caixinhas` → os dois.
- `destino: "vida"` sai do esquema e do texto do sistema; `linhas()` deixa de listar `doc.vida`. Instrução nova: desejo de compra → `caixinha` op `criar` tipo `sonho` (sem valor: cria com meta 0 e pergunta o preço em `duvida`); obrigação/tarefa/projeto → `conversa` dizendo que não guarda mais esse tipo de anotação e oferecendo lançar no mês com vencimento se for conta.
- AJUDA: trocar a linha de Caixinhas por linhas de Sonhos e Investimentos, com o exemplo "comprei a máquina de lavar por 1.900".

- [ ] **Step 1:** `teste/sonhos-robo.test.mjs`: criar sonho com horizonte curto; criar investimento; guardar via `lancar` com `cx`; `X.texto` mostra efetivo e "a guardar"; `comprar` (com valor e com −1) produz entrada + item e `fim`; atalhos `sonhos`/`investimentos`/`caixinhas`; `ESQUEMA` sem `"vida"`; `prompt` lista CAIXINHAS com tipo e seção.
- [ ] **Step 2:** rodar → falha.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** `npm test` → verde.
- [ ] **Step 5:** commit `feat: robô entende sonhos e investimentos; "comprei"; sem Gestão da Vida`.

### Task 6: Publicar, migrar os dados reais e conferir

**Files:**
- Create (fora do repositório, pasta temporária da sessão): roteiro de migração.

- [ ] **Step 1:** `git push`; esperar o GitHub Pages servir a versão nova (conferir que `…/financeiro/sonhos.js` responde 200).
- [ ] **Step 2:** roteiro de migração: lê o documento; salva cópia em arquivo fora do repositório; exige `versao` do documento = 12? Não: o roteiro grava em formato compatível com v11 e v12 (só acrescenta campos em caixinhas e mexe em itens). Trava: no único mês real chamado "Janeiro", cada uma das cinco linhas (Máquina de Lavar de 2000, Monitores 2x e Suporte Articulado, Bicudinhos para o Cabelo, Cabo de Rede, Arrumar Microonda) existe uma única vez, sem `cx`, sem `dv` e fora do modo `pago`; senão para sem gravar. Aplica: tipos e seções das cinco caixinhas conforme o spec; cria cinco sonhos de horizonte curto com `meta` = valor; remove as cinco linhas de Janeiro. Grava com `PATCH … versao=eq.N`.
- [ ] **Step 3:** conferir no documento gravado: Janeiro com sobra de R$ 1.761,63 (entrada − itens que contam); 10 caixinhas; "Janeiro 2.0" inalterado (mesmo JSON de antes).
- [ ] **Step 4:** abrir o site publicado com os dados reais em modo só leitura (rotas simuladas) e tirar prints de Sonhos, Investimentos e Janeiro, no PC e no celular; conferir contra o spec.
- [ ] **Step 5:** reiniciar o robô (encerrar o `node robo.mjs`; o `iniciar.cmd` religa) e conferir no `robo.log` "conectado".
- [ ] **Step 6:** atualizar a memória do projeto e apagar os temporários.
