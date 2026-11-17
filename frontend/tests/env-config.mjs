import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,writeFile,copyFile} from 'node:fs/promises';
import {execFileSync,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parseEnv} from 'node:util';
import {loadEnv} from 'vite';
import {resolveEnvDir} from '../vite.config.js';

const repository=fileURLToPath(new URL('../../',import.meta.url));
await mkdir(path.join(repository,'.temp'),{recursive:true});
const fixture=await mkdtemp(path.join(repository,'.temp','env-config-'));
await Promise.all(['backend','frontend','docker'].map(dir=>mkdir(path.join(fixture,dir))));
await copyFile(path.join(repository,'backend','bootstrap.php'),path.join(fixture,'backend','bootstrap.php'));
await copyFile(path.join(repository,'docker','setup.mjs'),path.join(fixture,'docker','setup.mjs'));
const cleanEnv=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^(DB_|APP_|SESSION_|QR_|VITE_|SIGAE_|ACME_)/i.test(key)));
function phpEnvironment(overrides={}){
  const script='require $argv[1]; echo json_encode(["host"=>getenv("DB_HOST"),"password"=>getenv("DB_PASS"),"legacy"=>getenv("LEGACY_ONLY")]);';
  return JSON.parse(execFileSync('php',['-r',script,path.join(fixture,'backend','bootstrap.php')],{env:{...cleanEnv,...overrides},encoding:'utf8'}));
}
await writeFile(path.join(fixture,'backend','.env'),'DB_HOST=legacy\nLEGACY_ONLY=legacy\n');
assert.equal(phpEnvironment().host,'legacy');
await writeFile(path.join(fixture,'frontend','.env'),'VITE_API_URL=/legacy-api\n');
assert.equal(resolveEnvDir('development',fixture),path.join(fixture,'frontend'));
await writeFile(path.join(fixture,'.env'),"DB_HOST=central\nDB_PASS='synthetic#value'\nVITE_API_URL=/central-api\n");
assert.deepEqual(phpEnvironment(),{host:'central',password:'synthetic#value',legacy:false});
assert.equal(phpEnvironment({DB_HOST:'injected'}).host,'injected');
assert.equal(resolveEnvDir('development',fixture),fixture);
await mkdir(path.join(fixture,'backend','scripts'));
await copyFile(path.join(repository,'backend','scripts','init-qr-key.php'),path.join(fixture,'backend','scripts','init-qr-key.php'));
execFileSync('php',[path.join(fixture,'backend','scripts','init-qr-key.php')],{env:cleanEnv});
const nativeEnvironment=await readFile(path.join(fixture,'.env'),'utf8');
assert.match(parseEnv(nativeEnvironment).QR_TOKEN_KEY,/^[a-f0-9]{64}$/);
assert.equal(await readFile(path.join(fixture,'backend','.env'),'utf8'),'DB_HOST=legacy\nLEGACY_ONLY=legacy\n');
execFileSync('php',[path.join(fixture,'backend','scripts','init-qr-key.php')],{env:cleanEnv});
assert.equal(await readFile(path.join(fixture,'.env'),'utf8'),nativeEnvironment);
const oldVite=Object.fromEntries(Object.entries(process.env).filter(([key])=>key.startsWith('VITE_')));
for(const key of Object.keys(oldVite))delete process.env[key];
try{
  const exposed=loadEnv('development',resolveEnvDir('development',fixture),'VITE_');
  assert.equal(exposed.VITE_API_URL,'/central-api');
  assert.ok(!Object.hasOwn(exposed,'DB_PASS'));
  assert.ok(Object.keys(exposed).every(key=>key.startsWith('VITE_')));
}finally{Object.assign(process.env,oldVite);}

let template=await readFile(path.join(repository,'.env.example'),'utf8');
template=template.replace('SIGAE_DEV_PORT=3000','SIGAE_DEV_PORT=3199')
  .replace('SIGAE_BACKEND_PORT=8000','SIGAE_BACKEND_PORT=8199')
  .replace('SIGAE_DB_PORT=3307','SIGAE_DB_PORT=3399')
  .replace('DB_NAME=sigae_docker_dev','DB_NAME=sigae_config_dev')
  .replace('DB_USER=sigae_app','DB_USER=sigae_config')
  .replace('SIGAE_APP_IMAGE=sigae-app:1.0.0','SIGAE_APP_IMAGE=sigae-app:fixture');
await writeFile(path.join(fixture,'.env.example'),template);
const setup=args=>spawnSync(process.execPath,[path.join(fixture,'docker','setup.mjs'),...args],{env:cleanEnv,encoding:'utf8'});
const dev=setup(['--env','development']);
assert.equal(dev.status,0,dev.stderr);
const config=parseEnv(await readFile(path.join(fixture,'.env.docker.local'),'utf8'));
const privatePath=path.join(fixture,'docker','private','development','backend.env');
const backendBefore=await readFile(privatePath,'utf8');
const backend=parseEnv(backendBefore);
assert.equal(config.SIGAE_DEV_PORT,'3199');
assert.equal(config.SIGAE_BACKEND_PORT,'8199');
assert.equal(config.SIGAE_DB_PORT,'3399');
assert.equal(config.SIGAE_APP_IMAGE,'sigae-app:fixture');
assert.equal(config.SIGAE_DB_NAME,'sigae_config_dev');
assert.equal(config.SIGAE_DB_USER,'sigae_config');
assert.equal(backend.DB_HOST,'db');
assert.equal(backend.DB_PORT,'3306');
assert.equal(backend.DB_NAME,config.SIGAE_DB_NAME);
assert.equal(backend.DB_USER,config.SIGAE_DB_USER);
assert.match(backend.DB_PASS,/^[a-f0-9]{64}$/);
assert.match(backend.QR_TOKEN_KEY,/^[a-f0-9]{64}$/);
assert.notEqual(backend.QR_TOKEN_KEY,parseEnv(nativeEnvironment).QR_TOKEN_KEY);
assert.ok(!Object.hasOwn(config,'DB_PASS'));
assert.ok(!Object.hasOwn(config,'QR_TOKEN_KEY'));
assert.equal(setup(['--env','development']).status,0);
assert.equal(await readFile(privatePath,'utf8'),backendBefore);
assert.equal(setup(['--env','test']).status,0);
const testConfig=parseEnv(await readFile(path.join(fixture,'.env.docker.test.local'),'utf8'));
assert.equal(testConfig.SIGAE_TEST_PRIVATE_DIR,'./docker/private/test');
const testBackend=parseEnv(await readFile(path.join(fixture,'docker','private','test','backend.env'),'utf8'));
assert.equal(testBackend.DB_HOST,'db-test');
assert.equal(testBackend.DB_NAME,'sigae_test_bootstrap');
assert.equal(testBackend.DB_USER,'sigae_test');
const prodArgs=['--env','production','--domain','config.example.org','--email','test@example.org'];
assert.notEqual(setup(prodArgs).status,0,'Production cannot silently regenerate a QR key');
assert.equal(setup([...prodArgs,'--new-installation']).status,0);
const prod=parseEnv(await readFile(path.join(fixture,'docker','private','production','backend.env'),'utf8'));
assert.equal(prod.DB_NAME,'sigae_prod');
assert.equal(prod.SESSION_SECURE,'true');
assert.equal(prod.APP_URL,'https://config.example.org');
console.log('PASS: root environment precedence, legacy fallback, Vite secret filtering, single-template Docker generation, test isolation and secret preservation.');
