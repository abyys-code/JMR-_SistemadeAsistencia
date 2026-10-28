import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
const fixture=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8001/api';
class Client{
  cookie='';token='';
  async request(path,method='GET',body,csrf=true){const headers={Accept:'application/json',Cookie:this.cookie};if(body)headers['Content-Type']='application/json';if(csrf&&method!=='GET')headers['X-CSRF-Token']=this.token;const r=await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined});const cookie=r.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return {status:r.status,...await r.json()};}
  async login(account){this.token=(await this.request('/auth/csrf')).data.csrfToken;const r=await this.request('/auth/login','POST',account);assert.equal(r.status,200);this.token=r.data.csrfToken;}
}
const anon=new Client();assert.equal((await anon.request('/academico/catalogos')).status,401);
const admin=new Client(),aux=new Client(),teacher=new Client();await admin.login(fixture.accounts.ADMINISTRADOR);await aux.login(fixture.accounts.AUXILIAR);await teacher.login(fixture.accounts.DOCENTE);
const resources=['niveles','grados','secciones','anios_escolares','cursos','asignaciones_docentes','calendario_escolar','configuracion_horarios'];
for(const resource of resources){assert.equal((await admin.request('/academico/'+resource)).status,200);for(const client of [aux,teacher]){assert.equal((await client.request('/academico/'+resource)).status,403);assert.equal((await client.request('/academico/'+resource,'POST',{})).status,403);assert.equal((await client.request('/academico/'+resource+'?id=1','PUT',{})).status,403);}assert.equal((await admin.request('/academico/'+resource,'POST',{},false)).status,419);}
console.log('PASS: ocho recursos validan sesión, rol administrador y CSRF en HTTP.');
const c=fixture.catalog,a=fixture.academic,suffix=randomBytes(3).toString('hex');
const course=await admin.request('/academico/cursos','POST',{nombre:'Curso HTTP '+suffix,nivel_id:a.level});assert.equal(course.status,201);
const input={usuario_id:fixture.accounts.DOCENTE.id,curso_id:course.data.id,seccion_id:a.section,anio_escolar_id:c.year};
const assignment=await admin.request('/academico/asignaciones_docentes','POST',input);assert.equal(assignment.status,201);assert.equal((await admin.request('/academico/asignaciones_docentes','POST',input)).status,409);
assert.equal((await admin.request('/academico/asignaciones_docentes/finalizar?id='+assignment.data.id,'POST',{revision:assignment.data.revision})).status,200);
assert.equal((await admin.request('/academico/asignaciones_docentes/detalle?id='+assignment.data.id)).data.finalizado_en!==null,true);
console.log('PASS: asignación, duplicado, finalización y consulta persistente por HTTP.');
const date=new Date().getFullYear()+'-07-18';
const calendar={anio_escolar_id:c.year,fecha:date,modalidad:'PRESENCIAL',descripcion:'Prueba HTTP'};
const day=await admin.request('/academico/calendario_escolar','POST',calendar);assert.equal(day.status,201);assert.equal((await admin.request('/academico/calendario_escolar','POST',calendar)).status,409);
const edit=await admin.request('/academico/calendario_escolar?id='+day.data.id,'PUT',{...calendar,modalidad:'SIN_CLASES',revision:day.data.revision});assert.equal(edit.status,200);
const rule=await admin.request(`/academico/jornada?fecha=${date}&nivel_id=${a.level}`);assert.equal(rule.status,200);assert.equal(rule.data.registro_manual,false);assert.equal(rule.data.cierre_automatico_configurado,false);
const schedule={anio_escolar_id:c.year,nivel_id:a.level,fecha_inicio:date,fecha_fin:date,hora_entrada:'06:30',hora_limite_tolerancia:'07:00',hora_cierre_asistencia:'09:30'};
const saved=await admin.request('/academico/configuracion_horarios','POST',schedule);assert.equal(saved.status,201);assert.equal((await admin.request('/academico/configuracion_horarios','POST',schedule)).status,409);
assert.equal((await admin.request('/academico/configuracion_horarios?id='+saved.data.id,'PUT',{...schedule,hora_entrada:'06:40',revision:saved.data.revision})).status,200);
assert.equal((await admin.request('/academico/jornada?fecha=incorrecta&nivel_id=1')).status,422);
console.log('PASS: jornadas, cambios de modalidad, sin clases, horarios y validaciones HTTP.');
const generationPath='/academico/calendario_escolar/generar';
assert.equal((await anon.request(generationPath,'POST',{})).status,401);
for(const client of [aux,teacher])assert.equal((await client.request(generationPath,'POST',{})).status,403);
assert.equal((await admin.request(generationPath,'POST',{},false)).status,419);
assert.equal((await admin.request(generationPath,'POST',{})).status,422);
const newYear=await admin.request('/academico/anios_escolares','POST',{anio:2050,fecha_inicio:'2050-03-01',fecha_fin:'2050-03-07',estado:1});
assert.equal(newYear.status,201);
const period={anio_escolar_id:newYear.data.id};
assert.equal((await admin.request(generationPath,'POST',{...period,fecha_inicio:'2050-03-05',fecha_fin:'2050-03-01'})).status,422);
const generated=await admin.request(generationPath,'POST',period);assert.equal(generated.status,200);assert.equal(generated.data.creados,7);
const generatedDays=await admin.request('/academico/calendario_escolar?anio_escolar_id='+period.anio_escolar_id);
assert.equal(generatedDays.data.items.length,7);
for(const day of generatedDays.data.items){const dow=new Date(day.fecha+'T12:00:00Z').getUTCDay();assert.equal(day.modalidad,[0,6].includes(dow)?'SIN_CLASES':'PRESENCIAL');}
const manual=generatedDays.data.items[0];
assert.equal((await admin.request('/academico/calendario_escolar?id='+manual.id,'PUT',{...manual,modalidad:'VIRTUAL',descripcion:'Cambio manual HTTP'})).status,200);
const repeated=await admin.request(generationPath,'POST',period);assert.equal(repeated.status,200);assert.equal(repeated.data.creados,0);assert.equal(repeated.data.conservados,7);
const preserved=await admin.request('/academico/calendario_escolar/detalle?id='+manual.id);assert.equal(preserved.data.modalidad,'VIRTUAL');assert.equal(preserved.data.descripcion,'Cambio manual HTTP');
console.log('PASS: generación HTTP valida sesión, rol, CSRF, rango, valores predeterminados, repetición y conservación de ediciones.');
assert.equal((await teacher.request('/dashboard/docente')).status,200);assert.equal((await aux.request('/estudiantes')).status,200);assert.equal((await admin.request('/usuarios')).status,200);assert.equal((await admin.request('/auth/me')).status,200);
assert.equal((await admin.request('/auth/logout','POST')).status,200);assert.equal((await admin.request('/academico/catalogos')).status,401);
console.log('PASS: regresión de dashboards, estudiantes, usuarios, persistencia y logout.');
