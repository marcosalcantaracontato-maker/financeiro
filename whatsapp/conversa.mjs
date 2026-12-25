// O que o assistente faz com cada mensagem do grupo. Atalhos por código (sem Claude) e, para o resto, uma ação
// estruturada que o Claude devolve e o código executa. executar() muda só o documento recebido (é chamada dentro da
// gravação condicional, então precisa dar o mesmo resultado se for repetida sobre uma versão nova do documento).
import { createRequire } from "module";
import * as C from "./contas.mjs";
import * as X from "./caixas.mjs";
import * as Y from "./dividas.mjs";
const L = createRequire(import.meta.url)("../lancar.js");
const T = createRequire(import.meta.url)("../tetos.js");
const D = createRequire(import.meta.url)("../desafios.js");
const A = createRequire(import.meta.url)("../analise.js");
const idNovo = p => p + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7);

export const PREFIXO = "🤖 Assistente:";
/* formato do documento que este robô grava (o do site: VERSAO em index.html). Carimbar impede que uma aba antiga do
   site, que não conhece os campos novos, aceite o documento e os apague. */
export const FORMATO = 12;
export const carimbar = doc => { doc.versao = Math.max(Number(doc.versao) || 0, FORMATO); return doc; };
export const doRobo = texto => String(texto || "").trimStart().startsWith(PREFIXO);
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const MESES_PT = Object.fromEntries(["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"].map(m => [norm(m), m]));
const AJUDA = `O que dá para pedir:
• Lançar: "almoço 35 no pix", "mercado 42, padaria 12", foto de comprovante, áudio
• Entrada: "caiu 1.500 da CapiHub"
• Status: "paguei a luz", "adia a academia", "cancela o Spotify"
• Parcelado/fixo: "tênis 300 em 3x", "internet 99 todo mês dia 10"
• Sonhos: "quero comprar uma máquina de lavar de 2 mil, curto prazo", "guarda 200 na máquina de lavar", "comprei a máquina de lavar por 1.900", "sonhos"
• Investimentos: "cria o investimento Reserva de Emergência com meta de 40 mil", "guarda 300 na reserva", "tira 50 da reserva", "passa 100 da reserva pra viagem", "investimentos"
• Dívidas: "cadastra a dívida Nubank de 7 mil", "paguei 500 do Nubank", "a dívida do Nubank subiu 1000 em outubro", "liga o pagamento do Henrique à dívida Mercado RNA", "dívidas"
• Corrigir: "muda o almoço para 38", "era Transporte", "apaga o último", ou "desfaz"
• Tetos: "teto de Despesas Pessoais 10%", "tetos", "tira o teto de Lazer"
• Desafios: "desafio 30 dias sem delivery", "desafio academia 20 dias", "fui na academia hoje", "desafios"
• Mês ou cenário novo: "cria o mês Janeiro 2.0 com tudo dos outros meses como pendente, entrada 4 mil, sem sobra", "põe no Janeiro 2.0 tudo dos outros meses"
• Cenários: "se a renda cair para 5 mil a partir de janeiro, até quando a reserva aguenta?"
• Nota: responda a uma confirmação com "obs: presente da festa"
• "revisar": passa pelos itens de "A conferir" um por vez ("pula" vai para o próximo)
• Regras: "regras", "esquece a regra do uber"
• Perguntar: "quanto posso gastar?", "posso gastar 300?", "o que falta pagar?", "como está novembro?"
• "status": como estou funcionando
${C.SITE}`;

/* atalhos que não precisam do Claude. ctx: {doc, agora, robo:{ultima, lancados, conferir}} */
export function atalho(texto, ctx){
  const t = norm(texto).replace(/[?!.]+$/, "");
  /* resposta a uma pergunta de sim/não feita pelo robô (fechamento do mês, excluir caixinha) */
  if(ctx.pergunta){
    const num = t.match(/^(?:r\$\s*)?([\d.]+(?:,\d{1,2})?)$/);
    const resp = /^(sim|s|pode|ok|confirmo|isso|foi|fiz|feito|foi feito|fiz sim|foi sim)$/.test(t) ? "sim" : /^(nao|n|nem|cancela|nao fiz|nao foi|nao fui)$/.test(t) ? "nao" : num ? Number(num[1].replace(/\./g, "").replace(",", ".")) : null;
    if(resp !== null && ctx.pergunta.tipo === "sobra") return { acao: { acao: "sobra", resp } };
    if((resp === "sim" || resp === "nao") && ctx.pergunta.tipo === "duplicata") return { acao: { acao: "duplicata", resp } };
    if((resp === "sim" || resp === "nao") && ctx.pergunta.tipo === "desafioDia") return { acao: { acao: "desafioDia", resp } };
    if(resp !== null && ctx.pergunta.tipo === "excluirDesafio") return resp === "sim" ? { acao: { acao: "desafio", desafio: { op: "excluir", id: ctx.pergunta.id } }, confirmado: true } : { resposta: "Ok, não excluí.", limparPergunta: true };
    if(resp !== null && ctx.pergunta.tipo === "excluirCx") return resp === "sim" ? { acao: { acao: "caixinha", caixa: { op: "excluir", cx: ctx.pergunta.cx } }, confirmado: true } : { resposta: "Ok, não excluí.", limparPergunta: true };
    if(resp !== null && ctx.pergunta.tipo === "excluirDv") return resp === "sim" ? { acao: { acao: "divida", divida: { op: "excluir", dv: ctx.pergunta.dv } }, confirmado: true } : { resposta: "Ok, não excluí.", limparPergunta: true };
  }
  const ob = String(texto || "").trim().match(/^obs\s*:\s*([\s\S]+)$/i);
  if(ob) return { nota: ob[1].trim() };
  if(/^(revisar|revisao|conferir|a conferir)$/.test(t)) return { revisar: true };
  if(/^(pula|pular|proximo|proxima|depois)$/.test(t) && ctx.aguardando && ctx.aguardando.revisao) return { revisar: true, pular: true };
  if(ctx.aguardando && /^(descarta|descartar|ignora|ignorar)$/.test(t)) return { descartar: true };
  if(/^regras$/.test(t)) return { resposta: (ctx.regras || []).length ? "Regras aprendidas:\n" + ctx.regras.map(r => `• ${r.palavra} → ${nomeCat(ctx.doc, r.cat)}`).join("\n") : "Ainda não aprendi nenhuma regra. Elas nascem quando você corrige a categoria de um lançamento." };
  const esq = t.match(/^(?:esquece|apaga|remove|tira) a regra d[oae]s?\s+(.+)$/);
  if(esq) return { esquecerRegra: palavraDe(esq[1]) };
  /* resumo do mês: "como está dezembro?", "dezembro", "resumo de dezembro", "como tá o mês" → formato fixo, sem Claude */
  const rm = t.match(/^(?:(?:como (?:esta|ta)|resumo|resumo de|resumo do|mostra|ver)\s+)?(?:o mes de |o mes |mes de )?(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro|o mes|este mes|esse mes|mes)$/);
  /* só o nome do mês ("dezembro") com uma pergunta pendente é a resposta dela, não pedido de resumo */
  if(rm && (rm[0] !== rm[1] || (!/mes$/.test(rm[1]) && !ctx.aguardando && !ctx.pergunta))){
    const nome = /mes$/.test(rm[1]) ? C.hoje(ctx.agora).mes : MESES_PT[norm(rm[1])], m = C.mesPorNome(ctx.doc, nome);
    return { resposta: m ? C.textoMes(ctx.doc, m) : `Ainda não existe o mês ${nome} no site.` };
  }
  if(/^(sonhos|meus sonhos|como estao (os )?(meus )?sonhos)$/.test(t)) return { resposta: X.textoTodas(ctx.doc, "sonho", ctx.agora) };
  if(/^(investimentos|meus investimentos|como estao (os )?(meus )?investimentos)$/.test(t)) return { resposta: X.textoTodas(ctx.doc, "investimento", ctx.agora) };
  if(/^(caixinhas|minhas caixinhas|como estao (as )?(minhas )?caixinhas|guardado|quanto (eu )?(ja )?(tenho )?guard(ei|ado))$/.test(t)) return { resposta: X.textoTodas(ctx.doc, "", ctx.agora) };
  if(/^(dividas|minhas dividas|como estao (as )?(minhas )?dividas|quanto (eu )?devo)$/.test(t)) return { resposta: Y.textoTodas(ctx.doc) };
  if(/^(desafios|meus desafios|como estao (os )?(meus )?desafios)$/.test(t)) return { resposta: textoDesafios(ctx.doc, ctx.agora) };
  if(/^(tetos|meus tetos|como estao (os )?(meus )?tetos)$/.test(t)) return { resposta: textoTetos(ctx.doc, C.mesAtual(ctx.doc, ctx.agora), ctx.agora) };
  const rp = rapido(texto, ctx);
  if(rp) return { acao: { acao: "lancar", certeza: true, itens: [rp], conteudo: texto } };
  if(/^(ajuda|help|menu|comandos)$/.test(t)) return { resposta: AJUDA };
  if(/^status$/.test(t)) return { resposta: `Ligado ✅ · última leitura ${ctx.robo.ultima || "agora"} · ${ctx.robo.lancados} lançados · ${ctx.robo.conferir} a conferir\n${C.SITE}` };
  if(/^(desfaz|desfazer|desfaca|cancela isso|cancela o ultimo lancamento)$/.test(t)) return { desfazer: true };
  const m = C.mesAtual(ctx.doc, ctx.agora);
  const pg = t.match(/^posso (gastar|comprar)[^\d]*([\d.]+(?:,\d{1,2})?)/);
  if(pg) return { resposta: C.textoPossoGastar(ctx.doc, m, Number(pg[2].replace(/\./g, "").replace(",", ".")), ctx.agora) };
  if(/quanto (ainda )?(posso|da pra|da para|consigo) gastar/.test(t)) return { resposta: C.textoPossoGastar(ctx.doc, m, 0, ctx.agora) };
  if(/^(o que|oque|quanto) (falta|tenho que|ainda tenho que|preciso) pagar|^pendencias$|^contas a pagar$/.test(t)) return { resposta: C.textoPendentes(ctx.doc, m, ctx.agora) };
  return null;
}

/* "uber 18", "padaria 12,50 no pix": se o nome bate com uma regra aprendida, lança sem chamar o Claude */
export const palavraDe = nome => norm(nome).replace(/\(\d+\/\d+\)/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
export function rapido(texto, ctx){
  const m = String(texto || "").trim().match(/^([^\d,;\n]{2,40}?)\s+(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)(?:\s+(?:no|na|em|via|pelo|pela)\s+(pix|d[eé]bito|cr[eé]dito|dinheiro|cart[aã]o))?$/i);
  if(!m) return null;
  const p = palavraDe(m[1]), regra = (ctx.regras || []).find(r => p === r.palavra);
  if(!regra || !ctx.doc.categorias.some(c => c.id === regra.cat)) return null;
  const pago = ctx.doc.status.find(s => s.modo === "pago");
  const valor = Number(m[2].replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", "."));
  if(!pago || !(valor > 0)) return null;
  const nome = m[1].trim();
  return { destino: "mes", nome: nome.charAt(0).toUpperCase() + nome.slice(1), valor, mes: C.hoje(ctx.agora).mes, cat: regra.cat, status: pago.id, venc: "", natureza: "", descricao: m[3] ? m[3].toLowerCase() : "", parcelas: 1, freq: "", cx: "", dv: "" };
}

/* ---------- desafios (desafios.js; o mesmo cálculo do site) ---------- */
const dataBr = s => s ? s.slice(8, 10) + "/" + s.slice(5, 7) : "";
const diaDe = agora => C.hoje(agora).iso;
const agoraLocal = agora => { const [y, m, d] = diaDe(agora).split("-").map(Number); return new Date(y, m - 1, d, 12); };
export function linhaDesafio(doc, x, agora){
  const s = D.situacao(doc, x, agoraLocal(agora)), n = x.tipo === "sem" ? s.atual : s.total;
  const barra = x.meta > 0 ? " " + "█".repeat(Math.round(s.progresso * 10)) + "░".repeat(10 - Math.round(s.progresso * 10)) + " " + n + "/" + x.meta : "";
  return `${s.concluido ? "🏆" : "🔥"} ${x.nome}: ${n} ${n === 1 ? "dia" : "dias"}${barra}${x.tipo === "marcar" && s.atual > 1 ? " · sequência " + s.atual : ""}${s.recorde > n ? " · recorde " + s.recorde : ""}${x.fim ? " · encerrado" : ""}`;
}
export function textoDesafios(doc, agora){
  const l = (doc.desafios || []).filter(x => !x.fim);
  if(!l.length) return "Nenhum desafio em andamento. Ex.: \"desafio 30 dias sem delivery\" ou \"desafio academia 20 dias\". Também dá para criar no site.";
  return l.map(x => linhaDesafio(doc, x, agora)).join("\n") + "\n" + C.SITE;
}
/* pergunta pelo próximo dia sem resposta de um desafio de marcar (vem junto da primeira resposta do dia) */
export function perguntaDesafio(doc, agora){
  const p = D.semResposta(doc, agoraLocal(agora))[0];
  return p ? { pergunta: { tipo: "desafioDia", id: p.id, dia: p.dia }, texto: `🔥 Desafio "${p.nome}": e no dia ${dataBr(p.dia)}, você fez? (sim/não)` } : null;
}
/* desafios "sem" que os itens lançados recomeçam */
function quebrasDesafio(doc, itens, agora){
  return itens.filter(i => i.destino === "mes").flatMap(i => D.quebrados(doc, i)).filter((x, k, a) => a.indexOf(x) === k)
    .map(x => `💥 Desafio "${x.nome}" recomeçou do zero (recorde ${D.situacao(doc, x, agoraLocal(agora)).recorde} dias).`);
}

/* ---------- tetos (tetos.js; o mesmo cálculo do site) ---------- */
const ROT = { ok: "🟢", perto: "🟡", estourou: "🔴" };
const linhaTeto = x => `${ROT[x.faixa]} ${x.nome}: ${isFinite(x.uso) ? Math.round(x.uso * 100) + "%" : "sem base"} · ${C.brl(x.gasto)} de ${C.brl(x.teto)} (${x.pct}%)`;
export function textoTetos(doc, m, agora){
  if(!m) return "Ainda não existe o mês atual no site.";
  const s = T.situacao(doc, m).sort((a, b) => b.uso - a.uso);
  if(!s.length) return "Nenhum teto ainda. Ex.: \"teto de Despesas Pessoais 10%\". Também dá para criar no site, em Tetos.";
  const dias = T.diasRestantes(m, agora);
  return `Tetos de ${m.nome} (base ${C.brl(T.base(m))}${dias != null ? ", faltam " + dias + " dias" : ""}):\n` + s.map(linhaTeto).join("\n") + "\n" + C.SITE;
}
/* tetos em 🟡/🔴 que os itens lançados tocam (para avisar na confirmação) */
export function alertasTetos(doc, itens){
  const out = [];
  for(const i of itens.filter(i => i.destino === "mes")){
    const m = C.mesPorNome(doc, i.mes); if(!m) continue;
    T.situacao(doc, m).filter(x => x.faixa !== "ok" && T.cai(doc, i, x.alvo)).forEach(x => { const l = "⚠️ " + linhaTeto(x); if(!out.includes(l)) out.push(l); });
  }
  return out;
}
export const recorrentesDoDia = (doc, agora) => { const m = C.mesAtual(doc, agora); return m ? A.recorrentesFaltando(doc, m).map(x => `🔁 ${x.nome} ainda não está em ${m.nome}`) : []; };
export const tetosDoDia = (doc, agora) => { const m = C.mesAtual(doc, agora); return m ? T.situacao(doc, m).filter(x => x.faixa !== "ok").map(x => `${ROT[x.faixa]} ${x.nome} ${isFinite(x.uso) ? Math.round(x.uso * 100) + "%" : ""}`) : []; };

/* lançamentos que o Claude pode apontar para mudar status/corrigir: mês atual e anterior */
export function linhas(doc, agora){
  const reais = doc.meses.filter(m => m.tipo !== "cenario"), atual = C.mesAtual(doc, agora);
  const i = atual ? reais.indexOf(atual) : reais.length - 1;
  const meses = reais.slice(Math.max(0, i - 1), i + 1), out = [];
  meses.forEach(m => m.itens.forEach(it => { if(it.nome) out.push({ n: out.length + 1, onde: m.id, rotulo: m.nome, nome: it.nome, valor: it.valor || 0, status: it.status }); }));
  return out;
}

const ITEM = { type: "object", required: ["destino", "nome", "valor", "mes", "cat", "status", "venc", "natureza", "descricao"], properties: {
  destino: { enum: ["mes", "entrada"] }, nome: { type: "string" }, valor: { type: "number" }, mes: { type: "string" }, cat: { type: "string" },
  status: { type: "string" }, venc: { type: "string" }, natureza: { type: "string" }, descricao: { type: "string" },
  parcelas: { type: "integer" }, freq: { type: "string" }, cx: { type: "string" }, dv: { type: "string" }, data: { type: "string" } } };
ITEM.required.push("parcelas", "freq", "cx", "dv", "data");
const DIVIDA = { type: "object", required: ["op", "dv", "nome", "valor", "prazo", "mes", "busca"], properties: {
  op: { enum: ["", "criar", "editar", "aumentar", "ligar", "desligar", "excluir", "consultar"] }, dv: { type: "string" }, nome: { type: "string" }, valor: { type: "number" }, prazo: { type: "string" },
  mes: { type: "string" }, busca: { type: "string" } } };
const CAIXA = { type: "object", required: ["op", "cx", "nome", "meta", "prazo", "inicial", "mae", "grupo", "para", "valor", "origem", "tipo", "horizonte"], properties: {
  origem: { enum: ["", "novo", "geral"] }, tipo: { enum: ["", "sonho", "investimento"] }, horizonte: { enum: ["", "curto", "medio", "longo"] },
  op: { enum: ["", "criar", "editar", "excluir", "transferir", "comprar", "reabrir", "consultar"] }, cx: { type: "string" }, nome: { type: "string" }, meta: { type: "number" },
  prazo: { type: "string" }, inicial: { type: "number" }, mae: { type: "string" }, grupo: { type: "string" }, para: { type: "string" }, valor: { type: "number" } } };
const TETO = { type: "object", required: ["op", "alvo", "pct"], properties: { op: { enum: ["", "definir", "remover", "alerta"] }, alvo: { type: "string" }, pct: { type: "number" } } };
const DESAFIO = { type: "object", required: ["op", "id", "nome", "tipo", "alvo", "palavra", "meta", "inicio", "data"], properties: {
  op: { enum: ["", "criar", "editar", "marcar", "desmarcar", "encerrar", "reabrir", "excluir", "consultar"] }, id: { type: "string" }, nome: { type: "string" },
  tipo: { enum: ["", "sem", "marcar"] }, alvo: { type: "string" }, palavra: { type: "string" }, meta: { type: "integer" }, inicio: { type: "string" }, data: { type: "string" } } };
const MESNOVO = { type: "object", required: ["nome", "tipo", "copiar", "status", "entrada", "sobra"], properties: {
  nome: { type: "string" }, tipo: { enum: ["", "real", "cenario"] }, copiar: { type: "string" }, status: { type: "string" }, entrada: { type: "number" }, sobra: { type: "boolean" } } };
const CENARIO = { type: "object", required: ["renda", "gasto", "inicio", "reserva"], properties: { renda: { type: "number" }, gasto: { type: "number" }, inicio: { type: "string" }, reserva: { type: "array", items: { type: "string" } } } };
export const ESQUEMA = JSON.stringify({ type: "object", required: ["acao", "itens", "alvos", "caixas", "dividas", "tetos", "desafios", "cenario", "mesNovo", "resposta", "certeza", "duvida", "conteudo"], properties: {
  acao: { enum: ["lancar", "status", "corrigir", "caixinha", "divida", "teto", "desafio", "cenario", "mes", "consulta", "resposta_duvida", "conversa"] }, mesNovo: MESNOVO, caixas: { type: "array", items: CAIXA }, dividas: { type: "array", items: DIVIDA }, tetos: { type: "array", items: TETO }, desafios: { type: "array", items: DESAFIO }, cenario: CENARIO,
  itens: { type: "array", items: ITEM },
  alvos: { type: "array", items: { type: "object", required: ["n", "novoStatus", "nome", "valor", "cat", "apagar"], properties: {
    n: { type: "integer" }, novoStatus: { type: "string" }, nome: { type: "string" }, valor: { type: "number" }, cat: { type: "string" }, apagar: { type: "boolean" } } } },
  resposta: { type: "string" }, certeza: { type: "boolean" }, duvida: { type: "string" }, conteudo: { type: "string" } } });

export const SISTEMA = `Você é o assistente financeiro do Marcos no grupo "Financeiro" do WhatsApp. Ele manda texto, foto (comprovante, nota, print) ou áudio transcrito.
Escolha UMA ação:
- "lancar": gasto, conta, compra, pagamento ou entrada de dinheiro novo → preencha "itens".
- "status": mudar o status de lançamento(s) que já existem ("paguei a luz" → status já pago; "adia a academia" → adiado; "cancela o Spotify" → cancelado) → "alvos" com n e novoStatus.
- "corrigir": mudar nome, valor, categoria ou apagar lançamento(s) existentes ("muda o almoço para 38", "apaga o último") → "alvos".
- "caixinha": SONHOS (o que ele quer comprar ou conquistar: tem preço, seção de prazo e termina em "comprei") e INVESTIMENTOS (o que ele guarda para ficar: reserva de emergência, independência financeira) → preencha "caixas" com UMA operação por sonho/investimento, na ordem (pediu várias = várias operações; nunca deixe nenhuma de fora). Operações: criar ("quero comprar uma máquina de lavar de 2 mil, curto prazo" → op criar, tipo "sonho", nome, meta 2000 = o PREÇO, horizonte "curto"; "cria o investimento Reserva com meta de 40 mil" → tipo "investimento"; sem dizer o tipo: desejo de compra, viagem ou conquista = "sonho", dinheiro para ficar guardado = "investimento"; sonho sem preço: meta -1, o código pergunta), editar (nome, preço/meta, prazo, saldo inicial, tipo, horizonte), excluir, transferir entre eles, comprar ("comprei a máquina de lavar por 1.900", "realizei o sonho da viagem" → op comprar, cx, valor pago; sem valor: -1 e o código usa o preço), reabrir um sonho já realizado ("reabre o sonho da máquina", "não comprei a máquina, desfaz" → op reabrir, cx), consultar ("sonhos" → tipo "sonho"; "investimentos" → tipo "investimento"; os dois → tipo ""). "horizonte": curto (até 3 meses), medio (até 1 ano), longo (acima); "" = não disse/não mudar. Guardar dinheiro para um sonho ou investimento, ou tirar dele, NÃO é "caixinha": é "lancar" (veja abaixo). Ele pode chamar qualquer um deles de "caixinha": é a mesma coisa.
- "divida": dívidas (o que o Marcos deve e vai pagando aos poucos; lista DÍVIDAS, separada das caixinhas): cadastrar ("cadastra a dívida Nubank de 7 mil" → op criar, nome, valor), aumentar ("a dívida do Nubank subiu 1000", "gastei mais 1000 no cartão do Nubank" → op aumentar, dv, valor; "mes" = nome do mês em português se ele disser quando, ex. "subiu 1000 em outubro" → "outubro", senão ""), ligar um lançamento que JÁ EXISTE à dívida ("liga o pagamento do Henrique à dívida Mercado RNA" → op ligar, dv, "busca" = palavra que identifica o lançamento, ex. "henrique"), desligar ("desliga o pagamento do Henrique da dívida" → op desligar, dv, busca), editar (nome, valor inicial, prazo), excluir ou consultar → "dividas" com uma operação por dívida. Campos que não mudam: textos "", valor -1; "prazo" AAAA-MM ("-" tira). PAGAR uma dívida ("paguei 500 do Nubank") NÃO é "divida": é "lancar" com dv. Fora de "divida": "dividas" [].
- "teto": definir/mudar o teto de gasto (% da entrada do mês) de um grupo, categoria ou subcategoria ("teto de Despesas Pessoais 10%"), remover ("tira o teto de Lazer") ou mudar o aviso ("avisa com 70%") → "tetos": uma operação por teto pedido, cada uma com op definir|remover|alerta, "alvo" = id EXATO do grupo (lista GRUPOS) ou da categoria/subcategoria (lista CATEGORIAS), "pct" = a porcentagem (em alerta, o % do aviso). Fora de "teto": "tetos" [].
- "desafio": criar ("desafio 30 dias sem delivery" → tipo "sem", alvo = id da categoria/grupo e/ou palavra; "desafio academia 20 dias" → tipo "marcar"), marcar um dia cumprido ("fui na academia hoje" → op marcar, id do desafio, data AAAA-MM-DD), desmarcar, editar (nome, meta), encerrar, reabrir, excluir ou consultar → preencha "desafios" com uma operação por desafio pedido. "meta" em dias (0 = sem meta; -1 = não mudar). "inicio" AAAA-MM-DD ("" = hoje). Fora de "desafio": "desafios" [].
- "cenario": simulação "e se" de renda × reserva ("se a renda cair para 5 mil a partir de janeiro, até quando a reserva aguenta?") → "cenario": renda (por mês), gasto (por mês; 0 = usar a média dos últimos meses), inicio (nome do mês em português; "" = o próximo), reserva (ids das caixinhas; [] = todas). O código faz a conta. Fora de "cenario": renda 0, gasto 0, inicio "", reserva [].
- "mes": criar um mês ou cenário com NOME LIVRE ("cria o mês Janeiro 2.0", "faz uma versão 2 de janeiro") e/ou copiar para um mês/cenário (novo ou da lista MESES) os itens de outros meses ("põe nele tudo que existe nos outros meses, tudo pendente") → "mesNovo": nome (como ele disse; se já existe em MESES, o nome EXATO de lá), tipo ("real", "cenario" ou "" = o código decide: nome fora do calendário vira cenário), copiar ("" = não copia; "tudo" = os itens de todos os outros meses reais, qualquer status, um por nome; ou o nome de UM mês de origem), status (id EXATO da lista STATUS que os itens copiados recebem; "" = sem status), entrada (valor da entrada do mês novo; -1 = não disse), sobra (true só se pedir para trazer a sobra do mês anterior; "não pega sobra" = false). Isso EXISTE e funciona: nunca responda que só dá para usar meses do calendário. Fora de "mes": mesNovo com nome "", tipo "", copiar "", status "", entrada -1, sobra false.
- "resposta_duvida": a mensagem responde à DÚVIDA PENDENTE (se houver) → "itens" finais completos do lançamento original, já corrigidos com a resposta.
- "consulta": pergunta sobre os dados → responda em "resposta", curto (WhatsApp), usando SÓ os números dos DADOS (não recalcule nada que já esteja lá; some só o que for pedido). Se não der para responder com os dados, diga. Listas: SEMPRE um item por linha começando com "• " (nunca vários itens na mesma linha separados por vírgula ou "·"), com um título por seção. Nunca diga que não pode mudar o formato das respostas.
- "conversa": cumprimento, agradecimento ou algo fora de finanças → "resposta" curta e cordial; nada muda.
Regras dos itens:
- destino "mes" (gasto): "mes" = nome do mês em português em que aconteceu/vence (sem dizer: o mês da mensagem). destino "entrada" (dinheiro que entra): com "mes", cat "" e status "". "natureza": sempre "".
- Desejo de compra ou sonho ("quero comprar X", "meu sonho é Y") NÃO é "lancar": é "caixinha" com op criar e tipo "sonho". Tarefa, obrigação ou projeto que não é compra nem gasto feito: use "conversa" e responda que você não guarda mais esse tipo de anotação; se for uma conta a pagar, ofereça lançar no mês com vencimento.
- "cat": id EXATO da lista de categorias, a subcategoria mais específica. "status": id EXATO da lista de status. Gasto relatado ou comprovante sem dizer se foi pago → já pago (isso sozinho não é dúvida).
- "data": AAAA-MM-DD do dia em que o gasto/entrada aconteceu ("ontem", "sexta", data do comprovante); sem indicação, "" (vale a data da mensagem).
- "venc": AAAA-MM-DD se for conta com vencimento, senão "". "descricao": detalhe curto útil ou "".
- Nota/comprovante = um item com o total. Vários gastos diferentes = vários itens.
- "parcelas": 1, ou o número de vezes em compra parcelada ("300 em 3x" → valor 300 TOTAL e parcelas 3). "freq": "" ou a recorrência de conta fixa ("todo mês" → mensal; também semanal, quinzenal, bimestral, trimestral, semestral, anual).
- "cx": "" ou o id EXATO do sonho/investimento (lista SONHOS E INVESTIMENTOS). Guardar ("guarda 200 na viagem") = destino "mes", cx, status já pago (ou a pagar se disser "vou guardar"), cat "" (o código escolhe a de reserva). Tirar/resgatar ("tira 50 da reserva") = destino "entrada" com cx.
- "dv": "" ou o id EXATO da dívida. Pagar dívida ("paguei 500 do Nubank", "parcela do empréstimo 300") = destino "mes", dv da dívida, cx "", status já pago (ou a pagar se ainda vai pagar), cat "" (o código usa Quitação de Dívidas). Nunca cx e dv juntos.
- REGRAS APRENDIDAS: se o nome do gasto bate com uma regra, use a categoria dela.
Regras de cada operação de "caixas": campos que não mudam: textos "", números -1 (meta, inicial, valor); "tipo" e "horizonte" "" quando não mudam. "prazo" AAAA-MM (ou "-" para tirar o prazo). "mae": id da caixinha mãe ao criar subcaixinha (se a mãe está sendo criada nesta mesma mensagem, o NOME dela, e a mãe vem antes na lista), senão "". "cx": a caixinha alvo (em transferir, a de origem) e "para" a de destino. Ao criar com valor ("cria a sub Hotel na Viagem e põe 100"): "valor" 100 e "origem" "novo" (dinheiro novo); "origem" "geral" só se disser que sai do que já estava na caixinha ("tira 100 do que já tinha", "dos 500"). Fora de "caixinha": "caixas" [].
Regras dos alvos: "n" = número da linha em LANÇAMENTOS. Campos que não mudam: novoStatus "", nome "", valor 0, cat "", apagar false. "o último" = o de maior n do mês atual.
certeza = false se houver dúvida real (valor ilegível, categoria ambígua, não dá para saber qual lançamento); explique em "duvida" como UMA pergunta curta e direta ao Marcos. Se certeza true, duvida "".
"conteudo": uma frase do que a mensagem diz/mostra. Campos sem uso: listas vazias e textos "".`;

export function prompt(msg, doc, ctx){
  const cat = id => doc.categorias.find(c => c.id === id), gr = id => doc.grupos.find(g => g.id === id);
  const caminho = c => { const p = c.pai ? cat(c.pai) : null, g = gr((p || c).grupo); return [g && g.nome, p && p.nome, c.nome].filter(Boolean).join(" › "); };
  const st = id => (doc.status.find(s => s.id === id) || { nome: "sem status" }).nome;
  const sig = { pago: "já pago/feito", conta: "a pagar/em aberto", fora: "cancelado", adiado: "adiado" };
  return `Data da mensagem: ${msg.quando.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
${ctx.aguardando ? `DÚVIDA PENDENTE (perguntada ao Marcos): "${ctx.aguardando.pergunta}" sobre a mensagem: ${ctx.aguardando.conteudo}\nProposta de antes: ${JSON.stringify(ctx.aguardando.itens)}\n` : ""}${ctx.memoria && ctx.memoria.length ? "CONVERSA RECENTE:\n" + ctx.memoria.map(x => x.quem + ": " + x.texto).join("\n") + "\n" : ""}
${ctx.arquivo ? `A mensagem tem um anexo: leia o arquivo "${ctx.arquivo}" (pasta atual) com a ferramenta Read.\n` : ""}MENSAGEM AGORA (${msg.tipo}): ${msg.texto || "(sem texto)"}

LANÇAMENTOS (n | onde | nome | valor | status):
${ctx.linhas.map(l => `${l.n} | ${l.rotulo} | ${l.nome} | ${C.brl(l.valor)} | ${st(l.status)}`).join("\n") || "(nenhum)"}

DADOS:
${C.dadosParaPergunta(doc, msg.quando)}

STATUS (id | nome | significado):
${doc.status.map(s => s.id + " | " + s.nome + " | " + (sig[s.modo] || s.modo)).join("\n")}

SONHOS E INVESTIMENTOS (id | nome | tipo | seção | nível | já guardado | preço ou meta | prazo):
${X.lista(doc, msg.quando)}

DÍVIDAS (id | nome | falta | total | prazo):
${Y.lista(doc)}

MESES (nome | tipo): ${doc.meses.map(m => m.nome + " | " + (m.tipo === "cenario" ? "cenário" : "real")).join(" ; ")}

GRUPOS (id | nome): ${doc.grupos.map(g => g.id + " | " + g.nome).join(" ; ")}

TETOS (alvo | % | situação do mês atual): ${(() => { const m = C.mesAtual(doc, msg.quando); return m && T.situacao(doc, m).length ? T.situacao(doc, m).map(x => x.alvo + " | " + x.pct + "% | " + linhaTeto(x)).join(" ; ") : "(nenhum)"; })()}

DESAFIOS (id | nome | tipo | situação): ${(doc.desafios || []).map(x => x.id + " | " + x.nome + " | " + x.tipo + (x.tipo === "sem" ? " (" + D.descricao(doc, x) + ")" : "") + " | " + linhaDesafio(doc, x, msg.quando)).join(" ; ") || "(nenhum)"}

REGRAS APRENDIDAS (palavra → categoria id): ${(ctx.regras || []).map(r => r.palavra + " → " + r.cat).join(" ; ") || "(nenhuma)"}

CATEGORIAS (id | caminho):
${doc.categorias.map(c => c.id + " | " + caminho(c)).join("\n")}`;
}

const nomeCat = (doc, id) => { const c = doc.categorias.find(x => x.id === id); if(!c) return "sem categoria"; const p = c.pai && doc.categorias.find(x => x.id === c.pai); return (p ? p.nome + " › " : "") + c.nome; };
const nomeCx = (doc, id) => ((doc.caixinhas || []).find(c => c.id === id) || { nome: "?" }).nome;
const parcelaFinal = i => { let n = L.nomeMes(i.mes); for(let k = 1; k < i.parcelas; k++) n = L.proximoNome(n); return n; };
/* categoria para "guardar na caixinha": a já usada com ela, senão uma de reserva/poupança (como o app) */
function catCaixa(doc, cx){
  for(const m of doc.meses) for(const it of m.itens) if(it.cx === cx && it.cat) return it.cat;
  const c = doc.categorias.find(x => /reserva|guard|poupan|invest/i.test(x.nome)); return c ? c.id : "";
}
/* categoria para "pagar dívida": a já usada com ela, senão Quitação de Dívidas (como o site) */
function catDivida(doc, dv){
  for(const m of doc.meses) for(const it of m.itens) if(it.dv === dv && it.cat) return it.cat;
  const c = doc.categorias.find(x => /quita[cç][aã]o de d[ií]vidas/i.test(x.nome)); return c ? c.id : "";
}
const nomeDv = (doc, id) => ((doc.dividas || []).find(x => x.id === id) || { nome: "?" }).nome;
const nomeSt = (doc, id) => (doc.status.find(s => s.id === id) || { nome: "sem status" }).nome;
function rodape(doc, agora, meses){
  const ms = [...new Set(meses)].map(n => C.mesPorNome(doc, n)).filter(Boolean);
  if(!ms.length){ const m = C.mesAtual(doc, agora); if(m) ms.push(m); }
  return ms.map(m => C.textoResumo(doc, m)).join("\n");
}
function confirmacao(doc, itens, agora){
  const l = itens.map(i => i.destino === "entrada" ? `💰 Entrada em ${i.mes}: ${i.nome} ${C.brl(i.valor)}`
    : i.destino === "vida" ? `🌱 Gestão da Vida: ${i.nome}${i.valor ? " · " + C.brl(i.valor) : ""} · ${nomeCat(doc, i.cat)}`
    : `✅ ${i.mes}: ${i.nome} ${C.brl(i.valor)}${i.parcelas > 1 ? ` em ${i.parcelas}x (${C.brl(Math.floor(i.valor * 100 / i.parcelas) / 100)}/mês até ${parcelaFinal(i)})` : ""} · ${nomeCat(doc, i.cat)} · ${i.parcelas > 1 ? "1ª " + nomeSt(doc, i.status) + ", demais Pendente" : nomeSt(doc, i.status)}${i.venc ? " · vence " + i.venc.slice(8, 10) + "/" + i.venc.slice(5, 7) : ""}${i.freq ? " · 🔁 " + i.freq : ""}${i.dv ? " · 💳 " + nomeDv(doc, i.dv) : i.cx ? " · 🐷 " + nomeCx(doc, i.cx) : ""}`)
    .map((t, k) => itens[k].destino === "entrada" && itens[k].cx ? `↩️ Resgate de ${nomeCx(doc, itens[k].cx)} em ${itens[k].mes}: ${C.brl(itens[k].valor)}` : t);
  const cxsUsadas = [...new Set(itens.filter(i => i.cx && !i.dv).map(i => i.cx))].map(id => doc.caixinhas.find(c => c.id === id)).filter(Boolean);
  const dvsUsadas = [...new Set(itens.filter(i => i.dv && i.destino === "mes").map(i => i.dv))].map(id => (doc.dividas || []).find(x => x.id === id)).filter(Boolean);
  const av = alertasTetos(doc, itens).concat(quebrasDesafio(doc, itens, agora));
  return `${l.join("\n")}${av.length ? "\n" + av.join("\n") : ""}${cxsUsadas.length ? "\n" + cxsUsadas.map(c => X.texto(doc, c)).join("\n") : ""}${dvsUsadas.length ? "\n" + dvsUsadas.map(x => Y.texto(doc, x)).join("\n") : ""}\n${rodape(doc, agora, itens.filter(i => i.destino !== "vida").map(i => i.mes))}\nErrado? responda "desfaz" ou diga o que corrigir.\n${C.SITE}`;
}

/* mês ou cenário com nome livre e/ou cópia dos itens de outros meses (um por nome; vale a versão do mês mais novo;
   linhas de mesmo nome dentro do mesmo mês vêm todas). Só acrescenta o que o destino ainda não tem pelo nome,
   então repetir o pedido não duplica nada. */
export function mesNovo(doc, o){
  const nome = String(o.nome || "").trim().replace(/\s+/g, " ");
  if(!nome) return { mudou: false, resposta: "❓ Qual o nome do mês?" };
  const st = o.status && doc.status.some(s => s.id === o.status) ? o.status : null;
  let m = doc.meses.find(x => norm(x.nome) === norm(nome)), criado = false;
  if(!m){
    const tipo = o.tipo === "real" || o.tipo === "cenario" ? o.tipo : L.nomeMes(nome) ? "real" : "cenario";
    const reais = doc.meses.filter(x => x.tipo !== "cenario"), ent = o.entrada >= 0 ? Math.round(o.entrada * 100) / 100 : 0;
    m = { id: idNovo("mes"), nome, tipo, entrada: ent, entradas: [{ nome: "Entrada", valor: ent }], baseSaidas: false,
      sobraAnterior: tipo === "real" && o.sobra && reais.length ? "pendente" : "nao", transferencias: [], itens: [{ nome: "", valor: 0, cat: null, status: null }] };
    doc.meses.splice(tipo === "real" ? reais.length : doc.meses.length, 0, m);   /* a ordem guardada é reais, depois cenários */
    criado = true;
  }
  let n = 0;
  if(o.copiar){
    const outros = doc.meses.filter(x => x !== m && x.tipo !== "cenario");
    const fontes = norm(o.copiar) === "tudo" ? outros.reverse() : doc.meses.filter(x => x !== m && norm(x.nome) === norm(o.copiar));
    if(!fontes.length) return { mudou: criado, resposta: (criado ? `🗓️ "${m.nome}" criado, mas ` : "") + `não achei o mês "${o.copiar}" para copiar.` };
    const vistos = new Set(m.itens.filter(it => it.nome).map(it => norm(it.nome)));
    for(const f of fontes){
      const doMes = new Set();
      for(const it of f.itens){
        const k = norm(it.nome);
        if(!k || vistos.has(k)) continue;
        doMes.add(k);
        const r = { nome: it.nome.trim(), valor: it.valor || 0, cat: it.cat || null, status: st }, det = {};
        if(it.cx) r.cx = it.cx;
        if(it.dv) r.dv = it.dv;
        for(const c in it.det || {}) if(c !== "ref" && c !== "obs" && c !== "data") det[c] = it.det[c];
        if(Object.keys(det).length) r.det = det;
        let p = m.itens.length;
        while(p > 0 && L.vazio(m.itens[p - 1])) p--;
        m.itens.splice(p, 0, r); n++;
      }
      doMes.forEach(k => vistos.add(k));
    }
  }
  const oQue = m.tipo === "cenario" ? "Cenário" : "Mês";
  const partes = [criado ? `🗓️ ${oQue} "${m.nome}" criado` : `🗓️ ${oQue} "${m.nome}"`,
    o.copiar ? (n ? `${n} ${n === 1 ? "item copiado" : "itens copiados"}${st ? " como " + nomeSt(doc, st) : ""}` : "já tinha todos os itens: nada a copiar") : "",
    criado && o.entrada >= 0 ? "entrada " + C.brl(m.entrada) : "", criado ? (m.sobraAnterior === "pendente" ? "sobra do mês anterior a decidir" : "sem sobra de outros meses") : "",
    !criado && o.entrada >= 0 ? "a entrada de um mês que já existe eu não troco por aqui: ajuste no site" : ""].filter(Boolean);
  return { mudou: criado || n > 0, resposta: partes.join(" · ") + "\n" + C.textoResumo(doc, m) + (criado || n ? "\n" + C.SITE : "") };
}

/* acha no documento atual o lançamento que a linha apontava (por onde + nome + valor; a posição pode ter mudado) */
function achar(doc, l){
  if(l.onde === "vida") return (doc.vida || []).find(v => v.id === l.id) || null;
  const m = doc.meses.find(x => x.id === l.onde);
  return m ? m.itens.find(it => it.nome === l.nome && (it.valor || 0) === l.valor) || null : null;
}

/* ctx: {agora, ref, linhas, aguardando:{ref}, desfazer:{ref, entradas}} → {mudou, resposta, situacao, aplicado} */
/* várias operações de caixinha/teto/desafio na mesma mensagem: uma de cada vez, sobre o mesmo documento */
const LISTA = { caixinha: ["caixas", "caixa"], divida: ["dividas", "divida"], teto: ["tetos", "teto"], desafio: ["desafios", "desafio"] };
export function executar(a, doc, ctx){
  const li = LISTA[a.acao];
  if(li && Array.isArray(a[li[0]])){
    const ops = a[li[0]].filter(o => o && o.op);
    if(ops.length <= 1) return executar({ ...a, [li[0]]: undefined, [li[1]]: ops[0] || {} }, doc, ctx);
    const rs = [];
    for(const o of ops){ const r = executar({ ...a, [li[0]]: undefined, [li[1]]: o }, doc, ctx); rs.push(r); if(r.confirmar) break; }
    const limpa = t => t.split("\n").filter(l => l !== C.SITE).join("\n");
    const conf = rs.find(r => r.confirmar);
    /* resposta enxuta: a linha principal de cada operação e, no fim, a árvore de cada caixinha-mãe que ganhou sub */
    const maes = [...new Set(rs.map(r => r.mae).filter(Boolean))].map(id => (doc.caixinhas || []).find(c => c.id === id)).filter(Boolean);
    const arvore = maes.map(m => [X.texto(doc, m), ...(doc.caixinhas || []).filter(c => c.pai === m.id).map(c => "   " + X.texto(doc, c))].join("\n"));
    const linhas = rs.map(r => maes.length ? limpa(r.resposta).split("\n")[0] : limpa(r.resposta));
    return { mudou: rs.some(r => r.mudou), situacao: "consulta", resposta: linhas.join(maes.length ? "\n" : "\n\n") + (arvore.length ? "\n\n" + arvore.join("\n\n") : "") + (rs.some(r => r.mudou) ? "\n" + C.SITE : ""),
      ...(conf ? { confirmar: conf.confirmar } : {}), ...(rs.some(r => r.limparPergunta) ? { limparPergunta: true } : {}), ...(rs.some(r => r.limparUltimo) ? { limparUltimo: true } : {}) };
  }
  C.ajustarSobras(doc);
  if(a.acao === "sobra") return { ...C.responderSobra(doc, ctx.pergunta, a.resp, L.mesPara), situacao: "consulta", limparPergunta: true };
  if(a.acao === "caixinha"){
    if(!a.caixa || !a.caixa.op) return { mudou: false, resposta: "❓ " + (a.duvida || "O que fazer com o sonho ou investimento?"), situacao: "consulta" };
    const mes = C.mesAtual(doc, ctx.agora), pago = doc.status.find(s => s.modo === "pago");
    const guardar = (cx, v) => L.lancar(doc, [{ destino: "mes", mes: mes.nome, nome: "Guardar " + cx.nome, valor: v, cat: catCaixa(doc, cx.id), status: pago ? pago.id : null, cx: cx.id }], ctx.ref, C.hoje(ctx.agora).iso);
    const r = X.operar(doc, a.caixa, { mes, confirmado: !!ctx.confirmado, idNovo, guardar, agora: ctx.agora });
    return { ...r, resposta: r.resposta + (r.mudou ? "\n" + C.SITE : ""), situacao: "consulta", limparPergunta: !!ctx.confirmado };
  }
  if(a.acao === "divida"){
    if(!a.divida || !a.divida.op) return { mudou: false, resposta: "❓ " + (a.duvida || "O que fazer com a dívida?"), situacao: "consulta" };
    const r = Y.operar(doc, a.divida, { mes: C.mesAtual(doc, ctx.agora), mesDe: n => C.mesPorNome(doc, L.nomeMes(n) || n), confirmado: !!ctx.confirmado, idNovo });
    return { ...r, resposta: r.resposta + (r.mudou ? "\n" + C.SITE : ""), situacao: "consulta", limparPergunta: !!ctx.confirmado };
  }
  if(a.acao === "duplicata"){
    const p = ctx.pergunta || {};
    if(a.resp !== "sim") return { mudou: false, resposta: "Ok, não lancei de novo.", situacao: "ignorado", limparPergunta: true };
    return { ...executar({ acao: "lancar", certeza: true, itens: p.itens || [] }, doc, { ...ctx, ref: p.ref, forcar: true, agora: p.quando ? new Date(p.quando) : ctx.agora }), limparPergunta: true };
  }
  if(a.acao === "nota"){
    const alvo = ctx.alvoNota; let n = 0;
    if(alvo) doc.meses.forEach(m => m.itens.forEach(it => { if(it.det && (it.det.ref === alvo.ref || it.det.obs === alvo.ref)){
      if(it.det.obs === alvo.ref) it.det.ref = alvo.ref;   /* lançamento antigo: a referência sai das Observações */
      it.det.obs = it.det.obs && it.det.obs !== alvo.ref ? it.det.obs + "\n" + a.texto : a.texto; n++; } }));
    return n ? { mudou: true, resposta: `📝 Nota guardada em ${n === 1 ? "1 lançamento" : n + " lançamentos"}: "${a.texto}"\n${C.SITE}`, situacao: "consulta" }
      : { mudou: false, resposta: "Não achei o lançamento para pôr a nota. Responda (citando) à confirmação dele com \"obs: …\".", situacao: "consulta" };
  }
  if(a.acao === "mes") return { ...mesNovo(doc, a.mesNovo || {}), situacao: "consulta" };
  if(a.acao === "cenario"){
    const o = a.cenario || {}, ids = (o.reserva || []).filter(id => (doc.caixinhas || []).some(c => c.id === id));
    if(!(o.renda >= 0)) return { mudou: false, resposta: "❓ Qual seria a renda por mês?", situacao: "consulta" };
    const r = A.simular(doc, { renda: o.renda, gasto: o.gasto, reservaIds: ids, inicio: L.nomeMes(o.inicio) }, ctx.agora);
    const nomes = ids.length ? ids.map(id => doc.caixinhas.find(c => c.id === id).nome).join(", ") : "todas as caixinhas";
    const base = `Renda ${C.brl(r.renda)}/mês · gasto ${C.brl(r.gasto)}/mês${o.gasto > 0 ? "" : " (média dos últimos meses)"} · reserva ${C.brl(r.reserva)} (${nomes})`;
    const fim = r.deficit <= 0.005 ? `✅ Sobra ${C.brl(-r.deficit)}/mês: a reserva nem é usada.`
      : r.meses < 1 ? `🔴 Falta ${C.brl(r.deficit)}/mês e a reserva não cobre nem 1 mês.`
      : `⏳ Falta ${C.brl(r.deficit)}/mês: a reserva aguenta ${r.meses} ${r.meses === 1 ? "mês" : "meses"} a partir de ${r.inicio}, até ${r.ate}.`;
    return { mudou: false, resposta: `🔮 Simulação (nada foi alterado)\n${base}\n${fim}\n${C.SITE}`, situacao: "consulta" };
  }
  if(a.acao === "desafioDia"){
    const p = ctx.pergunta || {}, x = (doc.desafios || []).find(y => y.id === p.id);
    if(!x) return { mudou: false, resposta: "Esse desafio não existe mais.", situacao: "consulta", limparPergunta: true };
    const mudou = D.responderDia(x, p.dia, a.resp === "sim"), prox = perguntaDesafio(doc, ctx.agora);
    return { mudou, situacao: "consulta", resposta: (a.resp === "sim" ? `✅ ${dataBr(p.dia)} marcado.\n${linhaDesafio(doc, x, ctx.agora)}` : `Ok, ${dataBr(p.dia)} ficou sem.`) + (prox ? "\n\n" + prox.texto : ""),
      ...(prox ? { confirmar: prox.pergunta } : { limparPergunta: true }) };
  }
  if(a.acao === "desafio"){
    const o = a.desafio || {}, l = doc.desafios || (doc.desafios = []), x = l.find(y => y.id === o.id), hoje = diaDe(ctx.agora);
    const fim = r => { if(!l.length) delete doc.desafios; return { ...r, situacao: "consulta", resposta: r.resposta + (r.mudou ? "\n" + C.SITE : "") }; };
    if(o.op === "consultar") return fim({ mudou: false, resposta: x ? linhaDesafio(doc, x, ctx.agora) : textoDesafios(doc, ctx.agora) });
    if(o.op === "criar"){
      const nome = String(o.nome || "").trim(), tipo = o.tipo === "marcar" ? "marcar" : "sem";
      const okAlvo = doc.grupos.some(g => g.id === o.alvo) || doc.categorias.some(c => c.id === o.alvo);
      if(!nome || (tipo === "sem" && !okAlvo && !String(o.palavra || "").trim())) return fim({ mudou: false, resposta: "❓ " + (a.duvida || (nome ? "Sem gastar com o quê?" : "Qual o nome do desafio?")) });
      const novo = { id: D.novoId(), nome: nome.charAt(0).toUpperCase() + nome.slice(1), tipo, inicio: /^\d{4}-\d{2}-\d{2}$/.test(o.inicio) ? o.inicio : hoje, meta: Math.max(0, o.meta || 0) };
      if(tipo === "sem"){ novo.alvo = okAlvo ? o.alvo : ""; novo.palavra = String(o.palavra || "").trim(); } else novo.dias = [];
      l.push(novo);
      return fim({ mudou: true, resposta: `🏁 Desafio criado: ${novo.nome} (${D.descricao(doc, novo)}${novo.meta ? ", meta " + novo.meta + " dias" : ""})\n${linhaDesafio(doc, novo, ctx.agora)}` });
    }
    if(!x) return fim({ mudou: false, resposta: "❓ " + (a.duvida || "Qual desafio? " + (l.map(y => y.nome).join(", ") || "Não há nenhum ainda.")) });
    if(o.op === "marcar" || o.op === "desmarcar"){
      if(x.tipo !== "marcar") return fim({ mudou: false, resposta: `"${x.nome}" conta sozinho pelos lançamentos; não precisa marcar.` });
      const dia = /^\d{4}-\d{2}-\d{2}$/.test(o.data) ? o.data : hoje;
      const mudou = D.marcar(x, dia, o.op === "marcar");
      return fim({ mudou, resposta: (mudou ? (o.op === "marcar" ? "✅ Marcado " : "↩️ Desmarcado ") + dataBr(dia) + "\n" : "Já estava assim.\n") + linhaDesafio(doc, x, ctx.agora) });
    }
    if(o.op === "editar"){
      const mud = [];
      if(o.nome && o.nome.trim() && o.nome.trim() !== x.nome){ x.nome = o.nome.trim(); mud.push("nome"); }
      if(o.meta >= 0 && o.meta !== x.meta){ x.meta = o.meta; mud.push("meta " + o.meta); }
      if(/^\d{4}-\d{2}-\d{2}$/.test(o.inicio) && o.inicio !== x.inicio){ x.inicio = o.inicio; mud.push("início " + dataBr(o.inicio)); }
      return fim({ mudou: mud.length > 0, resposta: mud.length ? `✏️ ${x.nome}: ${mud.join(" · ")}\n${linhaDesafio(doc, x, ctx.agora)}` : "Nada mudou." });
    }
    if(o.op === "encerrar" || o.op === "reabrir"){ if(o.op === "encerrar") x.fim = hoje; else delete x.fim; return fim({ mudou: true, resposta: (o.op === "encerrar" ? "🏁 Encerrado: " : "▶️ Reaberto: ") + linhaDesafio(doc, x, ctx.agora) }); }
    if(o.op === "excluir"){
      if(!ctx.confirmado) return fim({ mudou: false, confirmar: { tipo: "excluirDesafio", id: x.id }, resposta: `Excluir o desafio "${x.nome}"? Responda "sim" para confirmar.` });
      doc.desafios = l.filter(y => y.id !== x.id);
      if(!doc.desafios.length) delete doc.desafios;
      return { mudou: true, situacao: "consulta", limparPergunta: true, resposta: `🗑️ Desafio "${x.nome}" excluído.` };
    }
    return fim({ mudou: false, resposta: "Não entendi o que fazer com o desafio." });
  }
  if(a.acao === "teto"){
    const o = a.teto || {}, nome = T.nomeAlvo(doc, o.alvo), m = C.mesAtual(doc, ctx.agora);
    if(o.op === "alerta"){
      if(!(o.pct > 0 && o.pct < 100)) return { mudou: false, resposta: "❓ Avisar com quantos % do teto? (entre 1 e 99)", situacao: "consulta" };
      doc.tetos = doc.tetos || { alerta: 80, lista: [] }; doc.tetos.alerta = o.pct;
      return { mudou: true, resposta: `🟡 agora avisa a partir de ${o.pct}% do teto.\n` + textoTetos(doc, m, ctx.agora), situacao: "consulta" };
    }
    if(!nome) return { mudou: false, resposta: "❓ " + (a.duvida || "De qual grupo, categoria ou subcategoria?"), situacao: "consulta" };
    if(o.op === "remover") return T.remover(doc, o.alvo) ? { mudou: true, resposta: `Teto de ${nome} removido.\n${C.SITE}`, situacao: "consulta" } : { mudou: false, resposta: `${nome} não tinha teto.`, situacao: "consulta" };
    if(o.op === "definir" && o.pct > 0 && o.pct <= 1000){
      T.definir(doc, o.alvo, Math.round(o.pct * 100) / 100);
      const x = m && T.situacao(doc, m).find(t => t.alvo === o.alvo);
      return { mudou: true, resposta: `🎯 Teto de ${nome}: ${o.pct}% da entrada do mês${x ? "\n" + linhaTeto(x) : ""}\n${C.SITE}`, situacao: "consulta" };
    }
    return { mudou: false, resposta: "❓ " + (a.duvida || "Quantos % da entrada do mês?"), situacao: "consulta" };
  }
  if(a.desfazer){
    if(!ctx.desfazer) return { mudou: false, resposta: "Não achei lançamento recente para desfazer.", situacao: "consulta" };
    const n = L.desfazer(doc, ctx.desfazer.ref, ctx.desfazer.entradas);
    return n ? { mudou: true, resposta: `↩️ Desfeito: ${n === 1 ? "1 lançamento saiu" : n + " lançamentos saíram"}.\n${rodape(doc, ctx.agora, [])}\n${C.SITE}`, situacao: "consulta", desfeito: ctx.desfazer.ref }
      : { mudou: false, resposta: "Esse lançamento já não está mais no site; nada mudou.", situacao: "consulta" };
  }
  if(a.acao === "consulta" || a.acao === "conversa") return { mudou: false, resposta: a.resposta || "Não entendi. Mande \"ajuda\" para ver o que posso fazer.", situacao: "consulta" };
  if(a.acao === "lancar" || a.acao === "resposta_duvida"){
    const ref = a.acao === "resposta_duvida" && ctx.aguardando ? ctx.aguardando.ref : ctx.ref;
    const itens = a.itens.map(i => {
      const r = { ...i, mes: i.destino !== "vida" ? (L.nomeMes(i.mes) || i.mes) : "", parcelas: Math.max(1, i.parcelas || 1), freq: L.FREQS.includes(i.freq) ? i.freq : "" };
      if(r.dv && r.destino === "mes"){ r.cx = ""; if(!r.cat) r.cat = catDivida(doc, r.dv); }
      else if(r.dv) r.dv = "";   /* dívida só em gasto do mês */
      if(r.cx && r.destino === "mes" && !r.cat) r.cat = catCaixa(doc, r.cx);
      return r;
    });
    const probl = itens.flatMap(i => L.problemas(doc, i).map(p => i.nome + ": " + p));
    if(!itens.length) return { mudou: false, resposta: a.resposta || "", situacao: "ignorado" };
    if(!a.certeza || probl.length){
      const pergunta = a.duvida || "Pode me dizer o que falta? (" + probl.join("; ") + ")";
      return { mudou: false, resposta: "❓ " + pergunta, situacao: "conferir", pergunta, itens, problemas: probl };
    }
    if(L.jaLancado(doc, ref)) return { mudou: false, resposta: "Isso já está lançado. ✅", situacao: "lancado", ref };
    if(!ctx.forcar){
      const dia = C.hoje(ctx.agora).iso, dup = itens.map(i => i.destino === "mes" && (i.parcelas || 1) === 1 && (() => { const m = C.mesPorNome(doc, i.mes);
        return m && m.itens.find(x => x.det && x.det.data === (i.data || dia) && palavraDe(x.nome) === palavraDe(i.nome) && x.valor === Math.round(i.valor * 100) / 100); })()).find(Boolean);
      if(dup) return { mudou: false, situacao: "consulta", confirmar: { tipo: "duplicata", ref, itens, quando: ctx.agora.toISOString() },
        resposta: `Você já lançou ${dup.nome} ${C.brl(dup.valor)} ${dup.det.data === dia ? "hoje" : "em " + dup.det.data.slice(8, 10) + "/" + dup.det.data.slice(5, 7)}. É outro? (sim/não)` };
    }
    const dia = C.hoje(a.acao === "resposta_duvida" && ctx.aguardando && ctx.aguardando.quando ? new Date(ctx.aguardando.quando) : ctx.agora).iso;
    const aplicado = L.lancar(doc, itens, ref, dia);
    return { mudou: true, resposta: confirmacao(doc, itens, ctx.agora), situacao: "lancado", aplicado, itens, ref };
  }
  if(a.acao === "status" || a.acao === "corrigir"){
    if(!a.certeza) return { mudou: false, resposta: "❓ " + (a.duvida || "Qual lançamento?"), situacao: "consulta" };
    const feitos = [], falhas = [], meses = [], aprendidas = [];
    for(const al of a.alvos){
      const l = ctx.linhas.find(x => x.n === al.n), it = l && achar(doc, l);
      if(!it){ falhas.push(l ? l.nome : "linha " + al.n); continue; }
      if(l.onde !== "vida") meses.push(l.rotulo);
      if(al.apagar){
        if(l.onde === "vida") doc.vida.splice(doc.vida.indexOf(it), 1);
        else { const m = doc.meses.find(x => x.id === l.onde); m.itens.splice(m.itens.indexOf(it), 1); if(!m.itens.length) m.itens.push({ nome: "", valor: 0, cat: null, status: null }); }
        feitos.push(`🗑️ ${it.nome} ${C.brl(it.valor || 0)} apagado`); continue;
      }
      const mud = [];
      if(al.novoStatus && doc.status.some(s => s.id === al.novoStatus) && al.novoStatus !== it.status){ it.status = al.novoStatus; mud.push(nomeSt(doc, al.novoStatus)); }
      if(al.nome && al.nome !== it.nome){ mud.push(`nome "${al.nome}"`); it.nome = al.nome; }
      if(al.valor > 0 && al.valor !== it.valor){ it.valor = Math.round(al.valor * 100) / 100; mud.push(C.brl(it.valor)); }
      if(al.cat && doc.categorias.some(c => c.id === al.cat) && al.cat !== it.cat){ it.cat = al.cat; mud.push(nomeCat(doc, al.cat)); aprendidas.push({ palavra: palavraDe(it.nome), cat: al.cat }); }
      feitos.push(mud.length ? `✏️ ${it.nome} → ${mud.join(" · ")}` : `${it.nome}: já estava assim`);
    }
    const resposta = [...feitos, ...falhas.map(f => `⚠️ Não achei "${f}" (mudou no site?). Nada feito nele.`), meses.length ? rodape(doc, ctx.agora, meses) : "", C.SITE].filter(Boolean).join("\n");
    return { mudou: feitos.some(f => !f.endsWith("já estava assim")), resposta: resposta + (aprendidas.length ? "\n🧠 Aprendi: " + aprendidas.map(x => `"${x.palavra}" → ${nomeCat(doc, x.cat)}`).join(", ") : ""), situacao: "consulta", aprendidas };
  }
  return { mudou: false, resposta: "Não entendi. Mande \"ajuda\" para ver o que posso fazer.", situacao: "consulta" };
}
