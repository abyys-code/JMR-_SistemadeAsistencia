import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomInt} from 'node:crypto';
const fixture=JSON.parse(await readFile(new URL('../../.temp/system-updates.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_updates_/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8007/api';
class Client{
 cookie='';token='';
 async request(path,method='GET',body){const response=await fetch(base+path,{method,headers:{Cookie:this.cookie,'Content-Type':'application/json','X-CSRF-Token':this.token},body:body?JSON.stringify(body):undefined});const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];const json=await response.json();return {status:response.status,...json};}
 async login(account){this.token=(await this.request('/auth/csrf')).data.csrfToken;const r=await this.request('/auth/login','POST',account);assert.equal(r.status,200);this.token=r.data.csrfToken;}
 async data(path,method='GET',body){const r=await this.request(path,method,body);assert.ok([200,201].includes(r.status),JSON.stringify(r));return r.data;}
}
const aux=new Client(),admin=new Client(),teacher=new Client();await aux.login(fixture.accounts.AUXILIAR);await admin.login(fixture.accounts.ADMINISTRADOR);await teacher.login(fixture.accounts.DOCENTE);
assert.equal((await admin.request('/control-qr?estadisticas=1')).status,403);assert.equal((await teacher.request('/control-qr?estadisticas=1')).status,403);
const stats=async()=>(await aux.data('/control-qr?estadisticas=1')).resumen,initial=await stats();assert.ok(initial);
const catalog=await admin.data('/estudiantes/catalogos'),level=catalog.niveles.find(n=>n.nombre==='Secundaria'),grade=catalog.grados.find(g=>Number(g.nivel_id)===Number(level.id)),section=catalog.secciones.find(s=>Number(s.grado_id)===Number(grade.id));
let i=0;
async function create(){return admin.data('/estudiantes','POST',{estudiante:{nombres:'Estadística HTTP',apellidos:'PRUEBA',tipo_documento:'DNI',numero_documento:String(randomInt(85000000,85999999)),genero:'Masculino',tiene_discapacidad:0},matricula:{anio_escolar_id:fixture.year,nivel_id:level.id,grado_id:grade.id,seccion_id:section.id}});}
const one=await create(),detail=await admin.data('/estudiantes/qr?id='+one.estudiante.id),issue=await admin.data('/estudiantes/qr/generar?id='+one.estudiante.id,'POST',{revision:detail.revision});
const capture={token:issue.token,operacion_id:crypto.randomUUID(),capturado_en:new Date(Date.now()-1000).toISOString()};
await aux.data('/control-qr','POST',capture);const afterQr=await stats();assert.equal(afterQr.registros,initial.registros+1);await aux.data('/control-qr','POST',capture);assert.deepEqual(await stats(),afterQr);
const two=await create();await aux.data('/control-qr','POST',{estudiante_id:two.estudiante.id});const afterManual=await stats();assert.equal(afterManual.registros,afterQr.registros+1);
const date=(await aux.data('/control-qr')).fecha;
async function correct(state){const rows=await aux.data('/asistencias?'+new URLSearchParams({anio_escolar_id:fixture.year,seccion_id:section.id,fecha:date})),row=rows.items.find(r=>Number(r.estudiante_id)===Number(one.estudiante.id));await aux.data('/asistencias','POST',{anio_escolar_id:fixture.year,seccion_id:section.id,fecha:date,registros:[{matricula_id:row.matricula_id,estado:state,revision:row.revision}]});}
await correct('PRESENTE');const present=await stats();await correct('TARDANZA');const late=await stats();assert.equal(late.registros,present.registros);assert.equal(late.presentes,present.presentes-1);assert.equal(late.tardanzas,present.tardanzas+1);assert.equal(late.pendientes,late.total-late.registros);
assert.deepEqual((await aux.data('/control-qr')).resumen,late);
console.log('PASS HTTP/MySQL: permisos, QR, idempotencia, manual, correcciones, pendientes y estado general.');
