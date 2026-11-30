# Site completo: data, tetos, desafios, painel e extras do robô

Decidido com o Marcos em 30/11/2026. Regra geral: **nada só pelo grupo** — tudo o que o robô faz também se cria,
edita, exclui e acompanha no site; o grupo é só mais uma porta. Tetos e desafios moram **dentro dos dados do
orçamento** (funcionam offline, sincronizam e vão no "Salvar cópia (.json)"). Ordem: 1 → 5, cada um aprovado antes.

## 1. Data em cada lançamento (feito)
- `det.data` (AAAA-MM-DD). WhatsApp: a data do gasto ("ontem" → ontem; sem dizer → data da mensagem).
  Site: preenchida sozinha com o dia em que o item recebe nome ou valor; editável em Detalhes ("Data do lançamento").
- Itens que já existiam (carregados, sincronizados, importados) não ganham data: entram nas análises por mês, não nas
  por dia/semana. Cópia para outro mês não leva a data.
- A referência da mensagem do WhatsApp sai de "Observações" e vai para `det.ref` (guardado, não aparece). Observações
  ficam livres para notas. Data e referência não acendem a linha de detalhes.

## 2. Tetos (a desenhar)
Teto em **% da entrada do mês**, por grupo, categoria ou subcategoria ("Despesas Pessoais = 10%"); acompanhamento
"perto de estourar" / "estourou". Criar, editar, excluir e acompanhar no site; comandos no grupo.

## 3. Desafios (a desenhar)
Coluna própria **à esquerda**, no mesmo formato da coluna de caixinhas à direita (abaixo do menu superior). Criar,
editar, excluir, ver dias de cada um no site; comandos no grupo.

## 4. Painel de acompanhamento (a desenhar)
KPIs e comparações por dia, semana, mês e ano, por grupo/categoria/subcategoria; simples e visual.

## 5. Extras do robô (combinado)
Duplicata, recorrente esquecido, nota no lançamento ("obs: …"), revisão em bloco ("revisar"), cenários (simulação de
renda × reserva), Google Agenda (contas a pagar viram eventos com lembrete; somem quando pagas). Regras aprendidas
ganham tela no site.
