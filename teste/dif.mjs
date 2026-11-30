import { chromium } from "playwright";
import { pathToFileURL } from "url";
const b = await chromium.launch({executablePath: process.env.LOCALAPPDATA + "/ms-playwright/chromium-1223/chrome-win64/chrome.exe"});
const p = await b.newPage();
await p.goto(pathToFileURL(process.argv[2]).href); await p.waitForTimeout(800);
const r = [];
for (let i=0;i<3;i++){ r.push(await p.evaluate(() => localStorage.getItem("orcamento-mensal-v1"))); await p.reload(); await p.waitForTimeout(800); }
function dif(a,b,c=""){ if(JSON.stringify(a)===JSON.stringify(b)) return; if(typeof a!=="object"||a===null||typeof b!=="object"||b===null){ console.log(c, JSON.stringify(a)?.slice(0,80), "=>", JSON.stringify(b)?.slice(0,80)); return;} for(const k of new Set([...Object.keys(a),...Object.keys(b)])) dif(a[k],b[k],c+"."+k); }
console.log("1->2"); dif(JSON.parse(r[0]),JSON.parse(r[1]));
console.log("2->3"); dif(JSON.parse(r[1]),JSON.parse(r[2]));
await b.close();
