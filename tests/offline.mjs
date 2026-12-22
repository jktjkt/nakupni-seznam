// The app must open without a signal or with a very bad one. Run: node tests/offline.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const types = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
let mode = 'ok';
const server = http.createServer((q, r) => {
  if (mode === 'hang') return;
  if (mode === 'dead') return q.socket.destroy();
  if (mode === 'moved' && !q.url.startsWith('/index.html')) { r.writeHead(301, { location: '/index.html?moved' }); return r.end(); }
  if (mode === 'error') { r.writeHead(503, { 'content-type': 'text/html' }); return r.end('503'); }
  const p = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  try { const b = fs.readFileSync(root + path.normalize(p)); r.writeHead(200, { 'content-type': types[p.split('.').pop()] }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8768, '127.0.0.1');
const chrome = spawn('google-chrome-stable', ['--headless=new', '--user-data-dir=' + fs.mkdtempSync(os.tmpdir() + '/nakup-'), '--remote-debugging-port=9380', 'about:blank'], { stdio: 'ignore' });
let page;
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  try { page = (await (await fetch('http://127.0.0.1:9380/json')).json()).find(t => t.type === 'page'); } catch {}
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let n = 0;
const waiting = {};
ws.onmessage = m => { m = JSON.parse(m.data); waiting[m.id]?.(m.result); };
const send = (method, params = {}) => new Promise(done => { waiting[++n] = done; ws.send(JSON.stringify({ id: n, method, params })); });
const run = async e => {
  const r = await Promise.race([send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }), sleep(2000)]);
  return r && !r.exceptionDetails ? r.result.value : undefined;
};
let failed = 0;
const check = (label, ok) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', label); };
const opens = async wait => {
  await Promise.race([send('Page.navigate', { url: 'about:blank' }), sleep(1000)]);
  send('Page.navigate', { url: 'http://127.0.0.1:8768/' });
  await sleep(wait);
  return await run('location.host + document.querySelectorAll("#list li").length') === '127.0.0.1:87681';
};

await opens(1500);
await run('addLines("Mléko")');
check('opens online', await opens(1000));
for (const [m, label, wait] of [['dead', 'without a signal', 1500], ['error', 'when the server fails', 1500], ['hang', 'when the network hangs', 5000]]) {
  mode = m;
  check('opens ' + label, await opens(wait));
}
server.closeAllConnections();
mode = 'dead';
send('Page.navigate', { url: 'http://127.0.0.1:8768/?z=oPuCGEZsKcxkPNb2BB96O0JWFAVJvAx' });
await sleep(1500);
check('a shared link opens without a signal', await run('$("banner").textContent.includes("2 položky")'));
mode = 'moved';
await opens(1500);
check('follows a redirect to a new address', await run('location.search') === '?moved');
mode = 'ok';
await opens(1000);
await run('Promise.all([1, 2, 3].map(i => fetch("./?r=" + i))).then(() => 0)');
await sleep(300);
check('the cache does not grow with each forced update', await run('caches.keys().then(k => caches.open(k[0])).then(c => c.keys()).then(k => k.every(r => !new URL(r.url).search))'));
mode = 'dead';
await run('forceRefresh()');
await sleep(1000);
check('a forced update without a signal keeps the app usable', await opens(1500));
mode = 'ok';
await opens(1000);
await run('items = [{ t: "Mléko", d: true }, { t: "Sůl", d: false }]; save(); render(); offerImport([{ t: "Mléko", d: false }, { t: "Sůl", d: true }, { t: "Rýže", d: false }]); document.querySelector("#banner .main").click()');
check('merging a list brings back ticked items it asks for', await run('items.map(i => i.t + +i.d).join()') === 'Mléko0,Sůl0,Rýže0');
await run('$("undo").click()');
check('and that can be undone', await run('items.map(i => i.t + +i.d).join()') === 'Mléko1,Sůl0');

chrome.kill();
server.closeAllConnections();
server.close();
process.exit(failed ? 1 : 0);
