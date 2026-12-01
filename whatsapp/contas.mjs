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
/* resumo completo do mês ("como está dezembro?"): formato fixo, um item por linha em todas as seções */
export function textoMes(doc, m){
  const r = resumoMes(doc, m), itens = m.itens.filter(it => it.nome || it.valor);
  const cat = id => doc.categorias.find(c => c.id === id);
  const grupo = it => { const c = cat(it.cat), p = c && c.pai ? cat(c.pai) : c, g = p && doc.grupos.find(x => x.id === p.grupo); return g ? g.nome : "Sem grupo"; };
  const dv = it => { const d = it.dv && (doc.dividas || []).find(x => x.id === it.dv); return d ? " · 💳 " + d.nome : ""; };
  const soma = l => l.reduce((s, it) => s + (it.valor || 0), 0);
  const linha = (it, extra = "") => `• ${it.nome || "(sem nome)"} ${brl(it.valor || 0)}${dv(it)}${extra}`;
  const porValor = (a, b) => (b.valor || 0) - (a.valor || 0);
  const de = md => itens.filter(it => modo(doc, it) === md);
  const out = [`📅 *${m.nome}*`, "", `💰 Entradas: ${brl(r.entradas)}`, ...m.entradas.filter(e => e.valor).map(e => `• ${e.nome} ${brl(e.valor)}`), "",
    `💸 Gastos: ${brl(r.gastos)} (pago ${brl(r.pago)} · a pagar ${brl(r.aPagar)})`,
    `${r.sobra < 0 ? "🔴 Falta prevista" : "🟢 Sobra prevista"}: ${brl(Math.abs(r.sobra))}`];
  const secao = (titulo, l) => { if(l.length) out.push("", titulo, ...l); };
  /* a pagar: por vencimento (sem vencimento no fim), depois maior valor */
  const ap = de("conta").sort((a, b) => ((a.det && a.det.venc) || "9999").localeCompare((b.det && b.det.venc) || "9999") || porValor(a, b));
  secao(`⏳ A pagar (${brl(soma(ap))}):`, ap.map(it => linha(it, it.det && it.det.venc ? " · vence " + dataBr(it.det.venc) : " · sem vencimento")));
  const pg = de("pago").sort(porValor);
  secao(`✅ Pagos (${brl(soma(pg))}):`, pg.map(it => linha(it)));
  const ad = de("adiado").sort(porValor);
  secao(`⏸️ Adiados (${brl(soma(ad))}, fora da conta):`, ad.map(it => linha(it)));
  const cn = de("fora").sort(porValor);
  secao(`❌ Cancelados (${brl(soma(cn))}, fora da conta):`, cn.map(it => linha(it)));
  const pgr = {};
  itens.filter(it => !["fora", "adiado"].includes(modo(doc, it))).forEach(it => { pgr[grupo(it)] = (pgr[grupo(it)] || 0) + (it.valor || 0); });
  secao("📊 Por grupo:", Object.entries(pgr).sort((a, b) => b[1] - a[1]).map(([g, v]) => `• ${g} ${brl(v)}`));
  return out.join("\n");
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

/* ---------- sobra entre meses (index.html: recalcularCorrente, ligarSobra, desenharAvisoSobra) ----------
   A decisão mora no mês: sobraAnterior "pendente" (o site mostra "Trazer para…?"), "sim" (tem a entrada automática
   "Sobra do mês anterior", que acompanha o mês de antes) ou "nao". Site e WhatsApp leem e gravam o mesmo campo. */
const centavos = v => Math.round(v * 100) / 100;
export function ajustarSobras(doc){
  let ant = null;
  doc.meses.forEach(m => {
    if(m.tipo === "cenario") return;
    const e = (m.entradas || []).find(x => x.auto && x.auto.tipo === "sobra");
    if(e && e.auto.vinculada){
      e.valor = ant ? Math.max(0, centavos(resumoMes(doc, ant).sobra)) : 0;
      e.nome = ant ? "Sobra de " + (ant.nome || "mês anterior") : "Sobra do mês anterior";
      m.entrada = m.entradas.reduce((s, x) => s + (Number(x.valor) || 0), 0);
    }
    ant = m;
  });
  return doc;
}
const anteriorReal = (doc, m) => { for(let k = doc.meses.indexOf(m) - 1; k >= 0; k--) if(doc.meses[k].tipo !== "cenario") return doc.meses[k]; return null; };
/* pergunta de fechamento, se cabe: o mês atual está "pendente" ou ainda não existe (e o anterior é o último real) */
export function fechamento(doc, agora){
  ajustarSobras(doc);
  const nome = hoje(agora).mes, atual = mesPorNome(doc, nome), reaisL = doc.meses.filter(m => m.tipo !== "cenario");
  let origem;
  if(atual){ if(atual.sobraAnterior !== "pendente") return null; origem = anteriorReal(doc, atual); }
  else { origem = reaisL[reaisL.length - 1]; if(!origem || norm(origem.nome) === norm(nome)) return null; }
  if(!origem) return null;
  const s = centavos(resumoMes(doc, origem).sobra);
  const pergunta = { tipo: "sobra", origem: origem.id, destino: nome };
  if(s <= 0.005) return { pergunta, texto: `📅 ${textoResumo(doc, origem)}.\n${origem.nome} terminou ${s < 0 ? "com falta de " + brl(-s) : "zerado"}: nada passa para ${nome}. Responda "ok".` };
  return { pergunta, texto: `📅 Fechamento — ${textoResumo(doc, origem)}.\nSobrou ${brl(s)} em ${origem.nome}. Vira entrada de ${nome}? Responda "sim", outro valor (ex.: "300") ou "não".` };
}
/* resposta ao fechamento: "sim" | número | "nao" (ou "ok" quando não sobrou) */
export function responderSobra(doc, p, resp, mesPara){
  ajustarSobras(doc);
  const origem = doc.meses.find(m => m.id === p.origem);
  if(!origem) return { mudou: false, resposta: "Esse mês não existe mais no site." };
  const dest = mesPara(doc, p.destino, origem), s = centavos(resumoMes(doc, origem).sobra);
  if(dest.sobraAnterior === "sim" || dest.sobraAnterior === "nao") return { mudou: false, resposta: `Isso já foi decidido no site: ${dest.sobraAnterior === "sim" ? "a sobra entra" : "a sobra não entra"} em ${dest.nome}.` };
  const limpa = () => { if(dest.entradas.length === 1 && !dest.entradas[0].valor && !dest.entradas[0].cx && !dest.entradas[0].auto) dest.entradas.splice(0, 1); };
  if(resp === "sim" && s > 0.005){
    limpa(); dest.entradas.push({ nome: "Sobra de " + origem.nome, valor: Math.max(0, s), auto: { tipo: "sobra", vinculada: true } });
    dest.sobraAnterior = "sim";
  } else if(typeof resp === "number" && resp > 0){
    limpa(); dest.entradas.push({ nome: "Sobra de " + origem.nome, valor: centavos(resp) });
    dest.sobraAnterior = "nao";
  } else dest.sobraAnterior = "nao";
  if(!dest.entradas.length) dest.entradas.push({ nome: "Entrada", valor: 0 });
  dest.entrada = dest.entradas.reduce((t, x) => t + (Number(x.valor) || 0), 0);
  ajustarSobras(doc);
  const txt = resp === "sim" && s > 0.005 ? `💰 ${brl(s)} de ${origem.nome} entra em ${dest.nome} (acompanha ${origem.nome} se ele mudar).`
    : typeof resp === "number" && resp > 0 ? `💰 Entrada "Sobra de ${origem.nome}" de ${brl(resp)} em ${dest.nome}.` : `Ok, nada de ${origem.nome} passa para ${dest.nome}.`;
  return { mudou: true, resposta: txt + "\n" + textoResumo(doc, dest) + "\n" + SITE };
}
