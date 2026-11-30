// Google Agenda: cada conta a pagar com vencimento (dos meses reais) vira um evento de dia inteiro no calendário
// principal, "💸 Luz R$ 187,40", com lembrete às 9h da véspera. Paga, cancelada, adiada ou apagada → o evento sai.
// O Claude Code faz as chamadas pelo conector do Google Agenda da sua conta (assinatura; nada a configurar).
// Os eventos criados ficam anotados em estado.json (agenda: {chave: idDoEvento}) para não duplicar.
import { execFile } from "child_process";
import * as C from "./contas.mjs";

const ESQUEMA = JSON.stringify({ type: "object", required: ["criados", "apagados"], properties: {
  criados: { type: "array", items: { type: "object", required: ["chave", "eventId"], properties: { chave: { type: "string" }, eventId: { type: "string" } } } },
  apagados: { type: "array", items: { type: "string" } } } });

/* contas a pagar com vencimento de ontem em diante (até 120 dias): chave estável = data|nome|valor */
export function desejados(doc, agora = new Date()){
  const h = C.hoje(agora).iso, lim = new Date(Date.parse(h) + 120 * 864e5).toISOString().slice(0, 10), ontem = new Date(Date.parse(h) - 864e5).toISOString().slice(0, 10), out = {};
  doc.meses.filter(m => m.tipo !== "cenario").forEach(m => m.itens.forEach(it => {
    const v = it.det && it.det.venc;
    if(!v || v < ontem || v > lim || C.modo(doc, it) !== "conta" || !it.nome) return;
    out[v + "|" + it.nome + "|" + (it.valor || 0)] = { data: v, titulo: `💸 ${it.nome} ${C.brl(it.valor || 0)}` };
  }));
  return out;
}
export function diferenca(desej, feitos){
  return { criar: Object.keys(desej).filter(k => !feitos[k]).map(k => ({ chave: k, ...desej[k] })), apagar: Object.keys(feitos).filter(k => !desej[k]).map(k => ({ chave: k, eventId: feitos[k] })) };
}
const proximo = d => new Date(Date.parse(d) + 864e5).toISOString().slice(0, 10);
export function executarNoGoogle(dif){
  const tarefas = [
    ...dif.criar.map(c => `CRIAR chave="${c.chave}": create_event com summary="${c.titulo}", allDay=true, startTime="${c.data}T00:00:00", endTime="${proximo(c.data)}T00:00:00", description="Conta a pagar · Orçamento · ${C.SITE}", overrideReminders=[{"method":"popup","minutes":900}], useDefaultReminders=false, notificationLevel="NONE". Devolva o eventId criado.`),
    ...dif.apagar.map(a => `APAGAR chave="${a.chave}": delete_event com eventId="${a.eventId}", notificationLevel="NONE".`)];
  const prompt = `Execute exatamente estas operações no Google Agenda (calendário principal), uma chamada por linha, sem perguntar nada e sem mais nada:\n${tarefas.join("\n")}\nChame delete_event para cada APAGAR (resposta com status "cancelled" = apagado).\nNo fim, devolva em "criados" a chave e o eventId de cada evento criado com sucesso, e em "apagados" as chaves apagadas com sucesso (um evento que já não existe conta como apagado).`;
  return new Promise((ok, erro) => {
    const p = execFile("claude", ["-p", "--model", "sonnet", "--disable-slash-commands", "--no-session-persistence",   /* sem --setting-sources "": ele esconde o conector do Google Agenda */
      "--tools", "", "--allowedTools", "mcp__claude_ai_Google_Calendar__create_event,mcp__claude_ai_Google_Calendar__delete_event",
      "--json-schema", ESQUEMA, "--output-format", "json"], { maxBuffer: 1 << 24, timeout: 600000 }, (e, out) => {
        if(e) return erro(new Error("agenda: " + e.message.slice(0, 300)));
        try{ const d = JSON.parse(out); if(d.is_error || !d.structured_output) throw new Error(String(d.result).slice(0, 300)); ok(d.structured_output); }
        catch(x){ erro(new Error("agenda: " + x.message)); }
      });
    p.stdin.end(prompt);
  });
}
