import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';

async function run(command,args){
  const child=spawn(command,args,{stdio:'inherit',env:process.env});
  await new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',(code,signal)=>code===0?resolve():reject(new Error(`${command} failed (${code??signal}).`)));});
}
let server;
try{
  await run('php',['docker/test/guard.php']);
  await run('npm',['test']);
  server=spawn('php',['-S','127.0.0.1:8002','backend/tests/serve-fixture.php'],{stdio:'ignore'});
  let ready=false;
  for(let i=0;i<50;i++){
    if(server.exitCode!==null)throw new Error('Fixture HTTP server stopped.');
    try{if((await fetch('http://127.0.0.1:8002/api/health')).ok){ready=true;break;}}catch{}
    await delay(100);
  }
  assert.ok(ready,'Fixture server became ready');
  process.env.SIGAE_TEST_URL='http://127.0.0.1:8002/api';
  await run('node',['backend/tests/system-updates-http.mjs']);
  const base='http://app-smoke';
  const home=await fetch(base+'/');
  assert.equal(home.status,200);
  const html=await home.text();
  const assets=[...html.matchAll(/(?:src|href)="([^"\s]*(?:assets\/|branding\/)[^"\s]+)"/g)].map(m=>m[1]);
  assert.ok(assets.length>0,'Compiled frontend assets are present');
  for(const asset of assets)assert.equal((await fetch(new URL(asset,base+'/'))).status,200,asset);
  const csrf=await fetch(base+'/api/auth/csrf');
  assert.equal(csrf.status,200);
  const cookie=csrf.headers.get('set-cookie').split(';')[0];
  const payload=await csrf.json();
  assert.match(payload.data.csrfToken,/^[a-f0-9]{64}$/);
  const again=await fetch(base+'/api/auth/csrf',{headers:{Cookie:cookie}});
  assert.equal((await again.json()).data.csrfToken,payload.data.csrfToken);
  const blocked=await fetch(base+'/api/auth/login',{method:'POST',headers:{Cookie:cookie,'Content-Type':'application/json'},body:JSON.stringify({username:'none',password:'none'})});
  assert.equal(blocked.status,419);
  const missing=await fetch(base+'/api/not-a-route');
  assert.equal(missing.status,404);
  assert.equal((await missing.json()).success,false);
  for(const resource of ['/.env','/.git/config','/backend/bootstrap.php','/database/sigae_db_actualizada.sql','/docker/setup.mjs']){
    assert.ok([403,404].includes((await fetch(base+resource)).status),resource);
  }
  for(const resource of ['/assets/missing.js','/branding/Favicon-32.png'])assert.equal((await fetch(base+resource)).status,404);
  console.log('PASS: Apache serves compiled assets, preserves /api and sessions, enforces CSRF and denies private files.');
}catch(error){
  console.error(error.message);process.exitCode=1;
}finally{
  if(server&&server.exitCode===null){
    server.kill('SIGTERM');
    await new Promise(resolve=>server.once('exit',resolve));
  }
}
