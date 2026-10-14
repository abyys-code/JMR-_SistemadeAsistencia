import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const fixture=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL || 'http://127.0.0.1:8001/api';
class Client {
  cookie=''; token='';
  async request(path,method='GET',body,csrf=true) {
    const headers={Accept:'application/json',Cookie:this.cookie};
    if(body) headers['Content-Type']='application/json';
    if(csrf && method!=='GET') headers['X-CSRF-Token']=this.token;
    const response=await fetch(base+path,{method,headers,body:body ? JSON.stringify(body) : undefined});
    const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];
    const payload=await response.json();return {status:response.status,...payload};
  }
  async login(account) {
    this.token=(await this.request('/auth/csrf')).data.csrfToken;
    const previous=this.cookie;
    const invalid=await this.request('/auth/login','POST',{username:account.username,password:'incorrecta'});assert.equal(invalid.status,401);
    const login=await this.request('/auth/login','POST',{username:account.username,password:account.password});assert.equal(login.status,200);
    assert.notEqual(this.cookie,previous);this.token=login.data.csrfToken;
    assert.equal((await this.request('/auth/me')).data.user.id,account.id);
  }
}
const anonymous=new Client();
for(const path of ['/estudiantes','/estudiantes/catalogos','/estudiantes/detalle?id=1'])assert.equal((await anonymous.request(path)).status,401);
const admin=new Client(), auxiliary=new Client(), teacher=new Client();
await admin.login(fixture.accounts.ADMINISTRADOR);await auxiliary.login(fixture.accounts.AUXILIAR);await teacher.login(fixture.accounts.DOCENTE);
assert.equal((await auxiliary.request('/estudiantes')).status,200);
assert.equal((await teacher.request('/estudiantes')).status,403);
assert.equal((await auxiliary.request('/apoderados/buscar?tipo_documento=PRUEBA&numero_documento=XX')).status,403);
for(const client of [auxiliary,teacher])assert.equal((await client.request('/estudiantes','POST',{})).status,403);
assert.equal((await auxiliary.request('/dashboard/administrador')).status,403);
assert.equal((await admin.request('/estudiantes','POST',{},false)).status,419);
assert.equal((await admin.request('/estudiantes','POST','no es un objeto')).status,400);
const suffix=randomBytes(4).toString('hex');
const input={estudiante:{nombres:'Prueba HTTP',apellidos:'Ficticia',tipo_documento:'PRUEBA',numero_documento:`HTTP-E-${suffix}`,codigo_estudiante:`HTTP-C-${suffix}`},apoderado:{nombres:'Apoderado HTTP',apellidos:'Ficticio',tipo_documento:'PRUEBA',numero_documento:`HTTP-A-${suffix}`,telefono:'000000000',parentesco:'Padre',es_principal:true},matricula:{anio_escolar_id:fixture.catalog.year,nivel_id:fixture.catalog.level,grado_id:fixture.catalog.grade,seccion_id:fixture.catalog.section}};
const result=await admin.request('/estudiantes','POST',input);assert.equal(result.status,201);
const id=result.data.estudiante.id;
assert.equal((await admin.request('/estudiantes','POST',input)).status,409);
const detail=await auxiliary.request(`/estudiantes/detalle?id=${id}`);assert.equal(detail.status,200);assert.equal(detail.data.apoderados.length,1);assert.equal(detail.data.matriculas.length,1);
assert.equal((await auxiliary.request(`/estudiantes/desactivar?id=${id}`,'POST',{revision:detail.data.revision})).status,403);
const deactivated=await admin.request(`/estudiantes/desactivar?id=${id}`,'POST',{revision:detail.data.revision});assert.equal(deactivated.status,200);assert.equal(deactivated.data.estudiante.estado,'INACTIVO');
const again=await admin.request(`/estudiantes/detalle?id=${id}`);assert.equal(again.data.estudiante.estado,'INACTIVO');assert.deepEqual(again.data.matriculas,detail.data.matriculas);
for(const client of [admin,auxiliary,teacher]){assert.equal((await client.request('/auth/logout','POST',{})).status,200);assert.equal((await client.request('/auth/me')).status,401);}
console.log('PASS: login de tres roles, contraseña incorrecta, regeneración de sesión, recuperación /me, lectura por auxiliar, restricciones 403, CSRF 419, registro HTTP integral 201, duplicado 409, detalle, desactivación persistente, historial conservado y logout real. Solo base aislada de pruebas.');
