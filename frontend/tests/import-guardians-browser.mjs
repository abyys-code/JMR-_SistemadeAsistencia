import {spawn} from 'node:child_process';
import {readFile,mkdtemp} from 'node:fs/promises';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const profile=await mkdtemp(resolve('.temp/import-browser-'));
const browser=spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',['--headless','--no-first-run','--no-default-browser-check','--remote-debugging-port=0','--user-data-dir='+profile],{windowsHide:true,stdio:'ignore'});
const pause=()=>new Promise(r=>setTimeout(r,100));let ws;
try{
 let lines;for(let i=0;i<100;i++){try{lines=(await readFile(resolve(profile,'DevToolsActivePort'),'utf8')).trim().split('\n');break;}catch{await pause();}}assert.ok(lines);
 ws=new WebSocket('ws://127.0.0.1:'+lines[0]+lines[1]);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 let id=0;const waiting=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);if(waiting.has(m.id)){const {r,j}=waiting.get(m.id);waiting.delete(m.id);m.error?j(Error(JSON.stringify(m.error))):r(m.result);}};
 const call=(method,params={},sessionId)=>new Promise((r,j)=>{const n=++id;waiting.set(n,{r,j});ws.send(JSON.stringify({id:n,method,params,sessionId}));});
 for(const width of [1440,1024,768,390,320]){ const mobile=width<768;
  const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  await call('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile},sessionId);
  if(mobile)await call('Emulation.setUserAgentOverride',{userAgent:'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'},sessionId);
  await call('Page.navigate',{url:process.env.SIGAE_IMPORT_TEST_URL||'http://127.0.0.1:3000/tests/import-guardians.html'},sessionId);
  let ready=false;for(let n=0;n<100;n++){await pause();const x=await call('Runtime.evaluate',{expression:'Boolean(document.querySelector("#start")?.onclick)',returnByValue:true},sessionId);if(x.result.value){ready=true;break;}}assert.ok(ready,'Página no cargada');
  await call('Runtime.evaluate',{expression:'document.querySelector("#start").click()',userGesture:true},sessionId);
  let result='';for(let n=0;n<160;n++){await pause();const x=await call('Runtime.evaluate',{expression:'document.querySelector("#result")?.textContent',returnByValue:true},sessionId);result=x.result.value||'';if(/^(PASS|FAIL):/.test(result))break;}
  assert.ok(result.startsWith('PASS:'),result);console.log(('Chrome width='+width+': ')+result);await call('Target.closeTarget',{targetId});
 }
 await call('Browser.close');
}finally{ws?.close();browser.kill();}
