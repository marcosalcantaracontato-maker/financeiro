// Assistente do WhatsApp do orçamento: conecta como mais um aparelho do seu número (sessão própria em ./sessao),
// lê o grupo do convite em WHATSAPP_CONVITE e conversa por lá: lança, confirma, corrige, muda status, pergunta
// dúvidas e responde consultas sobre os dados do site (whatsapp/conversa.mjs decide; este arquivo é o WhatsApp).
// Cada mensagem vira uma linha em "mensagens" (o id dela é a chave): nunca é tratada duas vezes.
import makeWASocket, { useMultiFileAuthState, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion, fetchLatestWaWebVersion, Browsers, getContentType } from "baileys";   /* 7.0.2 estável (05/12/2026); a rc14 ficava surda entre as quedas 500 */
import QRCode from "qrcode";
import pino from "pino";
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "fs";
import { execFile, exec } from "child_process";
import { createServer } from "net";
import { fileURLToPath } from "url";
import path from "path";
import * as V from "./conversa.mjs";
import * as C from "./contas.mjs";
import * as G from "./agenda.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(readFileSync(path.join(AQUI, "../.env"), "utf8").split(/\r?\n/).filter(Boolean).map(l => l.split(/=(.*)/s).slice(0, 2)));
const SB = env.SUPABASE_URL, SR = env.SUPABASE_SERVICE_ROLE, CONVITE = env.WHATSAPP_CONVITE;
const MIDIA = path.join(AQUI, "midia"), ESTADO = path.join(AQUI, "estado.json");
mkdirSync(MIDIA, { recursive: true });

function log(...a){ const l = new Date().toLocaleString("pt-BR") + " " + a.join(" "); console.log(l); appendFileSync(path.join(AQUI, "robo.log"), l + "\n"); }
const lerEstado = () => existsSync(ESTADO) ? JSON.parse(readFileSync(ESTADO, "utf8")) : {};
const gravarEstado = e => writeFileSync(ESTADO, JSON.stringify(e, null, 2));
const mudarEstado = fn => { const e = lerEstado(); fn(e); gravarEstado(e); return e; };
const dataHora = iso => iso ? new Date(iso).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).replace(",", "") : "—";

/* ---------- banco ---------- */
async function db(caminho, opc = {}){
  const r = await fetch(SB + "/rest/v1/" + caminho, { ...opc, headers: { apikey: SR, Authorization: "Bearer " + SR, "Content-Type": "application/json", ...(opc.headers || {}) } });
  if(!r.ok) throw new Error("banco " + r.status + " " + await r.text());
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
const lerDoc = async () => { const [row] = await db("orcamento?id=eq.principal&select=versao,dados"); if(!row) throw new Error("o site ainda não criou os dados no banco (entre no site uma vez)"); return row; };
/* roda fn sobre o documento e grava só se ela disser que mudou, condicionado à versão (não atropela o site) */
async function mudarDoc(fn){
  for(let i = 0; i < 8; i++){
    const row = await lerDoc(), r = fn(row.dados);
    if(!r.mudou) return r;
    V.carimbar(row.dados);
    const l = await db("orcamento?id=eq.principal&versao=eq." + row.versao, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ dados: row.dados }) });
    if(l.length) return r;
    await new Promise(res => setTimeout(res, 300 * (i + 1)));
  }
  throw new Error("não consegui gravar: o documento mudou muitas vezes seguidas");
}
const marcarRobo = detalhe => db("robo", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ id: "whatsapp", ultima_leitura: new Date().toISOString(), detalhe }) }).catch(e => log("robo:", e.message));
const atualizar = (id, campos) => db("mensagens?id=eq." + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ ...campos, atualizado: new Date().toISOString() }) });
const lerRegras = () => db("regras?select=palavra,cat").catch(() => []);
async function aprender(l){
  if(l && l.length) await db("regras", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify(l.filter(x => x.palavra)) }).catch(e => log("regras:", e.message));
}
async function contagem(){
  const [r] = await db("robo?select=ultima_leitura");
  const ms = await db("mensagens?select=situacao");
  return { ultima: dataHora(r && r.ultima_leitura), lancados: ms.filter(m => ["lancado", "aceito"].includes(m.situacao)).length, conferir: ms.filter(m => ["conferir", "erro"].includes(m.situacao)).length };
}

/* ---------- Claude (pela assinatura: login claude.ai do Claude Code) e transcrição local ---------- */
function claude(prompt){
  return new Promise((ok, erro) => {
    const p = execFile("claude", ["-p", "--model", "sonnet", "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
      "--tools", "Read", "--allowedTools", "Read", "--system-prompt", V.SISTEMA, "--json-schema", V.ESQUEMA, "--output-format", "json"],
      { cwd: MIDIA, maxBuffer: 1 << 24, timeout: 300000 }, (e, out) => {
        if(e) return erro(new Error("claude: " + e.message.slice(0, 300)));
        try{ const d = JSON.parse(out); if(d.is_error || !d.structured_output) throw new Error(String(d.result).slice(0, 300)); ok(d.structured_output); }
        catch(x){ erro(new Error("resposta do claude: " + x.message)); }
      });
    p.stdin.end(prompt);
  });
}
const transcrever = arq => new Promise((ok, erro) => execFile("python", ["-I", path.join(AQUI, "transcrever.py"), arq], { timeout: 600000, maxBuffer: 1 << 22 }, (e, out) => e ? erro(new Error("transcrição: " + e.message.slice(0, 200))) : ok(out.trim())));

/* ---------- uma mensagem ---------- */
function ler(m){
  const c = m.message && getContentType(m.message);
  if(!c) return null;
  const x = m.message[c] || {};
  const tipos = { conversation: "texto", extendedTextMessage: "texto", imageMessage: "foto", audioMessage: "áudio", documentMessage: "documento", documentWithCaptionMessage: "documento" };
  if(!tipos[c]) return null;
  const texto = c === "conversation" ? m.message.conversation : (x.text || x.caption || (x.message && x.message.documentMessage && x.message.documentMessage.caption) || "");
  return { id: m.key.id, tipo: tipos[c], texto: texto || "", quando: new Date(Number(m.messageTimestamp) * 1000), citado: (x.contextInfo && x.contextInfo.stanzaId) || null, bruto: m };
}
const refDe = msg => `WhatsApp ${msg.quando.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }).slice(0, 5)} ${msg.quando.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })} · ref ${msg.id}`;

/* entende a mensagem e devolve {acao, ctx} (sem gravar nada) */
async function entender(msg, doc, texto, arquivo){
  const e = lerEstado(), agora = msg.quando;
  const ctx = { agora, ref: refDe(msg), linhas: V.linhas(doc, agora), memoria: e.memoria || [], arquivo: arquivo && path.basename(arquivo), regras: await lerRegras(), pergunta: e.pergunta };
  /* a dúvida pendente vale se a mensagem cita a pergunta ou veio até 24 h depois, e se ainda está "a conferir" */
  const ag = e.aguardando;
  if(ag && (msg.citado === ag.perguntaId || agora - new Date(ag.desde || ag.quando) < 864e5)){
    const [r] = await db("mensagens?id=eq." + encodeURIComponent(ag.mensagemId) + "&select=situacao");
    if(r && r.situacao === "conferir") ctx.aguardando = ag;
  }
  if(msg.tipo === "texto"){
    const at = V.atalho(texto, { doc, agora, robo: await contagem(), regras: ctx.regras, pergunta: ctx.pergunta, aguardando: ctx.aguardando });
    if(at && at.nota){
      ctx.alvoNota = (e.confirmacoes || []).find(x => x.id === msg.citado) || e.ultimoLancamento || null;
      return { acao: { acao: "nota", texto: at.nota }, ctx };
    }
    if(at && at.descartar && ctx.aguardando){
      await atualizar(ctx.aguardando.mensagemId, { situacao: "descartado" });
      mudarEstado(x => { delete x.aguardando; });
      const prox = ctx.aguardando.revisao ? await proximaRevisao(ctx.aguardando.mensagemId, ctx) : "";
      return { acao: { acao: "consulta", resposta: "🗑️ Descartada." + (prox ? "\n\n" + prox : "") }, ctx };
    }
    if(at && at.revisar){
      const prox = await proximaRevisao(at.pular && ctx.aguardando ? ctx.aguardando.mensagemId : null, ctx);
      return { acao: { acao: "consulta", resposta: prox || "Nada para conferir. 🎉" }, ctx };
    }
    if(at && at.limparPergunta) mudarEstado(x => { delete x.pergunta; });
    if(at && at.resposta) return { acao: { acao: "consulta", resposta: at.resposta }, ctx };
    if(at && at.esquecerRegra){
      const l = await db("regras?palavra=eq." + encodeURIComponent(at.esquecerRegra), { method: "DELETE", headers: { Prefer: "return=representation" } });
      return { acao: { acao: "consulta", resposta: l && l.length ? `Esqueci a regra "${at.esquecerRegra}".` : `Não tenho regra para "${at.esquecerRegra}". Mande "regras" para ver as que existem.` }, ctx };
    }
    if(at && at.acao){ ctx.confirmado = !!at.confirmado; return { acao: at.acao, ctx }; }
    if(at && at.desfazer){
      const alvo = (e.confirmacoes || []).find(x => x.id === msg.citado) || e.ultimoLancamento;
      if(alvo) ctx.desfazer = alvo;
      return { acao: { desfazer: true }, ctx };
    }
  }
  return { acao: await claude(V.prompt({ ...msg, texto }, doc, ctx)), ctx };
}

/* revisão em bloco: monta a pergunta do próximo item de "A conferir" (depois de "depoisDe", se houver) e deixa
   em ctx.novoAguardando o que vira a dúvida pendente quando a mensagem for enviada */
async function proximaRevisao(depoisDe, ctx){
  const l = await db("mensagens?situacao=in.(conferir,erro)&order=recebida&select=id,recebida,tipo,texto,proposta,detalhe");
  const resto = l.filter(m => m.id !== depoisDe), k = depoisDe ? l.findIndex(m => m.id === depoisDe) : -1;
  const m = (k >= 0 ? resto.slice(k).concat(resto.slice(0, k)) : resto)[0];
  if(!m) return "";
  const p = m.proposta || {}, pergunta = p.duvida || (m.detalhe ? "Deu erro ao ler esta. O que é e quanto foi?" : "O que é e quanto foi?");
  ctx.novoAguardando = { ref: p.ref || "WhatsApp · ref " + m.id, mensagemId: m.id, pergunta, conteudo: p.conteudo || m.texto || m.tipo, itens: p.itens || [], quando: m.recebida, desde: new Date().toISOString(), revisao: true };
  return `🔎 Conferir (${l.findIndex(x => x.id === m.id) + 1}/${l.length}) · ${dataHora(m.recebida)} · ${m.tipo}\n${p.conteudo || m.texto || "(sem texto)"}${p.itens && p.itens.length ? "\nProposta: " + p.itens.map(i => i.nome + " " + C.brl(i.valor || 0)).join(", ") : ""}\n❓ ${pergunta}\n(responda, ou "pula" / "descarta")`;
}

let enviar = async () => null, atrasado = true;
const relatorio = { lidas: 0, linhas: [] };
async function processar(msg){
  const novo = await db("mensagens", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({ id: msg.id, recebida: msg.quando.toISOString(), tipo: msg.tipo, texto: msg.texto, situacao: "processando" }) });
  if(!novo.length){
    const [r] = await db("mensagens?id=eq." + encodeURIComponent(msg.id) + "&select=situacao");
    if(r.situacao !== "processando" && r.situacao !== "erro") return;   /* já tratada; se caiu no meio, executar() vê a ref e não duplica */
  }
  try{
    let arquivo = null, texto = msg.texto;
    if(msg.tipo !== "texto"){
      const buf = await downloadMediaMessage(msg.bruto, "buffer", {});
      const mime = (msg.bruto.message[getContentType(msg.bruto.message)] || {}).mimetype || "";
      const ext = msg.tipo === "áudio" ? ".ogg" : /pdf/.test(mime) ? ".pdf" : /png/.test(mime) ? ".png" : ".jpg";
      arquivo = path.join(MIDIA, msg.id.replace(/[^\w-]/g, "") + ext);
      writeFileSync(arquivo, buf);
      if(msg.tipo === "áudio"){ texto = await transcrever(arquivo); arquivo = null; await atualizar(msg.id, { texto }); }
    }
    const { acao, ctx } = await entender(msg, (await lerDoc()).dados, texto, arquivo);
    const r = await mudarDoc(d => V.executar(acao, d, ctx));
    if(r.aprendidas) await aprender(r.aprendidas);
    if(r.confirmar) mudarEstado(x => { x.pergunta = r.confirmar; });
    if(r.limparPergunta) mudarEstado(x => { delete x.pergunta; });
    if(r.limparUltimo) mudarEstado(x => { delete x.ultimoLancamento; });   /* "comprei" não é desfeito por "desfaz" */
    const proposta = { itens: r.itens || acao.itens || [], conteudo: acao.conteudo || "", duvida: r.pergunta || "", ref: r.ref || ctx.ref, aplicado: r.aplicado || [] };
    if(acao.acao === "resposta_duvida" && ctx.aguardando && r.mudou){
      await atualizar(ctx.aguardando.mensagemId, { situacao: "lancado", proposta });
      await atualizar(msg.id, { situacao: "resposta" });
    } else await atualizar(msg.id, { situacao: r.situacao, proposta });
    if(r.desfeito){
      const alvo = ctx.desfazer;
      if(alvo.mensagemId) await atualizar(alvo.mensagemId, { situacao: "desfeito" }).catch(() => {});
    }
    if(acao.acao === "resposta_duvida" && ctx.aguardando && ctx.aguardando.revisao && r.mudou){
      const prox = await proximaRevisao(ctx.aguardando.mensagemId, ctx);
      if(prox) r.resposta += "\n\n" + prox;
    }
    if(r.mudou) agendarAgenda();
    log(r.situacao + ":", msg.id, (acao.acao || "desfazer"), r.resposta.split("\n")[0]);
    /* atrasado (PC estava desligado): lançamentos entram no relatório; perguntas e dúvidas são respondidas */
    if(atrasado && r.situacao === "lancado" && r.mudou){ relatorio.lidas++; relatorio.linhas.push(r.resposta.split("\n").filter(l => /^(✅|💰|🌱)/.test(l)).join("\n")); }
    else { if(atrasado) relatorio.lidas++; if(r.resposta) await responder(msg, r, ctx, texto); }
    if(!r.resposta || (atrasado && r.situacao === "lancado")) lembrar(texto, r.resposta);
    if(r.situacao === "lancado" && r.mudou) mudarEstado(e => { e.ultimoLancamento = { ref: r.ref, entradas: r.aplicado || [], mensagemId: acao.acao === "resposta_duvida" && ctx.aguardando ? ctx.aguardando.mensagemId : msg.id }; if(acao.acao === "resposta_duvida") delete e.aguardando; });
    if(r.desfeito) mudarEstado(e => { if(e.ultimoLancamento && e.ultimoLancamento.ref === r.desfeito) delete e.ultimoLancamento; });
  }catch(e){
    log("erro:", msg.id, e.message);
    await atualizar(msg.id, { situacao: "erro", detalhe: e.message.slice(0, 500) }).catch(() => {});
    await enviar(`${V.PREFIXO} ⚠️ Não consegui tratar esta mensagem (${e.message.slice(0, 120)}). Ela ficou em "A conferir" no site.\n${C.SITE}`, msg.bruto).catch(() => {});
  }
}
function lembrar(texto, resposta){
  mudarEstado(e => {
    e.memoria = (e.memoria || []).concat([{ quem: "Marcos", texto: String(texto || "").slice(0, 400) }], resposta ? [{ quem: "Assistente", texto: resposta.slice(0, 400) }] : []).slice(-10);
  });
}
async function responder(msg, r, ctx, texto){
  let corpo = r.resposta;
  /* pendências do dia, junto com a primeira resposta do dia */
  const dia = C.hoje().iso, e = lerEstado();
  if(e.diaPendencias !== dia){
    const doc = (await lerDoc()).dados, venc = C.vencendo(doc, new Date()), n = (await contagem()).conferir;
    const partes = [venc.length ? C.textoVencendo(venc) : "", ...V.tetosDoDia(doc, new Date()), ...V.recorrentesDoDia(doc, new Date()), n ? n + (n === 1 ? " item" : " itens") + " a conferir" : ""].filter(Boolean);
    if(partes.length) corpo += "\n\n📌 Hoje: " + partes.join(" · ");
    const livre = !e.pergunta && !r.confirmar && r.situacao !== "conferir";
    const f = (livre ? C.fechamento(doc, new Date()) : null) || (livre ? V.perguntaDesafio(doc, new Date()) : null);
    if(f) corpo += "\n\n" + f.texto;
    mudarEstado(x => { x.diaPendencias = dia; if(f) x.pergunta = f.pergunta; });
  }
  const enviada = await enviar(`${V.PREFIXO} ${corpo}`, msg.bruto);
  lembrar(texto, r.resposta);
  if(!enviada) return;
  mudarEstado(x => {
    if(r.situacao === "lancado" && r.mudou) x.confirmacoes = (x.confirmacoes || []).concat([{ id: enviada, ref: r.ref, entradas: r.aplicado || [], mensagemId: msg.id }]).slice(-30);
    if(r.situacao === "conferir") x.aguardando = { ref: ctx.ref, mensagemId: msg.id, perguntaId: enviada, pergunta: r.pergunta, conteudo: msg.texto || msg.tipo, itens: r.itens, quando: msg.quando.toISOString() };
    if(ctx.novoAguardando) x.aguardando = { ...ctx.novoAguardando, perguntaId: enviada };
  });
}

/* ---------- Google Agenda ---------- */
let agendaTimer = null, agendaRodando = false;
function agendarAgenda(ms = 30000){ clearTimeout(agendaTimer); agendaTimer = setTimeout(sincronizarAgenda, ms); }
async function sincronizarAgenda(){
  if(agendaRodando) return agendarAgenda(60000);
  agendaRodando = true;
  try{
    const doc = (await lerDoc()).dados, dif = G.diferenca(G.desejados(doc), lerEstado().agenda || {});
    if(!dif.criar.length && !dif.apagar.length) return;
    const r = await G.executarNoGoogle(dif);
    mudarEstado(x => { x.agenda = x.agenda || {}; r.criados.forEach(c => { if(c.eventId) x.agenda[c.chave] = c.eventId; }); r.apagados.forEach(k => { delete x.agenda[k]; }); });
    log("agenda:", r.criados.length, "criados,", r.apagados.length, "apagados");
  }catch(e){ log("agenda erro:", e.message); }
  finally{ agendaRodando = false; }
}

/* ---------- fila ---------- */
const fila = []; let andando = false;
async function andar(){
  if(andando) return; andando = true;
  try{
    while(fila.length){ await processar(fila.shift()).catch(e => log("falha:", e.message)); await marcarRobo("conectado"); }
    if(atrasado && pendentesRecebidas) await fimDoAtraso();
  }finally{ andando = false; }
}
function receber(lista){
  const e = lerEstado();
  for(const m of lista){
    if(!e.grupo || m.key.remoteJid !== e.grupo || !m.message) continue;
    if((e.enviados || []).includes(m.key.id)) continue;
    const msg = ler(m);
    if(!msg || V.doRobo(msg.texto) || msg.quando < new Date(e.inicio)) continue;
    if(fila.some(x => x.id === msg.id)) continue;
    fila.push(msg);
    log("recebida:", msg.id, "atraso", Math.round((Date.now() - msg.quando) / 1000) + " s");
  }
  fila.sort((a, b) => a.quando - b.quando);
  andar();
}
/* relatório ao religar: uma mensagem só com o que foi lido enquanto o PC estava desligado */
let pendentesRecebidas = false, leituraAnterior = null;
async function fimDoAtraso(){
  if(!atrasado) return;
  atrasado = false;
  agendarAgenda(5000);
  setInterval(() => agendarAgenda(0), 2 * 3600e3);
  if(!relatorio.lidas) return;
  const n = relatorio.linhas.length, conf = (await contagem()).conferir;
  const txt = `${V.PREFIXO} voltei. Li ${relatorio.lidas} ${relatorio.lidas === 1 ? "mensagem" : "mensagens"} desde ${dataHora(leituraAnterior)}: lancei ${n}${conf ? ", " + conf + " para conferir" : ""}.` +
    (n ? "\n" + relatorio.linhas.join("\n") : "") + `\nErrado? responda "desfaz" citando a confirmação ou diga o que corrigir.\n${C.SITE}`;
  await enviar(txt, null);
  relatorio.lidas = 0; relatorio.linhas = [];
}

/* ---------- conexão ---------- */
let qrAberto = false, conectado = false;
async function conectar(){
  const { state, saveCreds } = await useMultiFileAuthState(path.join(AQUI, "sessao"));
  /* a versão do WhatsApp Web de verdade; a lista do Baileys atrasa e o WhatsApp recusa versão velha com 405 (30/11/2026) */
  const { version } = await fetchLatestWaWebVersion().catch(() => fetchLatestBaileysVersion()).catch(() => ({}));
  log("conectando com a versão " + (version ? version.join(".") : "padrão do Baileys"));
  const sock = makeWASocket({ auth: state, version, browser: Browsers.windows("Financeiro"), logger: pino({ level: "silent" }), syncFullHistory: false, markOnlineOnConnect: false });
  enviar = async (texto, citar) => {
    const e = lerEstado(); if(!e.grupo || !conectado) return null;
    const m = await sock.sendMessage(e.grupo, { text: texto }, citar ? { quoted: citar } : {});
    const id = m && m.key && m.key.id;
    if(id) mudarEstado(x => { x.enviados = (x.enviados || []).concat([id]).slice(-200); });
    return id;
  };
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("connection.update", async u => {
    if(u.qr){
      await QRCode.toFile(path.join(AQUI, "qr.png"), u.qr, { width: 360 });
      writeFileSync(path.join(AQUI, "qr.html"), `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="5"><title>QR do WhatsApp</title><body style="font-family:system-ui;text-align:center;padding:24px;background:#EDEFEA"><h2>WhatsApp › Aparelhos conectados › Conectar um aparelho</h2><img src="qr.png?${Date.now()}" width="360"><p>O código muda sozinho a cada ~20 s. Esta página se atualiza.</p></body>`);
      if(!qrAberto){ qrAberto = true; exec(`start "" "${path.join(AQUI, "qr.html")}"`); }
      log("QR novo gerado (whatsapp/qr.html)");
    }
    if(u.connection === "open"){
      const e = lerEstado();
      if(!e.inicio) e.inicio = new Date().toISOString();
      if(!e.grupo){ const g = await sock.groupGetInviteInfo(CONVITE); e.grupo = g.id; e.nomeGrupo = g.subject; }
      gravarEstado(e);
      if(qrAberto) writeFileSync(path.join(AQUI, "qr.html"), `<!doctype html><meta charset="utf-8"><title>WhatsApp conectado</title><body style="font-family:system-ui;text-align:center;padding:40px;background:#EDEFEA"><h2>Conectado! Pode fechar esta página.</h2><p>Grupo: ${e.nomeGrupo}</p></body>`);
      conectado = true;
      log("conectado; grupo:", e.nomeGrupo, e.grupo);
      setTimeout(() => { pendentesRecebidas = true; if(!andando && !fila.length) fimDoAtraso(); }, 60000);   /* reserva, se o aviso abaixo não vier */
    }
    if(u.receivedPendingNotifications){
      log("mensagens pendentes recebidas");
      setTimeout(() => { pendentesRecebidas = true; if(!andando && !fila.length) fimDoAtraso().then(() => marcarRobo("conectado")); }, 3000);
    }
    if(u.connection === "close"){
      conectado = false;
      const cod = u.lastDisconnect && u.lastDisconnect.error && u.lastDisconnect.error.output && u.lastDisconnect.error.output.statusCode;
      if(cod === DisconnectReason.loggedOut){ log("desconectado pelo celular: apague a pasta whatsapp/sessao e rode de novo para novo QR"); await marcarRobo("desconectado: precisa escanear o QR de novo"); process.exit(3); }
      log("conexão caiu (" + cod + "), reconectando…");
      setTimeout(conectar, cod === DisconnectReason.restartRequired ? 0 : 5000);
    }
  });
  sock.ev.on("messages.upsert", ({ messages }) => receber(messages));
  sock.ev.on("messaging-history.set", ({ messages }) => receber(messages));
}

/* node robo.mjs --testar "texto" [arquivo]: mostra o que responderia (não conecta, não grava, não envia) */
if(process.argv[2] === "--testar"){
  const doc = (await lerDoc()).dados, arq = process.argv[4] ? path.resolve(process.argv[4]) : null, audio = arq && /\.(ogg|mp3|m4a|opus|wav)$/.test(arq);
  const texto = audio ? await transcrever(arq) : process.argv[3] || "";
  const msg = { id: "TESTE", tipo: arq ? (audio ? "áudio" : "foto") : "texto", texto, quando: new Date(), citado: null };
  const { acao, ctx } = await entender(msg, doc, texto, audio ? null : arq);
  const r = V.executar(acao, doc, ctx);
  console.log(JSON.stringify({ texto, acao: acao.acao || "desfazer", situacao: r.situacao, mudaria: r.mudou }, null, 1) + "\n---\n" + V.PREFIXO + " " + r.resposta);
  process.exit(0);
}

/* uma instância só (a do login do Windows e uma aberta à mão não brigam) */
createServer().once("error", () => { console.log("o robô já está rodando"); process.exit(0); }).listen(47811, "127.0.0.1", async () => {
  log("robô iniciado");
  const [r] = await db("robo?select=ultima_leitura").catch(() => [null]);
  leituraAnterior = r && r.ultima_leitura;
  setInterval(() => { if(conectado) marcarRobo("conectado"); }, 10 * 60000);
  conectar().catch(e => { log("erro ao conectar:", e.message); process.exit(1); });
});
