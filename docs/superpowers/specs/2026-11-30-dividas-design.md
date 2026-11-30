# Dívidas — desenho

## Por quê
Caixinhas são o que o Marcos está **construindo** (sonhos, projetos, metas, reservas). Dívidas são o que ele
**deve e vai pagando aos poucos**. Ele quer as duas coisas com a mesma mecânica, mas **nunca misturadas**:
ao abrir o trilho, sabe se está olhando para objetivos ou para o que deve.

## Objetivos
- Trilho da direita e painel completo com alternância **Caixinhas | Dívidas**.
- Dívida: nome + valor. Ex.: "Nubank — R$ 7.000".
- **Pagar** = saída no mês ligada à dívida (como o "Guardar" da caixinha): sai da sobra, "falta pagar" diminui.
- **Aumentar** = "subiu mais R$ 1.000": o total devido passa a 8.000. **Não** mexe na sobra do mês
  (o dinheiro não saiu do bolso). Fica registrado no mês em que aconteceu, para o histórico.
- Valor fixo: sem juros automáticos. Só muda quando o Marcos aumenta.
- **Quitada** quando falta pagar ≤ 0: ganha selo "Quitada", continua visível, pode ser excluída.
- **Ordem:** em aberto em cima (as mais novas primeiro), quitadas embaixo. Com 100 quitadas, as em aberto
  continuam no topo.
- Prazo opcional (como a caixinha): com prazo, mostra quanto pagar por mês.
- Régua do alto: total que falta pagar ao lado do total das caixinhas.
- Robô (parte 2): "paguei 500 do Nubank", "a dívida do Nubank subiu 1000", "dívidas", criar/excluir.

## Não-objetivos
- Juros, parcelamento automático, integração com banco.
- Subdívidas, grupos de dívidas, transferência entre dívidas.

## Anti-objetivos
- Dívida aparecer em qualquer conta de caixinha: total guardado, "reserva" do painel/simulação "e se",
  menu "Guardar numa caixinha…", robô "caixinhas". Isso seria pior que não ter a função.

## Abordagens
- **A) Caixinha com `tipo:"divida"` na mesma lista** — reaproveita mais, mas cada leitor de `caixinhas`
  (painel.js, analise.js, robô, cenário, régua, menus) teria de filtrar; um esquecido soma dívida como reserva.
- **B) Lista própria `estado.dividas`** — **escolhida pelo Marcos.** A separação vem da estrutura dos dados;
  o código das caixinhas não muda.

## Como fica (B)
**Dados**
- `estado.dividas = [{id, nome, hex, valor, prazo, criada, aumentos:[{mes, valor}]}]`
  - `valor` = valor original; `aumentos[].mes` = id do mês onde o aumento foi feito; `criada` = data ISO
    (ordenação "mais novas primeiro").
- Pagamento = item de saída do mês com `item.dv = <id da dívida>` (paralelo a `item.cx`).
- Total devido = `valor + Σ aumentos`. Pago = soma dos itens com `dv` em modo "pago"; "a pagar" = em modo "conta"
  (mesma regra de `movCaixa`). Falta = total − pago − a pagar. Meses de cenário não contam (como caixinhas).
- `prepararDados`/`aplicarDados`: `dividas` limpas (função `dvLimpa`), `item.dv` órfão some (como `cx`).
  `mesclar.js` já junta listas com `id` sozinho. Sobe a `VERSAO` se o arquivo exigir.
- Copiar mês ("Novo mês copiando este") leva o `dv` do item, como leva o `cx` — a parcela do mês seguinte
  nasce já ligada.

**Site**
- Trilho: no cabeçalho, alternância `Caixinhas | Dívidas` (escolha lembrada no aparelho). Em Dívidas:
  botão "Nova dívida", total "falta pagar", cartões com nome, falta pagar, barra de progresso
  (pago/total), "Pagar…" e "Aumentar…".
- Painel completo: mesma alternância; cartão com Pagar, Aumentar, Ajustar, Lançamentos (histórico por mês:
  pago, a pagar, aumento, falta), Excluir.
- Excluir: confirma; os lançamentos continuam nos meses, só deixam de estar ligados (como caixinha).
- Linha do lançamento: etiqueta "Dívida · Nubank" (como "Caixinha · …"); menu da linha ganha
  "Ligar a uma dívida…" / "Desligar da dívida".
- Régua: célula "Dívidas" com o total que falta pagar (só aparece se houver dívida em aberto).
- Pagar: formulário igual ao Guardar (valor, mês, "Já paguei / Vou pagar", repetir nos meses seguintes);
  categoria padrão: Finanças › Quitação de Dívidas.

**Robô (parte 2)** — `whatsapp/dividas.mjs` espelhando `caixas.mjs`; lançamento com `dv` como hoje faz com `cx`.

## Ordem
1. Site (dados + trilho + painel + linha + régua), com teste em `teste/`.
2. Robô.

## Decisões minhas (o Marcos confere)
- Um lançamento liga a uma dívida **ou** a uma caixinha, nunca às duas.
- "Quitada" só quando o **já pago** cobre o total; se só cobre contando os "a pagar", mostra "quitação prevista".
- Pagamentos antigos (ex.: "Pagamento dívida Henrique") não são ligados sozinhos: liga-se pelo menu da linha.

## Deixado para quem constrói
Visual dos cartões (seguir o das caixinhas), textos de ajuda, cor padrão da dívida.
