// npm test: roda todos os testes (um processo por arquivo) e sai com erro se algum falhar.
import { readdirSync } from "fs";
import { spawnSync } from "child_process";
import path from "path";
import { fileURLToPath } from "url";
const dir = path.dirname(fileURLToPath(import.meta.url)), falhas = [];
const arquivos = readdirSync(dir).filter(f => /\.test\.(mjs|js)$/.test(f)).sort();
for(const f of arquivos){
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: "utf8", timeout: 180000 });
  const ok = r.status === 0;
  console.log((ok ? "ok    " : "FALHA ") + f);
  if(!ok){ falhas.push(f); console.log(((r.stderr || "") + (r.stdout || "")).split("\n").filter(l => !/^\s+at /.test(l)).slice(0, 15).join("\n")); }
}
console.log(`\n${arquivos.length - falhas.length} de ${arquivos.length} passaram` + (falhas.length ? " · falharam: " + falhas.join(", ") : ""));
process.exit(falhas.length ? 1 : 0);
