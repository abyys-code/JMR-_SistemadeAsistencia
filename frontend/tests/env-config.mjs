import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,copyFile,rm,readdir} from 'node:fs/promises';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {loadEnv} from 'vite';
import {resolveEnvDir} from '../vite.config.js';

const repository=fileURLToPath(new URL('../../',import.meta.url));
await mkdir(path.join(repository,'.temp'),{recursive:true});
const fixture=await mkdtemp(path.join(repository,'.temp','env-config-'));
const cleanEnv=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^(DB_|APP_|SESSION_|QR_|VITE_|SIGAE_|ACME_)/i.test(key)));
try{
  await Promise.all(['backend/scripts','frontend','docker'].map(dir=>mkdir(path.join(fixture,dir),{recursive:true})));
  for(const file of ['backend/bootstrap.php','backend/scripts/init-qr-key.php','docker/setup.mjs','.env.example'])await copyFile(path.join(repository,file),path.join(fixture,file));
  // Stale component files must never be consulted, even if the root file is missing.
  await writeFile(path.join(fixture,'backend/.env'),'DB_HOST=obsolete\n');
  await writeFile(path.join(fixture,'frontend/.env'),'VITE_API_URL=/obsolete\n');
  const phpEnvironment=(overrides={})=>JSON.parse(execFileSync('php',['-r','require $argv[1]; echo json_encode(["host"=>getenv("DB_HOST"),"password"=>getenv("DB_PASS")]);',path.join(fixture,'backend/bootstrap.php')],{env:{...cleanEnv,...overrides},encoding:'utf8'}));
  assert.equal(phpEnvironment().host,false);
  assert.equal(resolveEnvDir('development',fixture),fixture);
  const setup=(args=[],cwd=fixture)=>spawnSync(process.execPath,[path.join(cwd,'docker/setup.mjs'),...args],{env:cleanEnv,encoding:'utf8'});
  assert.equal(setup().status,0);
  const initial=await readFile(path.join(fixture,'.env'),'utf8');
  const config=parseEnv(initial);
  assert.equal(config.DB_HOST,'127.0.0.1');
  assert.equal(config.DB_PORT,'3307');
  assert.match(config.DB_PASS,/^[a-f0-9]{64}$/);
  assert.match(config.QR_TOKEN_KEY,/^[a-f0-9]{64}$/);
  assert.notEqual(config.DB_PASS,config.SIGAE_TEST_DB_PASS);
  assert.notEqual(config.QR_TOKEN_KEY,config.SIGAE_TEST_QR_TOKEN_KEY);
  assert.equal(phpEnvironment({DB_HOST:'injected'}).host,'injected');
  assert.equal(phpEnvironment().password,config.DB_PASS);
  for(const [dir,keys] of [['development',['DB_PASS','SIGAE_ROOT_PASSWORD','SIGAE_BACKUP_PASSWORD']],['test',['SIGAE_TEST_DB_PASS','SIGAE_TEST_ROOT_PASSWORD','SIGAE_TEST_BACKUP_PASSWORD']]]){
    for(const [i,name]of ['db_password','root_password','backup_password'].entries())assert.equal(await readFile(path.join(fixture,'docker/private',dir,name),'utf8'),config[keys[i]]);
    assert.ok(!(await readdir(path.join(fixture,'docker/private',dir))).some(name=>name.endsWith('.env')));
  }
  assert.equal(setup(['--env','test']).status,0);
  assert.equal(setup().status,0);
  execFileSync('php',[path.join(fixture,'backend/scripts/init-qr-key.php')],{env:cleanEnv});
  assert.equal(await readFile(path.join(fixture,'.env'),'utf8'),initial);
  const oldVite=Object.fromEntries(Object.entries(process.env).filter(([key])=>key.startsWith('VITE_')));
  for(const key of Object.keys(oldVite))delete process.env[key];
  try{
    const exposed=loadEnv('development',resolveEnvDir('development',fixture),'VITE_');
    assert.equal(exposed.VITE_API_URL,'/api');
    assert.ok(Object.keys(exposed).every(key=>key.startsWith('VITE_')));
    assert.ok(!Object.hasOwn(exposed,'DB_PASS'));
  }finally{Object.assign(process.env,oldVite);}
  // Detect credential drift before touching the root file or any SQL artifact.
  const passwordFile=path.join(fixture,'docker/private/development/db_password');
  await writeFile(passwordFile,'0'.repeat(64));
  assert.notEqual(setup().status,0);
  assert.equal(await readFile(path.join(fixture,'.env'),'utf8'),initial);
  const production=path.join(fixture,'production');
  await writeFile(path.join(fixture,'.env'),initial.replace(/^QR_TOKEN_KEY=.*$/m,'QR_TOKEN_KEY='));
  execFileSync('php',[path.join(fixture,'backend/scripts/init-qr-key.php')],{env:cleanEnv});
  const initialized=parseEnv(await readFile(path.join(fixture,'.env'),'utf8'));
  assert.match(initialized.QR_TOKEN_KEY,/^[a-f0-9]{64}$/);
  assert.equal(initialized.DB_PASS,config.DB_PASS);
  await mkdir(path.join(production,'docker'),{recursive:true});
  await copyFile(path.join(repository,'docker/setup.mjs'),path.join(production,'docker/setup.mjs'));
  await copyFile(path.join(repository,'.env.example'),path.join(production,'.env.example'));
  const prodArgs=['--env','production','--domain','config.example.org','--email','test@example.org'];
  assert.notEqual(setup(prodArgs,production).status,0);
  assert.equal(setup([...prodArgs,'--new-installation'],production).status,0);
  const prod=parseEnv(await readFile(path.join(production,'.env'),'utf8'));
  assert.equal(prod.APP_ENV,'production');
  assert.equal(prod.DB_NAME,'sigae_prod');
  assert.equal(prod.SESSION_SECURE,'true');
  assert.equal(prod.APP_URL,'https://config.example.org');
  await writeFile(path.join(production,'.env'),(await readFile(path.join(production,'.env'),'utf8')).replace(/^CLOUDFLARE_TUNNEL_TOKEN=.*$/m,'CLOUDFLARE_TUNNEL_TOKEN=TEST_TOKEN_123'));
  assert.equal(setup(['--env','production'],production).status,0);
  assert.equal(await readFile(path.join(production,'docker/private/production/tunnel_token'),'utf8'),'TEST_TOKEN_123');
  console.log('PASS: root-only environment, process precedence, Vite secret filtering, preserved secrets, test isolation, drift detection and production setup.');
}finally{
  await rm(fixture,{recursive:true,force:true});
}
