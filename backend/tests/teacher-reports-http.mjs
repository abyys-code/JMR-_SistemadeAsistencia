import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const fixture=JSON.parse(await readFile(new URL('../../.temp/system-updates.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_updates_/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8005/api';
async function client(account){
 let cookie='',token='';
 const request=async(path,method='GET',body)=>{const r=await fetch(base+path,{method,headers:{Cookie:cookie,'Content-Type':'application/json','X-CSRF-Token':token},body:body?JSON.stringify(body):undefined});cookie=r.headers.get('set-cookie')?.split(';')[0]||cookie;return r;};
 token=(await (await request('/auth/csrf')).json()).data.csrfToken;
 const r=await request('/auth/login','POST',account);assert.equal(r.status,200);token=(await r.json()).data.csrfToken;return request;
}
const admin=await client(fixture.accounts.ADMINISTRADOR),aux=await client(fixture.accounts.AUXILIAR);
const teacher=await client({username:'history18_A'+fixture.historySuffix,password:'test-only'}),none=await client({username:'history18_NONE'+fixture.historySuffix,password:'test-only'});
const dates=(await (await teacher('/asistencias/catalogos')).json()).data;
const today=dates.fecha_actual,d=new Date(today+'T12:00:00');d.setDate(d.getDate()-1);
const yesterday=d.toISOString().slice(0,10),query=new URLSearchParams({tipo:'rango',fecha_inicio:yesterday,fecha_fin:today});
for(const [name,c]of[['teacher',teacher],['aux',aux],['admin',admin]]){
 const q=new URLSearchParams(query);if(name!=='admin')q.set('formato','detallado');
 const response=await c('/reportes?'+q);assert.equal(response.status,200);const report=(await response.json()).data;
 assert.ok(report.items.length);if(name==='teacher')assert.equal(report.items.length,1);
 q.set('revision',report.revision);
 for(const ext of ['excel','pdf']){const r=await c('/reportes/'+ext+'?'+q);assert.equal(r.status,200);const bytes=Buffer.from(await r.arrayBuffer());assert.ok(bytes.subarray(0,4).toString().startsWith(ext==='pdf'?'%PDF':'PK'));}
 for(const ext of ['excel','pdf']){q.set('revision','invalid');assert.equal((await c('/reportes/'+ext+'?'+q)).status,409);}
 assert.equal((await c('/reportes?'+new URLSearchParams({...Object.fromEntries(query),tipo:'bimestral'}))).status,422);
 console.log('PASS: HTTP '+name+' report, Excel/PDF, stale revision and bimestral rejection');
}
assert.equal((await teacher('/reportes?'+query+'&seccion_id=999999')).status,403);
assert.equal((await teacher('/reportes/pdf?'+query+'&formato=general')).status,403);
assert.equal((await teacher('/reportes/excel?'+query+'&estado=FALTA')).status,403);
const historical=(await (await teacher('/reportes?'+query)).json()).data.items[0];
assert.equal((await teacher('/estudiantes/detalle?id='+historical.estudiante_id)).status,403);
assert.equal((await teacher('/estudiantes/pdf?id='+historical.estudiante_id)).status,403);
assert.equal((await teacher('/estudiantes','POST',{})).status,403);
assert.equal((await teacher('/estudiantes/importar','POST',{})).status,403);
assert.equal((await teacher('/estudiantes/qr?id='+historical.estudiante_id)).status,403);
assert.equal((await teacher('/estudiantes/qr/generar?id='+historical.estudiante_id,'POST',{})).status,403);
const empty=(await (await none('/reportes?'+query)).json()).data;assert.equal(empty.items.length,0);
console.log('PASS: HTTP direct authorization, no tutor, historical detail, QR, PDF and writes denied');
const original=await client(fixture.accounts.DOCENTE);
const cat=(await (await original('/asistencias/catalogos')).json()).data;
let student;
for(const s of cat.secciones){const r=await original('/asistencias?'+new URLSearchParams({fecha:today,seccion_id:s.id}));if(r.status===200){student=(await r.json()).data.items.find(r=>r.estudiante_estado==='ACTIVO');if(student)break;}}
assert.ok(student);
const r=await original('/estudiantes/detalle?id='+student.estudiante_id);assert.equal(r.status,200);
const detail=(await r.json()).data;assert.ok(detail.estudiante.numero_documento);assert.ok(Array.isArray(detail.apoderados));assert.equal('revision'in detail,false);assert.equal('codigos_qr'in detail,false);
console.log('PASS: HTTP current teacher full authorized personal/guardian detail without QR');
