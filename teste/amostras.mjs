// gera amostras para testar o robô: um comprovante (png)
import { chromium } from "playwright";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage({viewport: {width: 380, height: 520}});
await p.setContent(`<body style="font-family:monospace;padding:20px;background:#fff"><h3>FARMÁCIA SÃO JOÃO</h3>CNPJ 00.000.000/0001-00<br>28/11/2026 19:42<hr>DIPIRONA 500MG ....... 12,90<br>PROTETOR SOLAR FPS50 . 54,90<br>ESCOVA DENTAL ........ 9,99<hr><b>TOTAL R$ 77,79</b><br>PIX - APROVADO</body>`);
await p.screenshot({path: process.argv[2]}); await b.close();
