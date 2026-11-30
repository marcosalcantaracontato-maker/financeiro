// Robô do WhatsApp do orçamento: conecta como mais um aparelho do seu número (sessão própria em ./sessao),
// lê o grupo do convite em WHATSAPP_CONVITE e lança cada mensagem (texto, foto, áudio) no banco do site.
// Cada mensagem vira uma linha em "mensagens" (o id dela é a chave): nunca lança a mesma duas vezes.
import makeWASocket, { useMultiFileAuthState, DisconnectReason, downloadMediaMessage, fetchLatestBaileysVersion, Browsers, getContentType } from "@whiskeysockets/baileys";
import QRCode from "qrcode";
import pino from "pino";
import { readFileSync, writeFileSync, existsSync, mkdirSync, appendFileSync } from "fs";
import { execFile, exec } from "child_process";
import { createServer } from "net";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import path from "path";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const require_ = createRequire(import.meta.url);
const lancamentos = require_("../lancar.js");
const env = Object.fromEntries(readFileSync(path.join(AQUI, "../.env"), "utf8").split(/\r?\n/).filter(Boolean).map(l => l.split(/=(.*)/s).slice(0, 2)));
const SB = env.SUPABASE_URL, SR = env.SUPABASE_SERVICE_ROLE, CONVITE = env.WHATSAPP_CONVITE;
const MIDIA = path.join(AQUI, "midia"), ESTADO = path.join(AQUI, "estado.json");
mkdirSync(MIDIA, { recursive: true });

function log(...a){ const l = new Date().toLocaleString("pt-BR") + " " + a.join(" "); console.log(l); appendFileSync(path.join(AQUI, "robo.log"), l + "\n"); }
const lerEstado = () => existsSync(ESTADO) ? JSON.parse(readFileSync(ESTADO, "utf8")) : {};
const gravarEstado = e => writeFileSync(ESTADO, JSON.stringify(e, null, 2));

/* ---------- banco ---------- */
async function db(caminho, opc = {}){
  const r = await fetch(SB + "/rest/v1/" + caminho, { ...opc, headers: { apikey: SR, Authorization: "Bearer " + SR, "Content-Type": "application/json", ...(opc.headers || {}) } });
  if(!r.ok) throw new Error("banco " + r.status + " " + await r.text());
  const t = await r.text();
  return t ? JSON.parse(t) : null;
}
/* muda o documento do orçamento com gravação condicional à versão (não atropela o que o site gravou) */
async function mudarDoc(fn){
  for(let i = 0; i < 8; i++){
    const [row] = await db("orcamento?id=eq.principal&select=versao,dados");
    if(!row) throw new Error("o site ainda não criou os dados no banco (entre no site uma vez)");
    const r = fn(row.dados);
    if(r === false) return false;
    const l = await db("orcamento?id=eq.principal&versao=eq." + row.versao, { method: "PATCH", headers: { Prefer: "return=representation" }, body: JSON.stringify({ dados: row.dados }) });
    if(l.length) return true;
    await new Promise(r => setTimeout(r, 300 * (i + 1)));
  }
  throw new Error("não consegui gravar: o documento mudou muitas vezes seguidas");
}
const marcarRobo = detalhe => db("robo", { method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ id: "whatsapp", ultima_leitura: new Date().toISOString(), detalhe }) }).catch(e => log("robo:", e.message));
const atualizar = (id, campos) => db("mensagens?id=eq." + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify({ ...campos, atualizado: new Date().toISOString() }) });

/* ---------- Claude ---------- */
const ESQUEMA = JSON.stringify({ type: "object", required: ["itens", "certeza", "duvida", "conteudo"], properties: {
  itens: { type: "array", items: { type: "object", required: ["destino", "nome", "valor", "mes", "cat", "status", "venc", "natureza", "descricao"], properties: {
    destino: { enum: ["mes", "entrada", "vida"] }, nome: { type: "string" }, valor: { type: "number" }, mes: { type: "string" }, cat: { type: "string" },
    status: { type: "string" }, venc: { type: "string" }, natureza: { type: "string" }, descricao: { type: "string" } } } },
  certeza: { type: "boolean" }, duvida: { type: "string" }, conteudo: { type: "string" } } });

function contexto(doc){
  const cat = id => doc.categorias.find(c => c.id === id), gr = id => doc.grupos.find(g => g.id === id);
  const caminho = c => { const p = c.pai ? cat(c.pai) : null, g = gr((p || c).grupo); return [g && g.nome, p && p.nome, c.nome].filter(Boolean).join(" › "); };
  return {
    categorias: doc.categorias.map(c => c.id + " | " + caminho(c)).join("\n"),
    status: doc.status.map(s => s.id + " | " + s.nome + " | " + ({ pago: "já pago/feito", conta: "a pagar/em aberto", fora: "cancelado, fora da conta", adiado: "adiado" }[s.modo] || s.modo)).join("\n"),
    meses: doc.meses.filter(m => m.tipo !== "cenario").map(m => m.nome).join(", ")
  };
}
const SISTEMA = `Você lança gastos no orçamento pessoal do Marcos a partir de mensagens que ele manda num grupo do WhatsApp (texto, foto de comprovante/nota/print ou áudio transcrito).
Regras:
- Gasto, conta, compra, pagamento → destino "mes". "mes" é o nome do mês em português (ex.: "Novembro") em que o gasto aconteceu/vence; se a mensagem não disser, use o mês da data da mensagem.
- Dinheiro que ENTRA (salário, recebimento, venda, "faça uma entrada") → destino "entrada", com "mes"; cat "" e status "" (entrada não tem).
- Sonho, projeto, objetivo, obrigação ou tarefa que NÃO é um gasto feito → destino "vida", com natureza: objetivo | projeto | obrigacao | atividade | despesa. valor = custo estimado se houver, senão 0. "mes" = "".
- "cat": o id EXATO de uma linha da lista de categorias; prefira a subcategoria mais específica (3 níveis).
- "status": o id EXATO de um status. Já pago/feito → o de "já pago/feito". A pagar/vai pagar/em aberto → "a pagar/em aberto".
  Gasto relatado ou comprovante sem dizer se foi pago → considere já pago; isso sozinho NÃO é motivo de dúvida.
- "venc": data AAAA-MM-DD de vencimento se for conta a pagar com data; senão "". "descricao": detalhe útil curto (estabelecimento, forma de pagamento) ou "".
- Uma nota fiscal ou comprovante = um lançamento com o valor total e o nome do estabelecimento/serviço. Vários gastos diferentes na mesma mensagem = vários itens.
- Mensagem sem lançamento (conversa, "ok", teste) → itens [] e certeza true.
- certeza = false quando houver qualquer dúvida real: valor ilegível ou ausente, categoria ambígua, não dá pra saber se já foi pago, imagem que não é comprovante. Explique em "duvida" (curto). Se certeza true, duvida "".
- "conteudo": uma frase dizendo o que a mensagem diz/mostra (para o Marcos conferir depois).`;

function classificar(msg, doc, arquivo){
  const c = contexto(doc);
  const prompt = `Data da mensagem: ${msg.quando.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}.
Meses que já existem no orçamento: ${c.meses}.
${arquivo ? `A mensagem tem um anexo: leia o arquivo "${path.basename(arquivo)}" (está na pasta atual) com a ferramenta Read.\n` : ""}Conteúdo da mensagem (${msg.tipo}): ${msg.texto || "(sem texto)"}

STATUS (id | nome | significado):
${c.status}

CATEGORIAS (id | caminho):
${c.categorias}`;
  return new Promise((ok, erro) => {
    const p = execFile("claude", ["-p", "--model", "sonnet", "--setting-sources", "", "--strict-mcp-config", "--disable-slash-commands", "--no-session-persistence",
      "--tools", "Read", "--allowedTools", "Read", "--system-prompt", SISTEMA, "--json-schema", ESQUEMA, "--output-format", "json"],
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
  return { id: m.key.id, tipo: tipos[c], texto: texto || "", quando: new Date(Number(m.messageTimestamp) * 1000), bruto: m };
}

async function processar(msg){
  const ref = `WhatsApp ${msg.quando.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }).slice(0, 5)} ${msg.quando.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })} · ref ${msg.id}`;
  const novo = await db("mensagens", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
    body: JSON.stringify({ id: msg.id, recebida: msg.quando.toISOString(), tipo: msg.tipo, texto: msg.texto, situacao: "processando" }) });
  if(!novo.length){
    const [r] = await db("mensagens?id=eq." + encodeURIComponent(msg.id) + "&select=situacao");
    if(r.situacao !== "processando" && r.situacao !== "erro") return;   /* já tratada */
    const [doc] = await db("orcamento?id=eq.principal&select=dados");
    if(doc && lancamentos.jaLancado(doc.dados, ref)){ await atualizar(msg.id, { situacao: "lancado" }); return; }   /* caiu depois de lançar */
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
    const [row] = await db("orcamento?id=eq.principal&select=dados");
    const r = await classificar({ ...msg, texto }, row.dados, arquivo);
    const itens = r.itens.map(i => ({ ...i, mes: i.destino !== "vida" ? (lancamentos.nomeMes(i.mes) || i.mes) : "" }));
    const probl = itens.flatMap(i => lancamentos.problemas(row.dados, i).map(p => i.nome + ": " + p));
    const proposta = { itens, conteudo: r.conteudo, duvida: [r.duvida, ...probl].filter(Boolean).join("; "), ref };
    if(!itens.length && r.certeza){ await atualizar(msg.id, { situacao: "ignorado", proposta }); log("ignorada:", msg.id, r.conteudo); return; }
    if(!r.certeza || probl.length || !itens.length){ await atualizar(msg.id, { situacao: "conferir", proposta }); log("a conferir:", msg.id, proposta.duvida); return; }
    await mudarDoc(d => lancamentos.jaLancado(d, ref) ? false : lancamentos.lancar(d, itens, ref));
    await atualizar(msg.id, { situacao: "lancado", proposta });
    log("lançada:", msg.id, itens.map(i => i.nome + " " + i.valor).join(", "));
  }catch(e){
    log("erro:", msg.id, e.message);
    await atualizar(msg.id, { situacao: "erro", detalhe: e.message.slice(0, 500) }).catch(() => {});
  }
}

/* ---------- fila ---------- */
const fila = []; let andando = false;
async function andar(){
  if(andando) return; andando = true;
  try{
    while(fila.length){ await processar(fila.shift()).catch(e => log("falha:", e.message)); await marcarRobo("conectado"); }
  }finally{ andando = false; }
}
function receber(sock, lista){
  const e = lerEstado();
  for(const m of lista){
    if(!e.grupo || m.key.remoteJid !== e.grupo || !m.message) continue;
    const msg = ler(m);
    if(!msg || msg.quando < new Date(e.inicio)) continue;   /* antes da primeira conexão: não é lançamento novo */
    if(fila.some(x => x.id === msg.id)) continue;
    fila.push(msg);
  }
  fila.sort((a, b) => a.quando - b.quando);
  andar();
}

/* ---------- conexão ---------- */
let qrAberto = false, conectado = false;
async function conectar(){
  const { state, saveCreds } = await useMultiFileAuthState(path.join(AQUI, "sessao"));
  const { version } = await fetchLatestBaileysVersion().catch(() => ({}));
  const sock = makeWASocket({ auth: state, version, browser: Browsers.windows("Financeiro"), logger: pino({ level: "silent" }), syncFullHistory: false, markOnlineOnConnect: false });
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
      marcarRobo("conectado");
    }
    if(u.receivedPendingNotifications){ log("mensagens pendentes recebidas"); marcarRobo("conectado"); }
    if(u.connection === "close"){
      conectado = false;
      const cod = u.lastDisconnect && u.lastDisconnect.error && u.lastDisconnect.error.output && u.lastDisconnect.error.output.statusCode;
      if(cod === DisconnectReason.loggedOut){ log("desconectado pelo celular: apague a pasta whatsapp/sessao e rode de novo para novo QR"); await marcarRobo("desconectado: precisa escanear o QR de novo"); process.exit(3); }
      log("conexão caiu (" + cod + "), reconectando…");
      setTimeout(conectar, cod === DisconnectReason.restartRequired ? 0 : 5000);
    }
  });
  sock.ev.on("messages.upsert", ({ messages }) => receber(sock, messages));
  sock.ev.on("messaging-history.set", ({ messages }) => receber(sock, messages));
}

/* node robo.mjs --testar "texto" [arquivo]: só mostra como classificaria (não conecta nem grava) */
if(process.argv[2] === "--testar"){
  const [row] = await db("orcamento?id=eq.principal&select=dados");
  const arq = process.argv[4] ? path.resolve(process.argv[4]) : null;
  const texto = arq && /\.(ogg|mp3|m4a|opus)$/.test(arq) ? await transcrever(arq) : process.argv[3];
  const r = await classificar({ tipo: arq ? "anexo" : "texto", texto, quando: new Date() }, row.dados, arq && !/\.(ogg|mp3|m4a|opus)$/.test(arq) ? arq : null);
  const nomeCat = id => (row.dados.categorias.find(c => c.id === id) || {}).nome, nomeSt = id => (row.dados.status.find(s => s.id === id) || {}).nome;
  console.log(JSON.stringify({ texto, ...r, itens: r.itens.map(i => ({ ...i, cat: nomeCat(i.cat) || i.cat, status: nomeSt(i.status) || i.status, problemas: lancamentos.problemas(row.dados, i) })) }, null, 1));
  process.exit(0);
}

/* uma instância só (a do login do Windows e uma aberta à mão não brigam) */
createServer().once("error", () => { console.log("o robô já está rodando"); process.exit(0); }).listen(47811, "127.0.0.1", () => {
  log("robô iniciado");
  setInterval(() => { if(conectado) marcarRobo("conectado"); }, 10 * 60000);
  conectar().catch(e => { log("erro ao conectar:", e.message); process.exit(1); });
});
