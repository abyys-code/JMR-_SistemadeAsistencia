// No dependencies or screenshots. Connects a temporary headless Chrome profile via CDP.
import {spawn} from 'node:child_process';
import {readFile,mkdtemp} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const profile=await mkdtemp(resolve('.temp/history-browser-cdp-'));
const browser=spawn(process.env.SIGAE_TEST_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless','--disable-gpu','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile],{windowsHide:true,stdio:'ignore'});
let ws;
const pause=()=>new Promise(r=>setTimeout(r,100));
try {
 let lines;for(let i=0;i<100;i++){try{lines=(await readFile(resolve(profile,'DevToolsActivePort'),'utf8')).trim().split('\n');break;}catch{await pause();}}
 assert.ok(lines,'Chrome debugger did not start');
 ws=new WebSocket('ws://127.0.0.1:'+lines[0]+lines[1]);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let id=0;const waiting=new Map();
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(waiting.has(m.id)){const {r,j}=waiting.get(m.id);waiting.delete(m.id);m.error?j(new Error(JSON.stringify(m.error))):r(m.result);}};
 const call=(method,params={},sessionId)=>new Promise((r,j)=>{const n=++id;waiting.set(n,{r,j});ws.send(JSON.stringify({id:n,method,params,sessionId}));});
 const {targetId}=await call('Target.createTarget',{url:'about:blank'});
 const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 for(const width of [1440,768,390]){
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:false},sessionId);
  await call('Page.navigate',{url:(process.env.SIGAE_VIEWS_TEST_URL||'http://127.0.0.1:5176/tests/teacher-views.html')+'?width='+width},sessionId);
  let text='';
  for(let n=0;n<100;n++){await pause();const v=await call('Runtime.evaluate',{expression:'document.querySelector("#result")?.textContent',returnByValue:true},sessionId);text=v.result?.value||'';if(text.startsWith('PASS:')||text.startsWith('FAIL:'))break;}
  assert.ok(text.startsWith('PASS:'),text||'Harness timed out');assert.ok(text.includes('width='+width),text);console.log(text);
 }
 await call('Browser.close');
} finally {ws?.close();browser.kill();}
