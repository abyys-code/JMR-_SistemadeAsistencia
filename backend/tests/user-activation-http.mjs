import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const f=JSON.parse(await readFile(new URL('../../.temp/system-updates.json',import.meta.url),'utf8'));assert.match(f.database,/^sigae_test_updates_/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8008/api';
class Client{
 cookie='';token='';
 async request(path,method='GET',body,csrf=true){const response=await fetch(base+path,{method,headers:{Cookie:this.cookie,'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':this.token}:{})},body:body?JSON.stringify(body):undefined});const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return {status:response.status,...await response.json()};}
 async login(a){this.token=(await this.request('/auth/csrf')).data.csrfToken;const r=await this.request('/auth/login','POST',a);assert.equal(r.status,200);this.token=r.data.csrfToken;}
 async data(path,method='GET',body){const r=await this.request(path,method,body);assert.equal(r.status,200,JSON.stringify(r));return r.data;}
}
const admin=new Client(),aux=new Client(),old=new Client(),newSession=new Client();await admin.login(f.accounts.ADMINISTRADOR);await aux.login(f.accounts.AUXILIAR);await old.login(f.accounts.DOCENTE);
const id=f.accounts.DOCENTE.id,before=await admin.data('/usuarios/detalle?id='+id);
await admin.data('/usuarios/eliminar?id='+id,'POST',{revision:before.revision});
const archived=await admin.data('/usuarios/recuperacion?id='+id);assert.equal(Number(archived.usuario.estado),2);
const body={revision:archived.revision};
assert.equal((await new Client().request('/usuarios/activar?id='+id,'POST',body)).status,401);
assert.equal((await aux.request('/usuarios/activar?id='+id,'POST',body)).status,403);
assert.equal((await admin.request('/usuarios/activar?id='+id,'POST',body,false)).status,419);
const enabled=await admin.data('/usuarios/activar?id='+id,'POST',body);assert.equal(Number(enabled.usuario.estado),1);
assert.deepEqual(enabled.tutorias,before.tutorias);assert.deepEqual(enabled.asignaciones,before.asignaciones);
assert.equal((await admin.request('/usuarios/activar?id='+id,'POST',body)).status,409);
assert.equal((await old.request('/auth/me')).status,401,'Sesión previa al archivo y activación sigue revocada');
await newSession.login(f.accounts.DOCENTE);assert.equal((await newSession.request('/auth/me')).status,200);
assert.equal((await admin.request('/auth/me')).status,200,'Sesión del administrador permanece válida');
const disabled=await admin.data('/usuarios/estado?id='+id,'POST',{estado:false,revision:enabled.revision});
const listed=await admin.data('/usuarios?'+new URLSearchParams({estado:'0',rol_id:disabled.usuario.rol_id,q:disabled.usuario.username}));assert.equal(listed.total,1);
assert.equal((await newSession.request('/auth/me')).status,401);await admin.data('/usuarios/activar?id='+id,'POST',{revision:disabled.revision});
await newSession.login(f.accounts.DOCENTE);
const pdf=await fetch(base+'/usuarios/pdf?estado=0',{headers:{Cookie:admin.cookie}});assert.equal(pdf.status,200);assert.ok((await pdf.text()).startsWith('%PDF'));
console.log('PASS HTTP/MySQL: activación 0/2, ID y revisión, CSRF, permisos, filtros, PDF, sesión vieja revocada, misma contraseña y sesión administrativa conservadas.');
