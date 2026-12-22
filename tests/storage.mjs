// Two tabs of the same browser share localStorage; neither may overwrite the other's changes. Run: node tests/storage.mjs
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const root = path.resolve(import.meta.dirname, '..');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const types = { html: 'text/html', js: 'text/javascript', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, r) => {
  const p = q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0];
  try { const b = fs.readFileSync(root + path.normalize(p)); r.writeHead(200, { 'content-type': types[p.split('.').pop()] }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(8767, '127.0.0.1');
const chrome = spawn('google-chrome-stable', ['--headless=new', '--user-data-dir=' + fs.mkdtempSync(os.tmpdir() + '/nakup-'), '--remote-debugging-port=9379', 'about:blank'], { stdio: 'ignore' });
const api = async (p, method = 'GET') => (await fetch('http://127.0.0.1:9379/json' + p, { method })).json();
for (let i = 0; i < 50; i++) { try { await api(''); break; } catch { await sleep(200); } }

async function tab(hash = '') {
  const t = await api('/new?' + encodeURIComponent('http://127.0.0.1:8767/' + hash), 'PUT');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise(r => ws.onopen = r);
  let n = 0;
  const waiting = {};
  ws.onmessage = m => { m = JSON.parse(m.data); waiting[m.id]?.(m.result); };
  await sleep(700);
  return async e => {
    const r = await new Promise(done => { waiting[++n] = done; ws.send(JSON.stringify({ id: n, method: 'Runtime.evaluate', params: { expression: e, awaitPromise: true, returnByValue: true } })); });
    if (r.exceptionDetails) {
      console.log('ERR', e, r.exceptionDetails.exception?.description);
      return undefined;
    }
    return r.result.value;
  };
}
let failed = 0;
const check = (label, ok) => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', label); };
const stored = t => t('JSON.parse(localStorage.getItem(KEY) || "[]").map(i => i.t).join()');

const shown = t => t('[...document.querySelectorAll("li .text")].map(e => e.textContent).join()');

const old = await tab();
const other = await tab();
await other('addLines("Rohlíky")');
await sleep(150);
check('a tab opened while the list was empty shows items added elsewhere', await shown(old) === 'Rohlíky');
// iOS freezes background tabs, which then get no storage event.
await old('items = []; stored = "[]"; render(); document.dispatchEvent(new Event("visibilitychange"))');
check('so does a tab that was frozen, once it is visible again', await shown(old) === 'Rohlíky');
await other('replaceItems([], "")');
await sleep(150);

const a = await tab();
await a('addLines("Mléko")');
const b = await tab();
await b('addLines("Chleba")');
await sleep(150);
await a('document.querySelector("#list input").click()');
check('tick in an older tab keeps items added in a newer one', await stored(a) === 'Mléko,Chleba');
await a('document.querySelector("#list .text").click()');
await b('addLines("Mouka")');
await sleep(150);
await a('editing.value = "Žitný chleba"; editing.finish(true)');
check('editing survives a change from another tab', await stored(a) === 'Mléko,Žitný chleba,Mouka');
await a('replaceItems([], "")');
await b('addLines("Sýr")');
await sleep(150);
await a('$("undo").click()');
check('undo does not discard newer changes from another tab', (await stored(a)).includes('Sýr'));

await a('localStorage.setItem(KEY, "{broken")');
const c = await tab();
await c('addLines("Vejce")');
check('unreadable data is kept aside', await c('Object.values(localStorage).includes("{broken")'));

await c('localStorage.removeItem(KEY)');
await sleep(150);
check('storage wiped under an open page is written back', (await stored(c)) === 'Vejce');
await c('replaceItems([], "")');
await sleep(150);
const d = await tab('#l=' + Buffer.from('0Čaj\n1Káva').toString('base64url'));
check('a link opened with an empty list is saved right away', await stored(d) === 'Čaj,Káva' && !await d('location.hash'));

check('links never end in punctuation', await d(`['ž', 'Nůž', 'ab~', 'ab?', 'x'].every(t => { items = [{ t, d: false }]; return /[a-z0-9]$/i.test(toLink()) && fromLink(toLink())[0].t === t; })`));
check('a link cut short anywhere is rejected', await d(`(() => { items = [{ t: 'Čaj', d: true }, { t: 'Žitný chléb', d: false }, { t: 'Nůž', d: false }]; const l = toLink(), all = JSON.stringify(fromLink(l)); for (let i = l.indexOf('?z=') + 3; i < l.length; i++) { const r = fromLink(l.slice(0, i)); if (r) return false; } return all === JSON.stringify(items.map(i => ({ d: i.d, t: i.t }))); })()`));
check('a changed character is rejected', await d(`(() => { const l = toLink(), i = l.indexOf('?z=') + 15; return fromLink(l.slice(0, i) + (l[i] === 'A' ? 'B' : 'A') + l.slice(i + 1)) === null; })()`));
check('older links still work', await d(`fromLink('https://x/#l=MMSMYWoKMUvDoXZh').map(i => i.t + +i.d).join()`) === 'Čaj0,Káva1');
await d('replaceItems([], ""); location.hash = "s=0000000abc"');
await sleep(150);
check('checksummed base64 links still work', await d(`fromLink('https://x/#s=' + checksum('MMSMYWoKMUvDoXZh') + 'MMSMYWoKMUvDoXZh').length`) === 2);
check('links with the list after # still work', await d(`fromLink('https://nakup.kundratovi.cz/#zoPuCGEZsKcxkPNb2BB96O0JWFAVJvAx').length`) === 2);
check('other links with a z parameter are not lists', await d(`!LINK.test('https://eshop.cz/zbozi?a=1&z=abc') && !LINK.test('https://eshop.cz/zbozi?z=abc')`));
check('links made earlier stay readable', await d(`decodeList('oPuCGEZsKcxkPNb2BB96O0JWFAVJvAx')`) === '0Čaj\n1Žitný chléb 🥖');
check('a hashtag is not a link', await d(`!LINK.test('#zelenina')`));
check('any list survives packing', await d(`(() => { let seed = 7; const rnd = n => (seed = seed * 48271 % 2147483647) % n; const parts = ['Mléko', ' 2 kg', 'ž', '🥕', 'x', '-', '日本', ' ', '%', '"', '1', 'ř', 'AAA', 'ň&<']; for (let i = 0; i < 150; i++) { const text = Array.from({ length: rnd(i < 140 ? 12 : 150) }, () => rnd(2) + Array.from({ length: 1 + rnd(8) }, () => parts[rnd(parts.length)]).join('')).join('\\n'); if (decodeList(encodeList(text)) !== text) return false; } return true; })()`));
await d('hideToast()');
check('opening a broken link says so', await d('$("msg").textContent') === 'Odkaz je poškozený' && await stored(d) === '');
const message = `(() => { items = [{ t: 'Čaj', d: true }, { t: 'Sůl', d: false }]; const r = [toText(), toLink()]; items = []; save(); render(); return r; })()`;
const now = () => d('items.map(i => i.t + +i.d).join()');
for (const [label, make] of [
  ['a cut link', (t, l) => t + '\n\n' + l.slice(0, -5)],
  ['a cut link placed first', (t, l) => l.slice(0, -5) + '\n\n' + t],
  ['a link without its data', (t, l) => t + '\n\n' + l.split('?')[0]],
  ['a cut link right after the last item', (t, l) => t + ' ' + l.slice(0, -5)],
  ['a link without its data after the last item', (t, l) => t + ' ' + l.split('?')[0]],
  ['a link cut at the equals sign', (t, l) => t + ' ' + l.split('?')[0] + '#s'],
  ['a good link', (t, l) => t + '\n\n' + l],
]) {
  const [t, l] = await d(message);
  await d('receive(' + JSON.stringify(make(t, l)) + ')');
  check('message with ' + label + ' gives the whole list', await now() === 'Čaj1,Sůl0');
}
await d('hideToast(); items = []; save(); render()');
const q = await tab('?z=oPuCGEZsKcxkPNb2BB96O0JWFAVJvAx');
check('a query link is saved right away and leaves the address', await stored(q) === 'Čaj,Žitný chléb 🥖' && await q('location.search') === '');
await q('items = []; save(); render()');
await sleep(150);
await d('hideToast(); location.hash = "s"');
await sleep(150);
check('opening a link cut at the equals sign says so', (await d('$("msg").textContent')).startsWith('Odkaz je poškozený') && !await d('location.hash'));
check('copied link is also rich text', await d(`(async () => { let w; navigator.clipboard.write = i => { w = i[0]; return Promise.resolve(); }; await copyLink(); const url = toLink(); return await (await w.getType('text/plain')).text() === url && (await (await w.getType('text/html')).text()).includes('href="' + url); })()`));

chrome.kill();
server.close();
process.exit(failed ? 1 : 0);
