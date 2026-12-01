// Dívidas pelo WhatsApp, com as contas do site (dividas.js). Lista própria (doc.dividas), separada das caixinhas.
// Pagar = gasto ligado à dívida (it.dv), lançado por "lancar". Aumentar = doc.dividas[].aumentos no mês atual (não é gasto).
import { createRequire } from "module";
import { brl } from "./contas.mjs";
const D = createRequire(import.meta.url)("../dividas.js");
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const dvs = doc => doc.dividas || (doc.dividas = []);
const barra = p => { const n = Math.round(Math.min(1, Math.max(0, p)) * 10); return "█".repeat(n) + "░".repeat(10 - n); };
const prazoOk = p => /^\d{4}-\d{2}$/.test(p || "");

export function texto(doc, dv){
  const s = D.situacao(doc, dv), prazo = dv.prazo ? ` · quitar até ${dv.prazo.slice(5, 7)}/${dv.prazo.slice(0, 4)}` : "";
  if(s.estado === "quitada") return `✅ ${dv.nome} quitada (${brl(s.total)})`;
  return `💳 ${dv.nome} ${barra(s.total ? s.pago / s.total : 0)} ${Math.round(s.total ? s.pago / s.total * 100 : 0)}% pago · falta ${brl(s.falta)} de ${brl(s.total)}${s.aPagar > 0.005 ? ` (${brl(s.aPagar)} a pagar)` : ""}${prazo}`;
}
export function textoTodas(doc){
  const l = D.ordenar(doc, dvs(doc));
  if(!l.length) return "Nenhuma dívida cadastrada. Ex.: \"cadastra a dívida Nubank de 7 mil\".";
  return l.map(dv => texto(doc, dv)).join("\n") + `\nTotal que falta: ${brl(D.totalFalta(doc))}`;
}
/* lista para o Claude: id | nome | falta | total | prazo */
export function lista(doc){
  return dvs(doc).map(dv => { const s = D.situacao(doc, dv); return `${dv.id} | ${dv.nome} | falta ${brl(Math.max(0, s.falta))} | total ${brl(s.total)} | prazo ${dv.prazo || "—"}${s.estado === "quitada" ? " | quitada" : ""}`; }).join("\n") || "(nenhuma)";
}

/* lançamentos de meses reais cujo nome contém a busca (cenários nunca são tocados) */
function acharItens(doc, busca){
  const b = norm(busca).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim(), out = [];
  if(!b) return out;
  doc.meses.filter(m => m.tipo !== "cenario").forEach(m => m.itens.forEach(it => {
    const n = norm(it.nome).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ");
    if(it.nome && n.includes(b)) out.push({ m, it });
  }));
  return out;
}
/* op: {op: criar|editar|aumentar|ligar|desligar|excluir|consultar, dv, nome, valor, prazo, mes, busca}; números -1 e textos "" = não mexer.
   ctx: {mes (mês atual), mesDe (nome → mês real ou null), confirmado, idNovo} */
export function operar(doc, o, ctx){
  const porId = id => dvs(doc).find(x => x.id === id);
  if(o.op === "consultar") return { mudou: false, resposta: o.dv && porId(o.dv) ? texto(doc, porId(o.dv)) : textoTodas(doc) };
  if(o.op === "criar"){
    const nome = String(o.nome || "").trim(), v = Math.round((o.valor > 0 ? o.valor : 0) * 100) / 100;
    if(!nome) return { mudou: false, resposta: "❓ Qual o nome da dívida?" };
    if(!(v > 0)) return { mudou: false, resposta: `❓ Quanto você deve em "${nome}"?` };
    if(dvs(doc).some(x => norm(x.nome) === norm(nome))) return { mudou: false, resposta: `Já existe a dívida "${nome}".` };
    const dv = D.limpar([{ id: ctx.idNovo("dv"), nome, valor: v, prazo: prazoOk(o.prazo) ? o.prazo : "", criada: new Date().toISOString() }], () => true)[0];
    dv.hex = D.PAL[dvs(doc).length % D.PAL.length];
    dvs(doc).push(dv);
    return { mudou: true, resposta: `Dívida cadastrada: ${texto(doc, dv)}` };
  }
  const dv = porId(o.dv);
  if(!dv) return { mudou: false, resposta: "❓ Qual dívida? Tenho: " + (dvs(doc).map(x => x.nome).join(", ") || "nenhuma") };
  if(o.op === "aumentar"){
    const v = Math.round((o.valor || 0) * 100) / 100;
    if(!(v > 0)) return { mudou: false, resposta: "❓ Quanto a dívida aumentou?" };
    const m = o.mes ? (ctx.mesDe ? ctx.mesDe(o.mes) : null) : ctx.mes;
    const nomeMes = String(o.mes || "").charAt(0).toUpperCase() + String(o.mes || "").slice(1);
    if(!m) return { mudou: false, resposta: o.mes ? `Não existe o mês ${nomeMes} no site para registrar o aumento.` : "Não existe o mês atual no site para registrar o aumento." };
    dv.aumentos.push({ mes: m.id, valor: v });
    return { mudou: true, resposta: `📈 ${dv.nome} aumentou ${brl(v)} em ${m.nome} (não mexe na sobra)\n${texto(doc, dv)}` };
  }
  if(o.op === "ligar" || o.op === "desligar"){
    const ligar = o.op === "ligar";
    const achados = acharItens(doc, o.busca).filter(x => ligar ? x.it.dv !== dv.id : x.it.dv === dv.id);
    if(!achados.length) return { mudou: false, resposta: `Não achei lançamento com "${o.busca || ""}"${ligar ? " para ligar" : ` ligado a ${dv.nome}`}.` };
    /* ponytail: liga todos os que batem (parcelas "(1/3)", "(2/3)"… vêm juntas); "desliga …" desfaz */
    achados.forEach(x => { if(ligar){ x.it.dv = dv.id; delete x.it.cx; } else delete x.it.dv; });
    return { mudou: true, resposta: `${ligar ? "🔗 Ligado" : "✂️ Desligado"}${ligar ? " a" : " de"} ${dv.nome}:\n` + achados.map(x => `• ${x.m.nome}: ${x.it.nome} ${brl(x.it.valor || 0)}`).join("\n") + `\n${texto(doc, dv)}` };
  }
  if(o.op === "editar"){
    const mud = [];
    if(o.nome && o.nome.trim() && o.nome.trim() !== dv.nome){ dv.nome = o.nome.trim(); mud.push(`nome "${dv.nome}"`); }
    if(o.valor >= 0 && o.valor !== dv.valor){ dv.valor = Math.round(o.valor * 100) / 100; mud.push("valor inicial " + brl(dv.valor)); }
    if(o.prazo === "-" && dv.prazo){ dv.prazo = ""; mud.push("sem prazo"); }
    else if(prazoOk(o.prazo) && o.prazo !== dv.prazo){ dv.prazo = o.prazo; mud.push("prazo " + o.prazo.slice(5, 7) + "/" + o.prazo.slice(0, 4)); }
    if(!mud.length) return { mudou: false, resposta: "Nada mudou: já estava assim." };
    return { mudou: true, resposta: `✏️ ${dv.nome} → ${mud.join(" · ")}\n${texto(doc, dv)}` };
  }
  if(o.op === "excluir"){
    if(!ctx.confirmado) return { mudou: false, confirmar: { tipo: "excluirDv", dv: dv.id },
      resposta: `Excluir a dívida "${dv.nome}"? Os lançamentos continuam nos meses, só deixam de estar ligados a ela. Responda "sim" para confirmar.` };
    doc.meses.forEach(m => m.itens.forEach(it => { if(it.dv === dv.id) delete it.dv; }));
    dvs(doc).splice(dvs(doc).indexOf(dv), 1);
    return { mudou: true, resposta: `🗑️ Dívida "${dv.nome}" excluída.` };
  }
  return { mudou: false, resposta: "Não entendi o que fazer com a dívida." };
}
