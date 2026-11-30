# Assistente no grupo Financeiro — Fase 2 (Rotina)

Continua a Fase 1 (`2026-11-29-whatsapp-assistente-design.md`); mesmas regras: prefixo `🤖 Assistente:`, só a assinatura,
sem avisos espontâneos, Claude entende e o código executa, pelo WhatsApp só mudam lançamentos.

## O que entra
1. **Parcelado** — "tênis 300 em 3x": um lançamento por mês, valor dividido (centavos que sobram vão na 1ª), nome
   "Tênis (1/3)", "(2/3)"… a partir do mês da compra. Status: a 1ª como a mensagem disser (sem dizer → já paga);
   as seguintes **Pendente**. Meses que ainda não existem são criados (ver 3).
2. **Recorrente** — "internet 99 todo mês" (ou "dia 10"): lança no mês atual com a frequência do app (`det.freq`:
   mensal, anual…) e vencimento se houver dia. Mês novo criado pelo robô **nasce com as contas recorrentes do mês real
   anterior**, como "Novo mês copiando" do app faz com elas: Pendente e vencimento no período seguinte.
3. **Caixinhas** (usam as que existem no site; o robô não cria caixinha):
   - "guarda 200 na viagem" → gasto ligado à caixinha (`cx`), já pago, categoria de reserva que o app usa.
   - "tira 50 da reserva" → entrada ligada à caixinha (resgate).
   - "como está a viagem?" [código] → `Viagem ██████░░░░ 62% · faltam R$ 1.140` (saldo e meta como o app calcula).
   - Caixinha não encontrada → pergunta qual, listando as que existem.
4. **Regras aprendidas** (tabela `regras` no Supabase: palavra-chave → categoria):
   - Nascem quando a categoria é corrigida: pelo WhatsApp ("era Transporte, não Lazer") ou ao aceitar "A conferir" no
     site com categoria diferente da proposta.
   - Mensagem simples "nome valor" ("uber 18", "padaria 12,50 no pix") com palavra conhecida → lança **só por código**,
     sem chamar o Claude. O resto continua pelo Claude, que recebe as regras como preferência.
   - "regras" lista; "esquece a regra do uber" apaga uma.
5. **Fechamento do mês** — na primeira resposta a partir do dia 1 (não é aviso solto): resumo do mês anterior e
   `Sobrou R$ 412 em Novembro. Vira entrada de Dezembro? (sim / outro valor / não)`.
   - **sim** → liga a "Sobra do mês anterior" do app em Dezembro (acompanha Novembro se ele mudar).
   - **um valor** ("300") → entrada fixa "Sobra de Novembro" desse valor (não acompanha).
   - **não** → nada; não pergunta de novo para esse mês.
   - Falta (sobra negativa) → só informa; nada passa para o mês seguinte (regra do app).

## Abordagens
- **Regras no Supabase** (escolhida, é o que o documento pede): o site também grava regras ao aceitar "A conferir".
- Regras em arquivo local: mais simples, mas o site não consegue alimentar.

## Fora (Fase 3 / site)
Criar/editar caixinhas e metas, cenários, recorrente esquecido, metas visíveis, Google Agenda.

## Restrições
- Parcelas e recorrentes criados pelo robô levam a mesma `ref` da mensagem → um "desfaz" tira todas.
- Mês criado pelo robô continua indo depois do último mês real; meses de cenário nunca são tocados.
