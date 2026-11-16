import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const fixture=JSON.parse(await readFile(new URL('../../.temp/system-updates.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_updates_/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8009/api';let cookie='',csrf='';
async function request(path,method='GET',body){const response=await fetch(base+path,{method,headers:{Cookie:cookie,Accept:'application/json','Content-Type':'application/json','X-CSRF-Token':csrf},body:body?JSON.stringify(body):undefined});const c=response.headers.get('set-cookie');if(c)cookie=c.split(';')[0];return {status:response.status,...await response.json()};}
csrf=(await request('/auth/csrf')).data.csrfToken;const login=await request('/auth/login','POST',fixture.accounts.ADMINISTRADOR);assert.equal(login.status,200);csrf=login.data.csrfToken;
const bytes=await readFile(new URL('../../.temp/system-import.xlsx',import.meta.url));
async function upload(mode,token='',content=bytes){const form=new FormData();form.set('anio_escolar_id',fixture.year);form.set('modo',mode);form.set('validacion',token);form.set('archivo',new Blob([content]),'ficticio.xlsx');const r=await fetch(base+'/estudiantes/importar',{method:'POST',headers:{Cookie:cookie,'X-CSRF-Token':csrf},body:form});return {status:r.status,...await r.json()};}
assert.equal((await upload('confirmar')).status,409);
let preview=await upload('validar');assert.equal(preview.status,200);assert.ok(preview.data.validacion);
assert.equal((await upload('confirmar',preview.data.validacion,Buffer.concat([bytes,Buffer.from('changed')]))).status,409);
const listed=await request('/estudiantes?q=82000090');assert.equal(listed.status,200);const id=listed.data.items[0].id;const detail=await request('/estudiantes/detalle?id='+id);
const student=detail.data.estudiante;student.correo='cambio-ficticio@example.invalid';
const edit=await request('/estudiantes?id='+id,'PUT',{estudiante:student,revision:detail.data.revision});assert.equal(edit.status,200);
const stale=await upload('confirmar',preview.data.validacion);assert.equal(stale.status,409);assert.match(stale.message,/validar/);
assert.deepEqual((await request('/estudiantes/detalle?id='+id)).data,edit.data);
preview=await upload('validar');assert.equal(preview.status,200);assert.equal((await upload('confirmar',preview.data.validacion)).status,200);assert.equal((await upload('confirmar',preview.data.validacion)).status,409);
console.log('PASS: API rechaza confirmación sin validación, archivo cambiado, datos obsoletos y comprobante consumido; revalidar permite confirmar sin alterar identidad.');
