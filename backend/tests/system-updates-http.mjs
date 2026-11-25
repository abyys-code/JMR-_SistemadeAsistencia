import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const fixture=JSON.parse(await readFile(new URL('../../.temp/system-updates.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_updates_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8002/api';
class Client{
 cookie='';token='';
 async request(path,method='GET',body,csrf=true){const headers={Accept:'application/json',Cookie:this.cookie};if(body)headers['Content-Type']='application/json';if(csrf&&method!=='GET')headers['X-CSRF-Token']=this.token;const response=await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined});const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return {status:response.status,...await response.json()};}
 async login(account){this.token=(await this.request('/auth/csrf')).data.csrfToken;const response=await this.request('/auth/login','POST',account);assert.equal(response.status,200);this.token=response.data.csrfToken;}
}
const anon=new Client(),admin=new Client(),aux=new Client(),teacher=new Client();
await admin.login(fixture.accounts.ADMINISTRADOR);await aux.login(fixture.accounts.AUXILIAR);await teacher.login(fixture.accounts.DOCENTE);
const accessRows=await admin.request('/usuarios?q='+encodeURIComponent(fixture.accounts.ADMINISTRADOR.username));const accessBefore=accessRows.data.items.find(u=>u.username===fixture.accounts.ADMINISTRADOR.username).ultimo_acceso_en;assert.match(accessBefore,/Z$/);
assert.equal((await admin.request('/auth/login','POST',{username:fixture.accounts.ADMINISTRADOR.username,password:'incorrect-password'})).status,401);
await admin.request('/auth/me');const accessAfter=await admin.request('/usuarios?q='+encodeURIComponent(fixture.accounts.ADMINISTRADOR.username));assert.equal(accessAfter.data.items.find(u=>u.username===fixture.accounts.ADMINISTRADOR.username).ultimo_acceso_en,accessBefore);
console.log('PASS: login HTTP registra último acceso; fallo, me y consultas no lo modifican.');
assert.equal((await admin.request('/control-qr')).status,403);
assert.equal((await admin.request('/control-qr','POST',{token:'no-autorizado'})).status,403);
assert.equal((await teacher.request('/control-qr')).status,403);
assert.equal((await aux.request('/control-qr')).status,200);
assert.equal((await aux.request('/academico/secciones/configurar','POST',{})).status,403);
assert.equal((await admin.request('/academico/secciones/configurar','POST',{},false)).status,419);
console.log('PASS: control QR exclusivo de auxiliar y configuración de secciones protegida por rol y CSRF.');
assert.equal((await anon.request('/estudiantes')).status,401);assert.equal((await teacher.request('/estudiantes')).status,403);assert.equal((await aux.request('/estudiantes')).status,200);
for(const resource of ['niveles','grados','cursos','asignaciones_docentes'])assert.equal((await admin.request('/academico/'+resource,'POST',{})).status,404);
assert.equal((await aux.request('/usuarios')).status,403);assert.equal((await teacher.request('/academico/catalogos')).status,403);
assert.equal((await admin.request('/estudiantes/importar','POST',{},false)).status,419);assert.equal((await aux.request('/estudiantes/importar','POST',{})).status,403);assert.equal((await admin.request('/estudiantes/importar','POST',{})).status,422);
const uploadBytes=await readFile(new URL('../../.temp/system-import.xlsx',import.meta.url));
let importReceipt='';
async function upload(mode){const body=new FormData();body.set('anio_escolar_id',fixture.year);body.set('modo',mode);if(mode==='confirmar')body.set('validacion',importReceipt);body.set('archivo',new Blob([uploadBytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}),'alumnos-ficticios.xlsx');const response=await fetch(base+'/estudiantes/importar',{method:'POST',headers:{Cookie:admin.cookie,'X-CSRF-Token':admin.token},body});return {status:response.status,...await response.json()};}
const preview=await upload('validar');assert.equal(preview.status,200);assert.equal(preview.data.acciones.nuevo,1);importReceipt=preview.data.validacion;assert.ok(importReceipt);
const firstUpload=await upload('confirmar');assert.equal(firstUpload.status,200);assert.equal(firstUpload.data.acciones.nuevo,1);
assert.equal((await upload('confirmar')).status,409);
importReceipt=(await upload('validar')).data.validacion;const secondUpload=await upload('confirmar');assert.equal(secondUpload.status,200);assert.equal(secondUpload.data.acciones.existente,1);
assert.equal((await admin.request('/estudiantes/qr/regenerar?id='+fixture.student,'POST',{})).status,404);
assert.equal((await admin.request('/estudiantes/qr?id='+fixture.student)).status,200);
assert.equal((await aux.request('/estudiantes/detalle?id='+fixture.student)).status,403);
assert.equal((await aux.request('/estudiantes/detalle?id='+fixture.secondaryStudent)).status,200);
assert.equal((await aux.request('/estudiantes/qr?id='+fixture.student)).status,403);
const qr1=await admin.request('/estudiantes/qr?id='+fixture.secondaryStudent),qr2=await admin.request('/estudiantes/qr?id='+fixture.secondaryStudent);assert.equal(qr1.status,200);assert.equal(qr2.data.token,qr1.data.token);assert.equal(qr2.data.qr.id,qr1.data.qr.id);
console.log('PASS: carga multipart Excel, resultado por fila, duplicados sin sobrescribir y recuperación del mismo QR.');
console.log('PASS: rol, sesión, CSRF, privacidad del padrón y retirada de gestión de cursos/niveles/grados.');
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Lima'}).format(new Date());const query=new URLSearchParams({anio_escolar_id:fixture.year,fecha_inicio:today,fecha_fin:today});
for(const [client,view]of [[admin,'general'],[aux,'detallado']]){
 const response=await client.request('/reportes?'+query);assert.equal(response.status,200);assert.equal(response.data.vista,view);
 for(const format of ['excel','pdf']){const url='/reportes/'+format+'?'+query+'&revision='+response.data.revision;const r=await fetch(base+url,{headers:{Cookie:client.cookie}});assert.equal(r.status,200);const bytes=new Uint8Array(await r.arrayBuffer());if(format==='pdf')assert.equal(new TextDecoder().decode(bytes.slice(0,8)),'%PDF-1.4');else assert.equal(new TextDecoder().decode(bytes.slice(0,2)),'PK');}
 assert.equal((await client.request('/reportes/pdf?'+query+'&revision=invalida')).status,409);
}
assert.equal((await teacher.request('/reportes?'+query)).status,200);
const detailedQuery=new URLSearchParams(query);detailedQuery.set('formato','detallado');detailedQuery.set('nivel_id',fixture.secondary);
const adminDetailed=await admin.request('/reportes?'+detailedQuery),auxDetailed=await aux.request('/reportes?'+query);
assert.equal(adminDetailed.status,200);assert.equal(adminDetailed.data.vista,'detallado');assert.deepEqual(adminDetailed.data.matrices,auxDetailed.data.matrices);assert.deepEqual(adminDetailed.data.resumen,auxDetailed.data.resumen);assert.equal(adminDetailed.data.revision,auxDetailed.data.revision);
for(const kind of ['pdf','excel']){const response=await fetch(base+'/reportes/'+kind+'?'+detailedQuery+'&revision='+adminDetailed.data.revision,{headers:{Cookie:admin.cookie}});assert.equal(response.status,200);const bytes=new Uint8Array(await response.arrayBuffer());if(kind==='pdf'){const text=new TextDecoder().decode(bytes);assert.ok(text.includes('INFORME DETALLADO DE ASISTENCIA'));assert.ok(text.includes('842 595'));}else assert.equal(new TextDecoder().decode(bytes.slice(0,2)),'PK');}
const generalRevision=(await admin.request('/reportes?'+query)).data.revision;
assert.equal((await admin.request('/reportes/pdf?'+detailedQuery+'&revision='+generalRevision)).status,409);
assert.equal((await admin.request('/reportes?'+query+'&formato=invalido')).status,422);
assert.equal((await aux.request('/reportes?'+query+'&formato=general')).status,403);
assert.equal((await teacher.request('/reportes?'+query+'&formato=detallado')).status,200);
console.log('PASS: administrador consulta y descarga el detallado existente, matrices equivalentes al auxiliar, general intacto y revisión vinculada al formato.');
const sessionId=admin.cookie.split('=')[1];assert.match(sessionId,/^[a-zA-Z0-9,-]{16,128}$/);const sessionFile=new URL('../../backend/storage/sessions/sess_'+sessionId,import.meta.url);
const before=await readFile(sessionFile,'utf8');assert.match(before,/last_activity\|i:\d+;/);await writeFile(sessionFile,before.replace(/last_activity\|i:\d+;/,'last_activity|i:'+(Math.floor(Date.now()/1000)-7200)+';'));
assert.equal((await admin.request('/auth/me')).status,200);
// A QR station is restricted in the server, and stays usable past the panel lifetime.
assert.equal((await aux.request('/auth/qr-station','POST',{},false)).status,419);
assert.equal((await aux.request('/auth/qr-station','POST',{})).status,200);
assert.equal((await aux.request('/estudiantes')).status,423);
assert.equal((await aux.request('/dashboard/auxiliar')).status,423);
assert.equal((await aux.request('/control-qr')).status,200);
const auxSession=new URL('../../backend/storage/sessions/sess_'+aux.cookie.split('=')[1],import.meta.url);
const auxStored=await readFile(auxSession,'utf8');
await writeFile(auxSession,auxStored.replace(/authenticated_at\|i:\d+;/,'authenticated_at|i:'+(Math.floor(Date.now()/1000)-36000)+';'));
assert.equal((await aux.request('/auth/me')).data.user.qr_locked,true);
assert.equal((await aux.request('/control-qr')).status,200);
assert.equal((await aux.request('/auth/qr-unlock','POST',{password:'wrong'})).status,422);
assert.equal((await aux.request('/estudiantes')).status,423);
assert.equal((await aux.request('/auth/qr-unlock','POST',{password:fixture.accounts.AUXILIAR.password})).status,200);
assert.equal((await aux.request('/estudiantes')).status,200);
assert.equal((await teacher.request('/auth/qr-station','POST',{})).status,403);
for(const route of ['/usuarios/pdf','/docentes/pdf','/estudiantes/pdf?id='+fixture.student]){
 const response=await fetch(base+route,{headers:{Cookie:admin.cookie}});assert.equal(response.status,200);assert.match(response.headers.get('content-type'),/application\/pdf/);
 assert.equal((await aux.request(route)).status,403);assert.equal((await teacher.request(route)).status,403);
}
const recovered=await admin.request('/usuarios/persona?tipo_documento=DNI&numero_documento=83000001');assert.equal(recovered.status,200);
const uid=recovered.data.persona.usuario_id,detail=await admin.request('/usuarios/recuperacion?id='+uid);
assert.equal((await aux.request('/usuarios/recuperacion?id='+uid)).status,403);
assert.equal((await admin.request('/usuarios/reactivar?id='+uid,'POST',{},false)).status,419);
assert.equal(detail.data.usuario.id,uid);
console.log('PASS: estación QR restringida, continuidad tras diez horas, contraseña y PDFs protegidos por rol.');
await aux.request('/auth/logout','POST');await teacher.request('/auth/logout','POST');
assert.equal((await admin.request('/auth/logout','POST')).status,200);assert.equal((await admin.request('/auth/me')).status,401);
console.log('PASS: reportes por rol, descargas Excel/PDF, revisión de exportación, sesión tras dos horas de inactividad y logout manual.');
