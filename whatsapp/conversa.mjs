// O que o assistente faz com cada mensagem do grupo. Atalhos por código (sem Claude) e, para o resto, uma ação
// estruturada que o Claude devolve e o código executa. executar() muda só o documento recebido (é chamada dentro da
// gravação condicional, então precisa dar o mesmo resultado se for repetida sobre uma versão nova do documento).
import { createRequire } from "module";
import * as C from "./contas.mjs";
const L = createRequire(import.meta.url)("../lancar.js");

export const PREFIXO = "🤖 Assistente:";
export const doRobo = texto => String(texto || "").trimStart().startsWith(PREFIXO);
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const AJUDA = `O que dá para pedir:
• Lançar: "almoço 35 no pix", "mercado 42, padaria 12", foto de comprovante, áudio
• Entrada: "caiu 1.500 da CapiHub"
• Status: "paguei a luz", "adia a academia", "cancela o Spotify"
• Corrigir: "muda o almoço para 38", "apaga o último", ou "desfaz"
• Perguntar: "quanto posso gastar?", "posso gastar 300?", "o que falta pagar?", "como está novembro?"
• "status": como estou funcionando
${C.SITE}`;

/* atalhos que não precisam do Claude. ctx: {doc, agora, robo:{ultima, lancados, conferir}} */
export function atalho(texto, ctx){
  const t = norm(texto).replace(/[?!.]+$/, "");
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

/* lançamentos que o Claude pode apontar para mudar status/corrigir: mês atual e anterior + Gestão da Vida em aberto */
export function linhas(doc, agora){
  const reais = doc.meses.filter(m => m.tipo !== "cenario"), atual = C.mesAtual(doc, agora);
  const i = atual ? reais.indexOf(atual) : reais.length - 1;
  const meses = reais.slice(Math.max(0, i - 1), i + 1), out = [];
  meses.forEach(m => m.itens.forEach(it => { if(it.nome) out.push({ n: out.length + 1, onde: m.id, rotulo: m.nome, nome: it.nome, valor: it.valor || 0, status: it.status }); }));
  (doc.vida || []).filter(v => !v.arq).forEach(v => out.push({ n: out.length + 1, onde: "vida", rotulo: "Gestão da Vida", nome: v.nome, valor: v.valor || 0, status: v.status, id: v.id }));
  return out;
}

const ITEM = { type: "object", required: ["destino", "nome", "valor", "mes", "cat", "status", "venc", "natureza", "descricao"], properties: {
  destino: { enum: ["mes", "entrada", "vida"] }, nome: { type: "string" }, valor: { type: "number" }, mes: { type: "string" }, cat: { type: "string" },
  status: { type: "string" }, venc: { type: "string" }, natureza: { type: "string" }, descricao: { type: "string" } } };
export const ESQUEMA = JSON.stringify({ type: "object", required: ["acao", "itens", "alvos", "resposta", "certeza", "duvida", "conteudo"], properties: {
  acao: { enum: ["lancar", "status", "corrigir", "consulta", "resposta_duvida", "conversa"] },
  itens: { type: "array", items: ITEM },
  alvos: { type: "array", items: { type: "object", required: ["n", "novoStatus", "nome", "valor", "cat", "apagar"], properties: {
    n: { type: "integer" }, novoStatus: { type: "string" }, nome: { type: "string" }, valor: { type: "number" }, cat: { type: "string" }, apagar: { type: "boolean" } } } },
  resposta: { type: "string" }, certeza: { type: "boolean" }, duvida: { type: "string" }, conteudo: { type: "string" } } });

export const SISTEMA = `Você é o assistente financeiro do Marcos no grupo "Financeiro" do WhatsApp. Ele manda texto, foto (comprovante, nota, print) ou áudio transcrito.
Escolha UMA ação:
- "lancar": gasto, conta, compra, pagamento ou entrada de dinheiro novo → preencha "itens".
- "status": mudar o status de lançamento(s) que já existem ("paguei a luz" → status já pago; "adia a academia" → adiado; "cancela o Spotify" → cancelado) → "alvos" com n e novoStatus.
- "corrigir": mudar nome, valor, categoria ou apagar lançamento(s) existentes ("muda o almoço para 38", "apaga o último") → "alvos".
- "resposta_duvida": a mensagem responde à DÚVIDA PENDENTE (se houver) → "itens" finais completos do lançamento original, já corrigidos com a resposta.
- "consulta": pergunta sobre os dados → responda em "resposta", curto (WhatsApp), usando SÓ os números dos DADOS (não recalcule nada que já esteja lá; some só o que for pedido). Se não der para responder com os dados, diga.
- "conversa": cumprimento, agradecimento ou algo fora de finanças → "resposta" curta e cordial; nada muda.
Regras dos itens:
- destino "mes" (gasto): "mes" = nome do mês em português em que aconteceu/vence (sem dizer: o mês da mensagem). destino "entrada" (dinheiro que entra): com "mes", cat "" e status "". destino "vida": sonho, projeto, objetivo, obrigação ou tarefa que não é gasto feito, com natureza objetivo|projeto|obrigacao|atividade|despesa e "mes" "".
- "cat": id EXATO da lista de categorias, a subcategoria mais específica. "status": id EXATO da lista de status. Gasto relatado ou comprovante sem dizer se foi pago → já pago (isso sozinho não é dúvida).
- "venc": AAAA-MM-DD se for conta com vencimento, senão "". "descricao": detalhe curto útil ou "".
- Nota/comprovante = um item com o total. Vários gastos diferentes = vários itens.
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

CATEGORIAS (id | caminho):
${doc.categorias.map(c => c.id + " | " + caminho(c)).join("\n")}`;
}

const nomeCat = (doc, id) => { const c = doc.categorias.find(x => x.id === id); if(!c) return "sem categoria"; const p = c.pai && doc.categorias.find(x => x.id === c.pai); return (p ? p.nome + " › " : "") + c.nome; };
const nomeSt = (doc, id) => (doc.status.find(s => s.id === id) || { nome: "sem status" }).nome;
function rodape(doc, agora, meses){
  const ms = [...new Set(meses)].map(n => C.mesPorNome(doc, n)).filter(Boolean);
  if(!ms.length){ const m = C.mesAtual(doc, agora); if(m) ms.push(m); }
  return ms.map(m => C.textoResumo(doc, m)).join("\n");
}
function confirmacao(doc, itens, agora){
  const l = itens.map(i => i.destino === "entrada" ? `💰 Entrada em ${i.mes}: ${i.nome} ${C.brl(i.valor)}`
    : i.destino === "vida" ? `🌱 Gestão da Vida: ${i.nome}${i.valor ? " · " + C.brl(i.valor) : ""} · ${nomeCat(doc, i.cat)}`
    : `✅ ${i.mes}: ${i.nome} ${C.brl(i.valor)} · ${nomeCat(doc, i.cat)} · ${nomeSt(doc, i.status)}${i.venc ? " · vence " + i.venc.slice(8, 10) + "/" + i.venc.slice(5, 7) : ""}`);
  return `${l.join("\n")}\n${rodape(doc, agora, itens.filter(i => i.destino !== "vida").map(i => i.mes))}\nErrado? responda "desfaz" ou diga o que corrigir.\n${C.SITE}`;
}

/* acha no documento atual o lançamento que a linha apontava (por onde + nome + valor; a posição pode ter mudado) */
function achar(doc, l){
  if(l.onde === "vida") return (doc.vida || []).find(v => v.id === l.id) || null;
  const m = doc.meses.find(x => x.id === l.onde);
  return m ? m.itens.find(it => it.nome === l.nome && (it.valor || 0) === l.valor) || null : null;
}

/* ctx: {agora, ref, linhas, aguardando:{ref}, desfazer:{ref, entradas}} → {mudou, resposta, situacao, aplicado} */
export function executar(a, doc, ctx){
  if(a.desfazer){
    if(!ctx.desfazer) return { mudou: false, resposta: "Não achei lançamento recente para desfazer.", situacao: "consulta" };
    const n = L.desfazer(doc, ctx.desfazer.ref, ctx.desfazer.entradas);
    return n ? { mudou: true, resposta: `↩️ Desfeito: ${n === 1 ? "1 lançamento saiu" : n + " lançamentos saíram"}.\n${rodape(doc, ctx.agora, [])}\n${C.SITE}`, situacao: "consulta", desfeito: ctx.desfazer.ref }
      : { mudou: false, resposta: "Esse lançamento já não está mais no site; nada mudou.", situacao: "consulta" };
  }
  if(a.acao === "consulta" || a.acao === "conversa") return { mudou: false, resposta: a.resposta || "Não entendi. Mande \"ajuda\" para ver o que posso fazer.", situacao: "consulta" };
  if(a.acao === "lancar" || a.acao === "resposta_duvida"){
    const ref = a.acao === "resposta_duvida" && ctx.aguardando ? ctx.aguardando.ref : ctx.ref;
    const itens = a.itens.map(i => ({ ...i, mes: i.destino !== "vida" ? (L.nomeMes(i.mes) || i.mes) : "" }));
    const probl = itens.flatMap(i => L.problemas(doc, i).map(p => i.nome + ": " + p));
    if(!itens.length) return { mudou: false, resposta: a.resposta || "", situacao: "ignorado" };
    if(!a.certeza || probl.length){
      const pergunta = a.duvida || "Pode me dizer o que falta? (" + probl.join("; ") + ")";
      return { mudou: false, resposta: "❓ " + pergunta, situacao: "conferir", pergunta, itens, problemas: probl };
    }
    if(L.jaLancado(doc, ref)) return { mudou: false, resposta: "Isso já está lançado. ✅", situacao: "lancado", ref };
    const aplicado = L.lancar(doc, itens, ref);
    return { mudou: true, resposta: confirmacao(doc, itens, ctx.agora), situacao: "lancado", aplicado, itens, ref };
  }
  if(a.acao === "status" || a.acao === "corrigir"){
    if(!a.certeza) return { mudou: false, resposta: "❓ " + (a.duvida || "Qual lançamento?"), situacao: "consulta" };
    const feitos = [], falhas = [], meses = [];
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
      if(al.cat && doc.categorias.some(c => c.id === al.cat) && al.cat !== it.cat){ it.cat = al.cat; mud.push(nomeCat(doc, al.cat)); }
      feitos.push(mud.length ? `✏️ ${it.nome} → ${mud.join(" · ")}` : `${it.nome}: já estava assim`);
    }
    const resposta = [...feitos, ...falhas.map(f => `⚠️ Não achei "${f}" (mudou no site?). Nada feito nele.`), meses.length ? rodape(doc, ctx.agora, meses) : "", C.SITE].filter(Boolean).join("\n");
    return { mudou: feitos.some(f => !f.endsWith("já estava assim")), resposta, situacao: "consulta" };
  }
  return { mudou: false, resposta: "Não entendi. Mande \"ajuda\" para ver o que posso fazer.", situacao: "consulta" };
}
