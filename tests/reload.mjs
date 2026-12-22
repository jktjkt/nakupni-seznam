// New versions must show up despite the HTTP cache. Run: node tests/reload.mjs <directory for the browser profile> <repository root>
import http from 'node:http';import fs from 'node:fs';import {spawn} from 'node:child_process';
const T=process.argv[2],D=process.argv[3],sleep=ms=>new Promise(r=>setTimeout(r,ms));let V='A';
const ty={html:'text/html',js:'text/javascript',svg:'image/svg+xml',png:'image/png',webmanifest:'application/manifest+json'};
const s=http.createServer((q,r)=>{let p=q.url.split('?')[0];if(p=='/')p='/index.html';let b;try{b=fs.readFileSync(D+p)}catch{r.writeHead(404);return r.end()}
 if(p=='/index.html')b=b.toString().replace(/const VERSION = '.*?'/,`const VERSION = '${V}'`);
 if(p=='/sw.js')b=b.toString().replace(/nakupni-seznam-\d+/,'nakupni-seznam-'+V);
 r.writeHead(200,{'content-type':ty[p.split('.').pop()],'cache-control':'max-age=600'});r.end(b)}).listen(8766,'127.0.0.1');
const ch=spawn('google-chrome-stable',['--headless=new','--user-data-dir='+T+'/r'+Date.now(),'--remote-debugging-port=9378','about:blank'],{stdio:'ignore'});
let tab;for(let i=0;i<50&&!tab;i++){await sleep(200);try{tab=(await(await fetch('http://127.0.0.1:9378/json')).json()).find(t=>t.type=='page')}catch{}}
const ws=new WebSocket(tab.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let n=0;const w={};ws.onmessage=m=>{m=JSON.parse(m.data);if(m.id)w[m.id](m)};
const c=(method,params={})=>new Promise(r=>{w[++n]=r;ws.send(JSON.stringify({id:n,method,params}))});
const ev=async e=>(await c('Runtime.evaluate',{expression:e,returnByValue:true})).result.result.value;
const go=()=>c('Page.navigate',{url:'http://127.0.0.1:8766/'});
const rep=async l=>{await sleep(1200);console.log(l,'served',V,'got',await ev('VERSION'),await ev('location.href+" sw="+!!navigator.serviceWorker.controller'))};
await go();await rep('first');await go();await rep('second');
V='B';await c('Page.navigate',{url:'about:blank'});await sleep(300);await go();await rep('reopen app');
V='C';await c('Page.reload');await rep('browser reload');
V='D';await ev('$("menuBtn").click();$("refresh").click()');await rep('force refresh button');
V='E';await c('Page.navigate',{url:'about:blank'});await sleep(300);await go();await rep('reopen after force');
V='F';await ev('$("menuBtn").click();$("refresh").click()');await rep('force again');
const vis=()=>ev('document.dispatchEvent(new Event("visibilitychange"))');
V='G';await vis();await rep('resume, idle');
await ev('$("new").value="rozepsano"');V='H';await vis();await sleep(1200);
console.log('resume, typing: kept',await ev('VERSION'),await ev('$("new").value'));
await ev('$("new").value=""');await vis();await rep('resume after typing');
await ev('window.mark=1');await vis();await sleep(1200);console.log('no change: no reload',await ev('window.mark===1'));
ws.close();ch.kill();s.close();process.exit()
