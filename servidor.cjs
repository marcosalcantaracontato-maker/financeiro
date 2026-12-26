const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const root = __dirname;
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.jpg':'image/jpeg','.webp':'image/webp','.json':'application/json; charset=utf-8','.svg':'image/svg+xml'};
const allowed = new Set(['index.html','motor.html','lastro.js','fluxos.js','lastro.css','prototype.css','screens.js','sw.js','analise.js','desafios-ui.js','desafios.js','dividas.js','lancar.js','mesclar.js','nuvem.js','painel.js','sonhos.js','tetos-ui.js','tetos.js','whatsapp.js','ambiente.js']);
const staging = process.argv.includes('--homologacao');
const port = Number(process.env.LASTRO_PORT || (staging?8766:8765));
const config = staging ? {ambiente:'homologacao',url:process.env.LASTRO_HOMOLOG_URL||'',chavePublica:process.env.LASTRO_HOMOLOG_PUBLIC_KEY||''} : null;
if(staging && (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(config.url)||config.url==='https://jlxbeatbnqpildyrpawf.supabase.co'||!config.chavePublica||port===8765)){
  console.error('Homologação exige URL e chave pública de projeto separado, em porta diferente da produção.');process.exit(1);
}
const server = http.createServer((req,res)=>{
  let name;
  try { name = decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\/+/, '') || 'index.html'; }
  catch { res.writeHead(400);res.end();return; }
  if(name==='ambiente.js'&&staging){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'no-store'});res.end('window.LASTRO_CONFIG='+JSON.stringify(config)+';');return;}
  if (!allowed.has(name)&&!/^assets\/[0-3]-[AS]\d{2}\.(?:jpg|webp)$/.test(name)) {res.writeHead(404);res.end('Não encontrado');return;}
  const file = path.join(root,name);
  if(!fs.existsSync(file)){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
  fs.createReadStream(file).pipe(res);
});
server.on('error', e=>{console.error('Não foi possível iniciar o LASTRO:',e.message);process.exitCode=1;});
server.listen(port,'127.0.0.1',()=>{
  const url='http://127.0.0.1:'+port+'/';
  console.log('LASTRO disponível em '+url);
  if(process.argv.includes('--abrir')&&process.platform==='win32')spawn('explorer.exe',[url],{detached:true,stdio:'ignore',windowsHide:true}).unref();
});
