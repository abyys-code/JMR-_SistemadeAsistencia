import {randomBytes} from 'node:crypto';
import {mkdir,readFile,writeFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {parseEnv} from 'node:util';

const args=process.argv.slice(2);
const flag=name=>{const i=args.indexOf(name);return i<0?null:args[i+1];};
const mode=flag('--env')||'development';
if(args.includes('--help')){
  console.log('node docker/setup.mjs --env development|test|production [--domain example.org --email admin@example.org --new-installation | --qr-key-file /private/qr-key]');
  process.exit(0);
}
if(!['development','test','production'].includes(mode))throw new Error('Invalid --env.');
const root=fileURLToPath(new URL('../',import.meta.url));
const template=parseEnv(await readFile(path.join(root,'.env.example'),'utf8'));
for(const name of ['DB_NAME','DB_USER','APP_ENV','VITE_API_URL','SIGAE_DEV_PORT','SIGAE_BACKEND_PORT','SIGAE_DB_PORT','SIGAE_APP_IMAGE','SIGAE_DB_IMAGE','SIGAE_DB_NAME','SIGAE_BACKUP_HOUR']){
  if(!template[name])throw new Error(`Missing ${name} in the root .env.example.`);
}
const privateDir=flag('--private-dir')||template.SIGAE_PRIVATE_DIR;
const directory=privateDir?path.resolve(root,privateDir):path.join(root,'docker','private',mode);
const prod=mode==='production',testing=mode==='test';
const configName=prod?'.env.docker.prod.local':testing?'.env.docker.test.local':'.env.docker.local';
const configPath=path.resolve(root,flag('--config')||configName);
try{
  await access(configPath);
  for(const name of ['backend.env','db_password','root_password','backup_password','qr_key']){
    try{await access(path.join(directory,name));}catch{throw new Error('Configuration already exists but private files are incomplete; restore them without regenerating credentials.');}
  }
  console.log(`${path.relative(root,configPath)} already exists; private files were preserved.`);process.exit(0);
}catch(error){if(error.code!=='ENOENT')throw error;}
const domain=flag('--domain')||template.SIGAE_DOMAIN;
const email=flag('--email')||template.ACME_EMAIL;
if(prod&&(!domain||!/^(?=.{1,253}$)[a-zA-Z0-9]+(?:[.-][a-zA-Z0-9]+)*\.[a-zA-Z]{2,}$/.test(domain)||!email||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw new Error('Production requires --domain and --email.');
if(prod&&!args.includes('--new-installation')&&!flag('--qr-key-file'))throw new Error('Preserve the existing QR key with --qr-key-file, or explicitly use --new-installation for an empty installation.');
await mkdir(directory,{recursive:true,mode:0o700});
async function privateFile(name,create){
  const target=path.join(directory,name);
  try{return await readFile(target,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
  const value=await create();
  await writeFile(target,value,{flag:'wx',mode:0o600});
  return value;
}
const password=await privateFile('db_password',()=>randomBytes(32).toString('hex'));
await privateFile('root_password',()=>randomBytes(32).toString('hex'));
await privateFile('backup_password',()=>randomBytes(32).toString('hex'));
const qr=await privateFile('qr_key',async()=>{
  if(!flag('--qr-key-file'))return randomBytes(32).toString('hex');
  const supplied=(await readFile(path.resolve(flag('--qr-key-file')),'utf8')).trim();
  if(!/^[a-f0-9]{64}$/.test(supplied))throw new Error('QR key file must contain the existing 64-character hexadecimal key.');
  return supplied;
});
const database=testing?'sigae_test_bootstrap':prod?template.SIGAE_DB_NAME:template.DB_NAME;
const user=testing?'sigae_test':template.DB_USER;
if(!/^sigae_[a-z0-9_]+$/.test(database)||!/^sigae_[a-z0-9_]+$/.test(user))throw new Error('Invalid database name or user in .env.example.');
const serialize=values=>Object.entries(values).map(([key,value])=>{
  if(/[\r\n]/.test(value))throw new Error(`Multiline ${key} is not supported.`);
  return `${key}=${value}\n`;
}).join('');
const backend={...Object.fromEntries(Object.entries(template).filter(([key])=>/^(DB_|APP_|SESSION_|QR_)/.test(key))),
  DB_HOST:testing?'db-test':'db',DB_PORT:'3306',DB_NAME:database,DB_USER:user,
  DB_PASS:password.trim(),QR_TOKEN_KEY:qr.trim(),APP_ENV:prod?'production':template.APP_ENV,
  APP_URL:prod?`https://${domain}`:template.APP_URL,SESSION_SECURE:prod?'true':'false'};
const savedBackend=parseEnv(await privateFile('backend.env',()=>serialize(backend)));
if(savedBackend.DB_HOST!==backend.DB_HOST||savedBackend.DB_PORT!=='3306'
  ||(testing&&(savedBackend.DB_NAME!=='sigae_test_bootstrap'||savedBackend.DB_USER!=='sigae_test'))
  ||savedBackend.DB_PASS!==password.trim()||savedBackend.QR_TOKEN_KEY!==qr.trim()){
  throw new Error('Existing private files do not match this environment; restore their configuration without regenerating secrets.');
}
const compose={...Object.fromEntries(Object.entries(template).filter(([key])=>key.startsWith('SIGAE_')||key==='ACME_EMAIL'||key==='VITE_API_URL')),
  SIGAE_PRIVATE_DIR:`./${path.relative(root,directory).split(path.sep).join('/')}`,
  SIGAE_DB_NAME:savedBackend.DB_NAME,SIGAE_DB_USER:savedBackend.DB_USER};
if(prod)Object.assign(compose,{SIGAE_DOMAIN:domain,ACME_EMAIL:email});
if(testing)compose.SIGAE_TEST_PRIVATE_DIR=compose.SIGAE_PRIVATE_DIR;
const content=serialize(compose);
await writeFile(configPath,content,{flag:'wx',mode:0o600});
console.log(`Prepared ${path.relative(root,configPath)} from .env.example; secrets are under ${path.relative(root,directory)} and were not displayed. The original backend/frontend .env files were not read or changed.`);
