// Caixinhas pelo WhatsApp, com as regras do app (index.html: cxLimpa, movCaixa, saldoCaixa, novaCaixa, ajustarCaixa,
// excluirCaixa). Guardar = gasto ligado à caixinha (it.cx); resgatar = entrada ligada (e.cx); transferência fica no mês.
// saldo (previsto) = inicial + guardado pago − resgatado + transferido + guardado a pagar; com subs, a mãe soma as subs.
import { brl } from "./contas.mjs";
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const PAL = ["#E4B93F","#7FB2D9","#2F4E7A","#4E9A6B","#8B6FB5","#C0584A","#D98E3A","#4FA3A0","#B5527E","#7A8B3F"];
const cxs = doc => doc.caixinhas || (doc.caixinhas = []);
const subs = (doc, cx) => cxs(doc).filter(c => c.pai === cx.id);
const modo = (doc, it) => { const s = doc.status.find(x => x.id === it.status); return s && s.modo ? s.modo : "conta"; };

function proprio(doc, cx){
  const s = { inicial: cx.inicial || 0, pago: 0, prev: 0, resg: 0, transf: 0 };
  doc.meses.filter(m => m.tipo !== "cenario").forEach(m => {
    m.itens.forEach(it => { if(it.cx !== cx.id) return; const md = modo(doc, it); if(md === "pago") s.pago += it.valor || 0; else if(md === "conta") s.prev += it.valor || 0; });
    (m.entradas || []).forEach(e => { if(e.cx === cx.id) s.resg += e.valor || 0; });
    (m.transferencias || []).forEach(t => { if(t.para === cx.id) s.transf += t.valor; if(t.de === cx.id) s.transf -= t.valor; });
  });
  return s;
}
export function saldo(doc, cx){
  const s = proprio(doc, cx);
  subs(doc, cx).forEach(sb => { const q = proprio(doc, sb); for(const k in s) s[k] += q[k]; });
  return s.inicial + s.pago - s.resg + s.transf + s.prev;
}
export const meta = (doc, cx) => subs(doc, cx).length ? subs(doc, cx).reduce((t, s) => t + (s.meta || 0), 0) : (cx.meta || 0);
export function achar(doc, nome){
  const n = norm(nome); if(!n) return [];
  const exato = cxs(doc).filter(c => norm(c.nome) === n);
  return exato.length ? exato : cxs(doc).filter(c => norm(c.nome).includes(n) || n.includes(norm(c.nome)));
}
const barra = p => "█".repeat(Math.round(Math.min(1, Math.max(0, p)) * 10)) + "░".repeat(10 - Math.round(Math.min(1, Math.max(0, p)) * 10));
export function texto(doc, cx){
  const v = saldo(doc, cx), mt = meta(doc, cx), prazo = cx.prazo ? ` · prazo ${cx.prazo.slice(5, 7)}/${cx.prazo.slice(0, 4)}` : "";
  const nome = (cx.pai ? (cxs(doc).find(c => c.id === cx.pai) || {}).nome + " › " : "") + cx.nome;
  if(!mt) return `${nome}: ${brl(v)}${prazo}`;
  return `${nome} ${barra(v / mt)} ${Math.round(v / mt * 100)}% · ${brl(v)} de ${brl(mt)}${v < mt ? " · faltam " + brl(mt - v) : " · meta batida 🎉"}${prazo}`;
}
export function textoTodas(doc){
  const l = cxs(doc).filter(c => !c.pai);
  if(!l.length) return "Você ainda não tem caixinhas. Ex.: \"cria a caixinha Viagem com meta de 5 mil até dezembro de 2027\".";
  return l.map(c => [texto(doc, c), ...subs(doc, c).map(s => "   " + texto(doc, s))].join("\n")).join("\n");
}
/* lista para o Claude: id | nome | mãe | saldo | meta | prazo */
export function lista(doc){
  return cxs(doc).map(c => `${c.id} | ${c.nome} | ${c.pai ? "sub de " + (cxs(doc).find(x => x.id === c.pai) || {}).nome : "principal"} | ${brl(saldo(doc, c))} | meta ${brl(meta(doc, c))} | prazo ${c.prazo || "—"}`).join("\n") || "(nenhuma)";
}

function inserirSub(doc, mae, sub){
  const l = cxs(doc); let k = l.indexOf(mae);
  while(k + 1 < l.length && l[k + 1].pai === mae.id) k++;
  l.splice(k + 1, 0, sub);
}
function separarGeral(doc, mae, idNovo){
  const g = { id: idNovo("cx"), nome: "Geral", hex: mae.hex, meta: mae.meta || 0, prazo: mae.prazo || "", inicial: mae.inicial || 0, pai: mae.id, grupo: null };
  doc.meses.forEach(m => {
    m.itens.forEach(it => { if(it.cx === mae.id) it.cx = g.id; });
    (m.entradas || []).forEach(e => { if(e.cx === mae.id) e.cx = g.id; });
    (m.transferencias || []).forEach(t => { if(t.de === mae.id) t.de = g.id; if(t.para === mae.id) t.para = g.id; });
  });
  mae.meta = 0; mae.inicial = 0; mae.prazo = "";
  cxs(doc).splice(cxs(doc).indexOf(mae) + 1, 0, g);
  return g;
}
const prazoOk = p => /^\d{4}-\d{2}$/.test(p || "");
const temMovimento = (doc, cx) => (cx.inicial || 0) !== 0 || doc.meses.some(m => m.itens.some(i => i.cx === cx.id) || (m.entradas || []).some(e => e.cx === cx.id) || (m.transferencias || []).some(t => t.de === cx.id || t.para === cx.id));

/* op: {op: criar|editar|excluir|transferir|consultar, cx, nome, meta, prazo, inicial, mae, grupo, de, para, valor}
   números "-1" e textos "" = não mexer. ctx: {mes (mês atual, para transferir), confirmado, idNovo} */
export function operar(doc, o, ctx){
  const porId = id => cxs(doc).find(c => c.id === id);
  if(o.op === "consultar") return { mudou: false, resposta: o.cx && porId(o.cx) ? texto(doc, porId(o.cx)) : textoTodas(doc) };
  if(o.op === "criar"){
    const nome = String(o.nome || "").trim();
    if(!nome) return { mudou: false, resposta: "❓ Qual o nome da caixinha?" };
    if(achar(doc, nome).some(c => norm(c.nome) === norm(nome))) return { mudou: false, resposta: `Já existe a caixinha "${nome}".` };
    const mae = o.mae && (porId(o.mae) || achar(doc, o.mae).filter(c => !c.pai)[0]);   /* por id ou pelo nome (mãe criada na mesma mensagem) */
    if(o.mae && !mae) return { mudou: false, resposta: "❓ Em qual caixinha ela fica (a mãe)?" };
    if(mae && mae.pai) return { mudou: false, resposta: "Só dá dois níveis: a mãe escolhida já é uma subcaixinha." };
    /* primeira sub numa caixinha que já tem dinheiro: como o site (prepararMae), tudo o que era dela vai para a sub
       "Geral" — nada é apagado e o histórico continua ligado */
    const geral = mae && !subs(doc, mae).length && temMovimento(doc, mae) ? separarGeral(doc, mae, ctx.idNovo) : null;
    const usadas = cxs(doc).map(c => c.hex), hex = mae ? mae.hex : (PAL.find(h => !usadas.includes(h)) || PAL[cxs(doc).length % PAL.length]);
    const cx = { id: ctx.idNovo("cx"), nome, hex, meta: o.meta > 0 ? o.meta : 0, prazo: prazoOk(o.prazo) ? o.prazo : "", inicial: o.inicial > 0 ? o.inicial : 0,
      pai: mae ? mae.id : null, grupo: !mae && doc.grupos.some(g => g.id === o.grupo) ? o.grupo : null };
    if(mae) inserirSub(doc, mae, cx); else cxs(doc).push(cx);
    /* valor junto da criação: "põe 100" = dinheiro novo guardado no mês; origem "geral" = sai do Geral (transferência) */
    let extra = "";
    const v = Math.round((o.valor > 0 ? o.valor : 0) * 100) / 100;
    if(v > 0 && ctx.mes){
      const de = o.origem === "geral" ? (geral || subs(doc, mae || {}).find(s => s.nome === "Geral")) : null;
      if(de){ (ctx.mes.transferencias = ctx.mes.transferencias || []).push({ de: de.id, para: cx.id, valor: v }); extra = `
🔁 ${brl(v)} do Geral para ${cx.nome}`; }
      else if(ctx.guardar){ ctx.guardar(cx, v); extra = `
✅ ${brl(v)} guardados em ${cx.nome} (${ctx.mes.nome})`; }
    }
    const linhas = [`🐷 Caixinha criada: ${texto(doc, cx)}${extra}`];
    if(geral) linhas.push(`O que "${mae.nome}" já tinha (${brl(saldo(doc, geral))}) foi para a sub "Geral". Para dividir: "passa 100 do Geral para ${cx.nome}".`);
    if(mae) linhas.push(texto(doc, mae), ...subs(doc, mae).map(s => "   " + texto(doc, s)));
    return { mudou: true, resposta: linhas.join("\n"), mae: mae ? mae.id : null };
  }
  const cx = porId(o.cx || o.de);
  if(!cx) return { mudou: false, resposta: "❓ Qual caixinha? Tenho: " + (cxs(doc).map(c => c.nome).join(", ") || "nenhuma") };
  if(o.op === "editar"){
    const mud = [];
    if(o.nome && o.nome.trim() && o.nome.trim() !== cx.nome){ mud.push(`nome "${o.nome.trim()}"`); cx.nome = o.nome.trim(); }
    const temSub = subs(doc, cx).length > 0;   /* com subs, meta/prazo/inicial são das subs (como no app) */
    if(o.meta >= 0 && o.meta !== cx.meta && !temSub){ cx.meta = o.meta; mud.push("meta " + brl(o.meta)); }
    if(o.prazo === "-" && cx.prazo && !temSub){ cx.prazo = ""; mud.push("sem prazo"); }
    else if(prazoOk(o.prazo) && o.prazo !== cx.prazo && !temSub){ cx.prazo = o.prazo; mud.push("prazo " + o.prazo.slice(5, 7) + "/" + o.prazo.slice(0, 4)); }
    if(o.inicial >= 0 && o.inicial !== (cx.inicial || 0) && !temSub){ cx.inicial = o.inicial; mud.push("saldo inicial " + brl(o.inicial)); }
    if(o.grupo && !cx.pai && doc.grupos.some(g => g.id === o.grupo) && o.grupo !== cx.grupo){ cx.grupo = o.grupo; mud.push("grupo " + doc.grupos.find(g => g.id === o.grupo).nome); }
    if(!mud.length) return { mudou: false, resposta: temSub ? `"${cx.nome}" tem subcaixinhas: meta, prazo e saldo inicial se ajustam nelas.` : "Nada mudou: já estava assim." };
    return { mudou: true, resposta: `✏️ ${cx.nome} → ${mud.join(" · ")}\n${texto(doc, cx)}` };
  }
  if(o.op === "transferir"){
    const para = porId(o.para), v = Math.round((o.valor || 0) * 100) / 100;
    if(!para || para.id === cx.id) return { mudou: false, resposta: "❓ Para qual caixinha?" };
    if(!(v > 0)) return { mudou: false, resposta: "❓ Quanto transferir?" };
    if(!ctx.mes) return { mudou: false, resposta: "Não existe o mês atual no site para registrar a transferência." };
    (ctx.mes.transferencias = ctx.mes.transferencias || []).push({ de: cx.id, para: para.id, valor: v });
    return { mudou: true, resposta: `🔁 ${brl(v)} de ${cx.nome} para ${para.nome}\n${texto(doc, cx)}\n${texto(doc, para)}` };
  }
  if(o.op === "excluir"){
    if(!ctx.confirmado) return { mudou: false, confirmar: { tipo: "excluirCx", cx: cx.id },
      resposta: `Excluir a caixinha "${cx.nome}" (${brl(saldo(doc, cx))})? Os lançamentos continuam nos meses, só deixam de estar ligados a ela${subs(doc, cx).length ? "; as subcaixinhas viram independentes" : "; as transferências com ela são apagadas"}. Responda "sim" para confirmar.` };
    subs(doc, cx).forEach(s => { s.pai = null; s.hex = cx.hex; s.grupo = cx.grupo || null; });
    doc.meses.forEach(m => {
      m.itens.forEach(it => { if(it.cx === cx.id) it.cx = null; });
      (m.entradas || []).forEach(e => { if(e.cx === cx.id) delete e.cx; });
      m.transferencias = (m.transferencias || []).filter(t => t.de !== cx.id && t.para !== cx.id);
    });
    cxs(doc).splice(cxs(doc).indexOf(cx), 1);
    return { mudou: true, resposta: `🗑️ Caixinha "${cx.nome}" excluída.` };
  }
  return { mudou: false, resposta: "Não entendi o que fazer com a caixinha." };
}
