# Assistente WhatsApp — Fase 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar o robô do grupo Financeiro num assistente que confirma, corrige, muda status, pergunta dúvidas e responde consultas.

**Architecture:** `whatsapp/contas.mjs` (puro: contas do mês com a regra do app, textos de resposta), `whatsapp/conversa.mjs` (decide o que fazer com cada mensagem: atalho por código ou ação estruturada do Claude; aplica no documento), `robo.mjs` (WhatsApp: envia/recebe, memória curta, relatório ao religar). `lancar.js` ganha `desfazer`.

**Tech Stack:** Node 26, Baileys 7, Claude Code `-p --model sonnet --json-schema` (assinatura), Supabase REST.

**Spec:** `docs/superpowers/specs/2026-11-29-whatsapp-assistente-design.md`

## Global Constraints
- Toda mensagem do robô começa com `🤖 Assistente:`; mensagens que começam assim nunca são processadas.
- Link em toda confirmação: `https://marcosalcantaracontato-maker.github.io/financeiro/`
- Regra do app: sobra = entrada − Σ itens cujo status não é modo `fora`/`adiado`; pago = Σ modo `pago`; a pagar = gastos − pago. Item sem status = modo `conta`.
- Mês atual = mês real cujo nome é o mês do calendário em America/Sao_Paulo (o último, se houver vários).
- Atalhos sem Claude: `ajuda`, `status`, `desfaz`, "quanto posso gastar", "posso gastar N", "o que falta pagar".
- Pelo WhatsApp só lançamentos mudam (itens, entradas, vida); nunca meses, categorias, grupos, status.
- Sem avisos espontâneos; pendências só junto com a primeira resposta do dia.

## Review Focus
- Mensagem do robô voltando como upsert (fromMe) → ignorada pelo prefixo (teste em conversa.test).
- "desfaz" sem nada a desfazer → resposta "nada para desfazer", nenhum dado muda.
- Correção cujo item mudou de posição entre leitura e gravação → acha por nome+valor; se não achar, não muda e avisa.
- Mês atual inexistente no site → consultas dizem que o mês ainda não existe (não quebram).
- Leitura atrasada de muitas mensagens → um relatório só, sem uma confirmação por mensagem.

---

### Task 1: contas.mjs + desfazer
**Files:** Create `whatsapp/contas.mjs`; Modify `lancar.js`; Test `teste/contas.test.mjs`
**Produces:** `resumoMes(doc, mes) -> {entradas, gastos, pago, aPagar, sobra, pendentes:[{nome,valor,venc}]}`, `mesAtual(doc, agora) -> mes|null`, `brl(n) -> "R$ 1.234,56"`, `textoResumo(doc, mes)`, `textoPendentes(doc, mes)`, `textoPossoGastar(doc, mes, valor?)`, `vencendo(doc, agora, dias=3) -> [{nome,valor,venc,dias}]`; `lancamentos.desfazer(doc, ref, entradas=[]) -> n removidos`.
- [ ] Testes: sobra ignora Adiado/Cancelado; pendentes = modo conta; posso gastar 300 mostra antes/depois; desfazer remove itens/vida com det.obs===ref e entradas listadas por nome+valor; mesAtual null quando não há.
- [ ] Implementar, rodar `node teste/contas.test.mjs` → `contas: ok`. Commit.

### Task 2: conversa.mjs
**Files:** Create `whatsapp/conversa.mjs`; Test `teste/conversa.test.mjs` (Claude falso injetado)
**Produces:** `atalho(texto, ctx) -> {resposta}|null`; `ESQUEMA_ACAO`; `promptAcao(msg, doc, ctx) -> string`; `executar(acao, doc, ctx) -> {mudou:boolean, resposta:string, situacao, aplicado}`.
Ação do Claude: `{acao: lancar|status|corrigir|desfazer|consulta|resposta_duvida|conversa, itens[], alvos:[{n, novoStatus, nome, valor, cat, apagar}], resposta, certeza, duvida, conteudo}` — `n` é o número da linha na lista de lançamentos recentes enviada no prompt (mês atual + anterior), resolvida pelo código para (mês, nome, valor).
- [ ] Testes: prefixo ignorado; cada atalho; status muda item certo; corrigir valor; apagar; alvo sumido → não muda; resposta_duvida lança com ref da mensagem original.
- [ ] Implementar, `node teste/conversa.test.mjs` → `conversa: ok`. Commit.

### Task 3: robo.mjs ligado à conversa
**Files:** Modify `whatsapp/robo.mjs`
- [ ] Enviar respostas (`sock.sendMessage`, citando a mensagem), guardar ids enviados, memória curta (10 últimas) e `confirmacoes {idEnviado: ref}` em `estado.json`; pergunta de dúvida guarda `aguardando`.
- [ ] Atraso (antes de `receivedPendingNotifications` + fila vazia): sem confirmações individuais; ao fim, relatório único se houve mensagens.
- [ ] Pendências do dia na primeira resposta do dia.
- [ ] `--testar` passa pela conversa completa sem enviar. Teste real no grupo com o Marcos. Commit e push.
