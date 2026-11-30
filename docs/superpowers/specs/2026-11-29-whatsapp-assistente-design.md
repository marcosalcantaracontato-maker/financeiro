# Assistente no grupo Financeiro (WhatsApp) — Fase 1 (Base)

Origem: conversa de 29/11/2026 e o documento "Grupo Financeiro no WhatsApp — ideias e ordem de construção" (Downloads).

## Intenção
O grupo deixa de ser só caixa de entrada e vira conversa: o robô confirma o que fez, responde perguntas sobre os
dados do site e cobra o que ficou pendente quando o Marcos aparece. O site continua sendo o lugar de analisar e organizar.

## Decidido com o Marcos
- **Mesmo número** (não há chip livre). Toda mensagem do robô começa com `🤖 Assistente:`; o robô ignora mensagens
  que começam assim (nunca responde a si mesmo). Nada toca no celular: o Marcos confere o grupo manualmente.
- **Sem custo além da assinatura**: Claude Code com login claude.ai (já verificado), modelo Sonnet. Nada de API paga.
- **Sem avisos espontâneos** (nem resumo semanal nem alerta de vencimento soltos no grupo).
- **Confirmação com link do site em todo lançamento.**
- **Ordem do documento**: Fase 1 (Base) agora; Rotina e Extras depois, cada uma com aprovação.

## Princípio (do documento)
Claude só para **entender** o que foi escrito; **código** para mudar os dados e fazer as contas. Números sempre
calculados pelo código com a mesma regra do app: sobra = entradas − gastos que não estão Adiado/Cancelado;
pago = itens Concluído; a pagar = gastos − pago.

## Abordagens consideradas
- **Tudo pelo Claude** (uma chamada decide, responde e calcula): mais simples, mas gasta mais limite e pode errar número.
- **Claude entende, código executa** (escolhida, é o que o documento pede): atalhos por palavra-chave sem Claude
  ("ajuda", "status", "desfaz", "quanto posso gastar", "o que falta pagar"); o resto passa por uma chamada que devolve
  uma ação estruturada, executada e calculada pelo código.

## Fase 1 — o que entra
1. **Confirmação com desfazer** — depois de cada lançamento:
   `🤖 Assistente: ✅ Lançado em Novembro · Almoço R$ 35,00 · Alimentação › Restaurantes · Concluído`
   `Novembro: entradas R$ X · gastos R$ Y · sobra R$ Z` · `Errado? responda "desfaz" ou diga o que corrigir.` · link.
   "desfaz" (solto ou respondendo à confirmação) tira os lançamentos daquela mensagem (achados pela `ref`).
2. **Correção em linguagem natural** — "muda o almoço para 38", "era Uber, não táxi", "apaga o último":
   Claude devolve {alvo, mudança}; código aplica só em lançamentos (nunca meses/categorias).
3. **Status por mensagem** — "paguei a luz" → Concluído; "adia a academia" → Adiado; "cancela o Spotify" → Cancelado.
   Claude escolhe o item entre os do mês (lista enviada a ele); código muda o status e confirma.
4. **Dúvida perguntada no grupo** — quando cair em "A conferir", o robô pergunta ("❓ O Pix de R$ 134,72 para a
   Bruna foi o quê?"). A resposta seguinte do Marcos (ou resposta citando a pergunta) é juntada à mensagem original e
   reavaliada; se resolver, lança e confirma. Continua também na lista "A conferir" do site; o que for resolvido num
   lado some do outro.
5. **Relatório ao religar** — quando conecta e termina de ler o atrasado:
   `🤖 Assistente: voltei. Li 7 mensagens desde ontem 18:00: lancei 5, 2 para conferir.` (só se houve mensagens.)
6. **Pendências do dia** — anexadas à primeira resposta do dia: `Luz vence em 2 dias · 1 item a conferir`.
7. **"Quanto posso gastar?"** [código] — sobra do mês atual, com o que ainda está pendente já descontado.
   **"Posso gastar 300 num tênis?"** [código] — mostra a sobra antes/depois, sem opinião.
8. **"O que falta pagar?"** [código] — pendentes do mês com vencimento.
9. **Perguntas livres** ("como está novembro?", "quanto foi Uber?", "e outubro?") — Claude responde com um resumo
   compacto dos meses calculado pelo código; lembra as últimas ~10 mensagens do grupo.
10. **"ajuda"** e **"status"** [código] (do item 6 do documento; minha inclusão por serem triviais).

## Fora do WhatsApp (do documento)
Categorias, grupos, meses, cenários, gráficos: só no site.

## Restrições
- Nunca lançar duas vezes (já garantido pela tabela `mensagens`); respostas do robô não viram lançamento.
- Toda mudança nos dados passa pela gravação condicional e fica no histórico do banco.
- Mês "atual" = mês do calendário (nome em português), como os meses do app.

## Deixado para quem constrói
Formato exato das mensagens, palavras-chave dos atalhos, como guardar a memória curta (tabela ou arquivo local).
