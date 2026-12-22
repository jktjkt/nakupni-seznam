// Renders icon-*.png from icon.svg and preview.jpg from preview.html. Run: node tools/render.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chrome = spawn('google-chrome-stable', ['--headless=new', '--allow-file-access-from-files', '--hide-scrollbars', '--user-data-dir=' + fs.mkdtempSync(os.tmpdir() + '/nakup-'), '--remote-debugging-port=9381', 'about:blank'], { stdio: 'ignore' });
let page;
for (let i = 0; i < 50 && !page; i++) {
  await sleep(200);
  try { page = (await (await fetch('http://127.0.0.1:9381/json')).json()).find(t => t.type === 'page'); } catch {}
}
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r);
let n = 0;
const waiting = {};
ws.onmessage = m => { m = JSON.parse(m.data); waiting[m.id]?.(m.result); };
const send = (method, params = {}) => new Promise(done => { waiting[++n] = done; ws.send(JSON.stringify({ id: n, method, params })); });
for (const [source, target, width, height] of [
  ['icon.svg', 'icon-180.png', 180, 180],
  ['icon.svg', 'icon-512.png', 512, 512],
  ['tools/preview.html', 'preview.jpg', 1200, 630],
]) {
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: 'file://' + path.join(root, source) });
  await sleep(500);
  const format = target.endsWith('.jpg') ? { format: 'jpeg', quality: 88 } : { format: 'png' };
  fs.writeFileSync(path.join(root, target), Buffer.from((await send('Page.captureScreenshot', format)).data, 'base64'));
}
chrome.kill();
process.exit();
