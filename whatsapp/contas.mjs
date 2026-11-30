// Contas do mês com a mesma regra do app (index.html: saidasDe, somaModo, foraDaConta) e os textos das respostas.
// sobra = entrada − Σ itens que não estão Adiado/Cancelado · pago = Σ Concluído · a pagar = gastos − pago.
export const SITE = "https://marcosalcantaracontato-maker.github.io/financeiro/";
const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();
const fmt = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
export const brl = n => fmt.format(Math.abs(n) < 0.005 ? 0 : n).replace(/ /g, " ");

export function hoje(agora = new Date()){
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(agora).map(x => [x.type, x.value]));
  return { iso: `${p.year}-${p.month}-${p.day}`, mes: MESES[Number(p.month) - 1] };
}
export function modo(doc, it){ const s = doc.status.find(x => x.id === it.status); return s && s.modo ? s.modo : "conta"; }
const reais = doc => doc.meses.filter(m => m.tipo !== "cenario");
export function mesPorNome(doc, nome){ const l = reais(doc).filter(m => norm(m.nome) === norm(nome)); return l[l.length - 1] || null; }
export const mesAtual = (doc, agora) => mesPorNome(doc, hoje(agora).mes);

export function resumoMes(doc, m){
  const itens = m.itens.filter(it => it.nome || it.valor);
  const conta = itens.filter(it => !["fora", "adiado"].includes(modo(doc, it)));
  const gastos = conta.reduce((s, it) => s + (it.valor || 0), 0);
  const pago = itens.filter(it => modo(doc, it) === "pago").reduce((s, it) => s + (it.valor || 0), 0);
  return { entradas: m.entrada || 0, gastos, pago, aPagar: gastos - pago, sobra: (m.entrada || 0) - gastos,
    pendentes: itens.filter(it => modo(doc, it) === "conta").map(it => ({ nome: it.nome, valor: it.valor || 0, venc: (it.det && it.det.venc) || "" })) };
}
const dataBr = iso => iso ? iso.slice(8, 10) + "/" + iso.slice(5, 7) : "";
const semMes = nome => `Ainda não existe o mês ${nome} no site. Crie lá ou mande um lançamento deste mês que eu crio.`;

export function textoResumo(doc, m){
  const r = resumoMes(doc, m);
  return `${m.nome}: entradas ${brl(r.entradas)} · gastos ${brl(r.gastos)} · ${r.sobra < 0 ? "falta" : "sobra"} ${brl(Math.abs(r.sobra))}`;
}
export function textoPossoGastar(doc, m, valor, agora){
  if(!m) return semMes(hoje(agora).mes);
  const r = resumoMes(doc, m);
  const base = `${m.nome}: entradas ${brl(r.entradas)} − gastos ${brl(r.gastos)}${r.aPagar > 0.005 ? " (já com " + brl(r.aPagar) + " a pagar)" : ""} = ${r.sobra < 0 ? "falta" : "sobra"} ${brl(Math.abs(r.sobra))}.`;
  if(!(valor > 0)) return `Você ainda pode gastar ${brl(Math.max(0, r.sobra))} até o fim do mês.\n${base}`;
  const depois = r.sobra - valor;
  return `Gastando ${brl(valor)}: a sobra vai de ${brl(r.sobra)} para ${depois < 0 ? "−" : ""}${brl(Math.abs(depois))}${depois < 0 ? " (fica faltando)" : ""}.\n${base}`;
}
export function textoPendentes(doc, m, agora){
  if(!m) return semMes(hoje(agora).mes);
  const p = resumoMes(doc, m).pendentes;
  if(!p.length) return `Nada a pagar em ${m.nome}. 🎉`;
  return `Falta pagar em ${m.nome} (${brl(p.reduce((s, x) => s + x.valor, 0))}):\n` + p.map(x => `• ${x.nome} ${brl(x.valor)}${x.venc ? " · vence " + dataBr(x.venc) : ""}`).join("\n");
}
/* contas a pagar vencidas ou vencendo em até `dias` dias, em todos os meses reais */
export function vencendo(doc, agora, dias = 3){
  const h = hoje(agora).iso, out = [];
  reais(doc).forEach(m => m.itens.forEach(it => {
    const v = it.det && it.det.venc;
    if(!v || modo(doc, it) !== "conta") return;
    const d = Math.round((Date.parse(v) - Date.parse(h)) / 864e5);
    if(d <= dias) out.push({ nome: it.nome, valor: it.valor || 0, venc: v, dias: d });
  }));
  return out.sort((a, b) => a.dias - b.dias);
}
export function textoVencendo(l){
  return l.map(x => `${x.nome} ${x.dias < 0 ? "venceu há " + -x.dias + (x.dias === -1 ? " dia" : " dias") : x.dias === 0 ? "vence hoje" : "vence em " + x.dias + (x.dias === 1 ? " dia" : " dias")}`).join(" · ");
}
/* resumo compacto para o Claude responder perguntas livres (números calculados aqui, não por ele) */
export function dadosParaPergunta(doc, agora){
  const cat = id => doc.categorias.find(c => c.id === id), gr = id => doc.grupos.find(g => g.id === id);
  const grupoDe = c => { if(!c) return "Sem grupo"; const p = c.pai ? cat(c.pai) : c; const g = p && gr(p.grupo); return g ? g.nome : "Sem grupo"; };
  const caminho = c => { if(!c) return "sem categoria"; const p = c.pai ? cat(c.pai) : null; return (p ? p.nome + " › " : "") + c.nome; };
  const h = hoje(agora);
  return `Hoje: ${dataBr(h.iso)}/${h.iso.slice(0, 4)}.\n` + reais(doc).map(m => {
    const r = resumoMes(doc, m), porGrupo = {};
    m.itens.filter(it => it.nome && !["fora", "adiado"].includes(modo(doc, it))).forEach(it => { const g = grupoDe(cat(it.cat)); porGrupo[g] = (porGrupo[g] || 0) + (it.valor || 0); });
    const st = it => (doc.status.find(s => s.id === it.status) || { nome: "sem status" }).nome;
    return `## ${m.nome}: entradas ${brl(r.entradas)} · gastos ${brl(r.gastos)} · pago ${brl(r.pago)} · a pagar ${brl(r.aPagar)} · sobra ${brl(r.sobra)}\n` +
      `Por grupo: ${Object.entries(porGrupo).map(([g, v]) => g + " " + brl(v)).join(" · ") || "—"}\n` +
      `Entradas: ${m.entradas.filter(e => e.valor).map(e => e.nome + " " + brl(e.valor)).join(" · ") || "—"}\n` +
      m.itens.filter(it => it.nome).map(it => `- ${it.nome} ${brl(it.valor || 0)} · ${caminho(cat(it.cat))} · ${st(it)}${it.det && it.det.venc ? " · vence " + dataBr(it.det.venc) : ""}`).join("\n");
  }).join("\n\n");
}
