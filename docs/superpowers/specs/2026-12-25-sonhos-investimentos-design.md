# Sonhos e Investimentos (no lugar de Caixinhas) — desenho

Data: 25/12/2026 · Etapas 0 e 2 do plano de reestruturação · Aprovado em conversa: o caminho, os prazos, a saída da Gestão da Vida e a migração das compras de Janeiro.

## Por quê

O Marcos quer que cada área do aplicativo gerencie uma coisa só. Hoje "caixinha" é qualquer dinheiro guardado, e o que ele quer comprar fica espalhado: caixinha com meta, objetivo na Gestão da Vida, linha do mês, categoria. Nas palavras dele: "essa máquina de lavar custa R$ 2.000, eu quero comprar. Quanto que eu já tenho desses R$ 2.000? Quanto que eu já guardei para isso?"

## Objetivos

- Um lugar chamado **Sonhos**: cada sonho com preço, quanto já guardei, quanto falta, em seções de curto, médio e longo prazo.
- Um lugar chamado **Investimentos**: o que se guarda para ficar (reserva de emergência, independência financeira).
- Um fim para o sonho: **Comprei**.
- O valor guardado é o mesmo em qualquer mês aberto e igual ao que o robô informa.
- O site para de apagar dados que não conhece (etapa 0), para que as próximas áreas possam nascer sem risco.

## Fora deste trabalho

- Mês com ano e identidade por linha (etapa 1).
- Barra de navegação nova e renomeação geral (etapa 3).
- Desafios virar Hábitos (etapa 4).
- Reforço do robô: remetente, reconexão, mensagem presa (etapa 5).
- Juros ou rendimento nos investimentos.
- Limpeza das categorias padrão "Sonhos", "Aquisições e Bens Desejados" etc.

## O que seria um fracasso mesmo funcionando

- Sonhos virar só uma aba a mais, com Caixinhas continuando ao lado.
- Algum dinheiro já guardado ou algum lançamento ligado a caixinha se perder ou mudar de valor na migração.
- O sonho comprado continuar aparecendo como pendente, ou a compra ter de ser lançada à mão em três passos.
- Site e robô mostrarem valores guardados diferentes.

## Restrições

- Tudo funciona pelo site sozinho; o robô é atalho.
- Sem custo novo; sem biblioteca nova.
- O site reconstrói o documento só com campos conhecidos (`prepararDados`, `cxLimpa`, `mesLimpo`): campo novo entra primeiro no site, com `VERSAO` subindo de 11 para 12.
- O repositório é público: nada de dado pessoal ou segredo no código.
- Mensagens do robô começam com "🤖 Assistente:".

## Caminhos considerados

1. **Sonho e investimento são caixinhas com tipo (escolhido).** O mecanismo de guardar, tirar, transferir e calcular saldo é o que já existe no site e no robô; mudam o tipo, as telas e o fim "Comprei". Menor risco para o dinheiro já registrado e os comandos do robô continuam valendo.
2. **Lista de sonhos separada, como as dívidas.** Independente, mas obrigaria a refazer guardar, tirar, saldo e comandos do robô; mais código para o mesmo resultado na tela.
3. **Usar a Gestão da Vida** (objetivo com valor ligado a caixinha). Mais rápido, mas mantém dois cadastros por sonho e fica escondido.

O Marcos escolheu o 1, com a condição de que "Caixinhas" deixe de existir como área.

## Desenho

### Etapa 0 — arrumação

- `prepararDados` preserva as chaves de primeiro nível que não conhece, e `cxLimpa` preserva os campos desconhecidos de cada caixinha, em vez de descartar.
- `npm test` roda todos os testes que não precisam de servidor (`teste/*.test.mjs` e `teste/mesclar.test.js`).
- As mudanças soltas do robô (`whatsapp/robo.mjs`, `package.json`, `package-lock.json`) entram no repositório; o pacote Baileys antigo sai.

### Dados (VERSAO 12)

Cada caixinha ganha:

| Campo | Valores | Significado |
|---|---|---|
| `tipo` | `"sonho"` ou `"investimento"` | Em que área aparece |
| `horizonte` | `"curto"`, `"medio"`, `"longo"` ou `""` | Seção escolhida ao criar (só sonho) |
| `fim` | `{data: "AAAA-MM-DD", valor}` ou ausente | Sonho realizado: quando e por quanto |

- `meta` passa a se chamar **Preço** na tela dos sonhos e **Meta** (opcional) na dos investimentos. O campo no dado continua `meta`.
- `prazo` (AAAA-MM) continua opcional.
- **Seção do sonho:** se tem `prazo`, a seção vem da distância até ele (até 3 meses = curto; até 12 = médio; acima = longo), então o sonho muda de seção sozinho com o tempo. Sem `prazo`, vale o `horizonte` escolhido. Sem os dois, seção "Sem prazo".
- Subcaixinha herda o `tipo` da mãe. O campo `grupo` continua no dado, mas sai dos formulários.
- **Migração 11→12:** caixinha sem `tipo` vira `"sonho"` com `horizonte` vazio. Nenhum lançamento, entrada ou transferência é tocado.

### Saldo

O guardado de uma caixinha passa a somar **todos os meses reais**, não só até o mês aberto.

- **O número principal é o que já foi guardado de fato** (linhas pagas, menos o que foi tirado). É ele que aparece em "R$ 350 de R$ 2.000", na barra e no "falta".
- O que está como "vou guardar" (linha ainda pendente) aparece ao lado, menor: "+ R$ 200 a guardar".
- Site e robô usam a mesma função para os dois números. Hoje o robô informa um número só, com o "vou guardar" somado; ele passa a informar o guardado de fato e, quando houver, o "a guardar" ao lado.

### Site

- No trilho da direita e nos botões da barra, **Caixinhas | Dívidas** vira **Sonhos | Investimentos | Dívidas**.
- **Sonhos**, por seção (Curto, Médio, Longo, Sem prazo), um cartão por sonho:

```
CURTO PRAZO · até 3 meses                    R$ 350 de R$ 2.920
  Máquina de Lavar   R$ 350 de R$ 2.000  ███░░░░░░░ 17%  falta R$ 1.650
                     R$ 550 por mês até mar/27
                     [Guardar] [Tirar] [Comprei] [Editar]
MÉDIO PRAZO · até 1 ano
  ...
REALIZADOS
  Ventilador · comprado em 20/12/2026 por R$ 167,28
```

- **Investimentos:** lista com o guardado de cada um, meta e barra quando houver, total no topo, ações Guardar · Tirar · Editar.
- **Novo sonho:** nome, preço, seção (ou prazo), quanto já tenho. **Novo investimento:** nome, meta opcional, quanto já tenho.
- **Comprei:** pergunta em qual mês e por quanto (sugere o mês real mais recente e o preço). Faz de uma vez: tira da caixinha o que estava guardado (entrada de resgate no mês), lança a compra como despesa paga no mês, com a categoria escolhida, e marca o sonho como realizado. Ele sai das seções e vai para "Realizados". O valor tirado é só o guardado de fato; linhas "vou guardar" ainda pendentes daquele sonho passam para Cancelado. Dá para desfazer pelo "Reabrir" no realizado, que remove os dois lançamentos criados e devolve essas linhas a Pendente.
- Editar permite mudar o tipo (sonho ⇄ investimento).
- **Subcaixinhas:** continuam funcionando para quem já tem, mas os formulários de sonho não oferecem mais "dentro de…". Cartão, seção e "Comprei" valem para a caixinha principal; se um sonho antigo tiver subs, o "Comprei" fica desligado com um aviso. Nenhuma das cinco caixinhas atuais tem subs.
- "Marcar vários → Criar caixinhas" vira **"Virar sonho"**: a linha sai do mês e vira sonho com o preço igual ao valor.
- A etapa 4 do mês ("Guardar ou distribuir") lista sonhos e investimentos separados.
- **Gestão da Vida:** o botão sai da fita de meses. Os dados e o código ficam (está vazia); remoção de código fica para a etapa 3.

### Robô

- Guardar e tirar continuam iguais ("guarda 200 na máquina de lavar").
- Criar: "quero comprar uma máquina de lavar de 2 mil, curto prazo" cria sonho; "cria o investimento Independência Financeira" cria investimento.
- **"Comprei a máquina de lavar por 1.900"** faz o mesmo "Comprei" do site, no mês atual.
- "sonhos" e "investimentos" respondem a lista de cada área; "caixinhas" responde as duas.
- O robô deixa de mandar coisas para a Gestão da Vida e de listar itens de lá (hoje não há nenhum). "Quero comprar X" sem valor cria o sonho sem preço e o robô pergunta quanto custa. Obrigação, tarefa ou projeto que não é compra: o robô responde que não guarda mais esse tipo de anotação e, se for conta, oferece lançar no mês com vencimento.
- A ajuda ("ajuda") é atualizada.

### Migração dos dados do Marcos (uma vez, depois de publicar)

- Reserva de Emergência e Dinheiro para Empreender → Investimentos.
- Habilitação (médio), Passaporte (curto) e Carro (longo) → Sonhos. *(seções escolhidas por mim; ele muda em Editar)*
- Saem de Janeiro e viram Sonhos de curto prazo, com o preço igual ao valor: Máquina de Lavar, Monitores 2x e Suporte Articulado, Bicudinhos para o Cabelo, Cabo de Rede, Arrumar Micro-ondas.
- O cenário "Janeiro 2.0" não é alterado. *(decisão minha: é uma simulação dele)*
- **Como é feita:** um roteiro meu, rodado uma vez contra o banco depois que o site novo estiver publicado, com a mesma gravação condicional por versão que o robô usa. Antes de gravar, salva uma cópia do documento em arquivo (além do histórico do banco). O alvo é o único mês real chamado "Janeiro".
- **Trava:** o roteiro só segue se as cinco linhas estiverem como hoje (sem pagamento registrado e sem ligação com caixinha ou dívida). Se alguma tiver mudado, ele para e eu aviso antes de qualquer gravação.

## Decisões minhas (para conferir)

- Lógica nova e pura (seção do sonho, "Comprei", "Reabrir") num módulo compartilhado por site e robô, no padrão do `dividas.js`, com teste próprio.
- "Comprei" usa entrada de resgate + despesa paga, o mecanismo que já existe, em vez de um tipo novo de lançamento.
- Sonho realizado guarda `fim` e continua na lista de caixinhas (não é apagado), para o histórico ficar ligado.
- Guardado acima do preço na hora do "Comprei": o resgate é do saldo inteiro; a diferença fica como sobra do mês.

## Deixado para quem construir

- Nomes de funções e divisão entre `index.html` e o módulo novo.
- Texto exato dos botões e mensagens, seguindo o tom do site.
- Como desenhar "Realizados" (aberto ou recolhido).

## Como conferir que ficou pronto

- Testes: migração 11→12 sem perda; seção por prazo e por horizonte; "Comprei" e "Reabrir" deixam mês e saldo corretos; site e robô dão o mesmo guardado; campo desconhecido sobrevive ao `prepararDados`.
- No site com os dados reais: as cinco caixinhas nas áreas certas, os cinco sonhos novos em Curto prazo, Janeiro com sobra de R$ 1.761,63, nada cortado no computador nem no celular.
