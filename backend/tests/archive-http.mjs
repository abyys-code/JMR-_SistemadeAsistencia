import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
const f=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));
assert.match(f.database,/^sigae_test_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8001/api';
class Client {
 cookie='';token='';
 async request(path,method='GET',body,csrf=true){const r=await fetch(base+path,{method,headers:{Cookie:this.cookie,'Content-Type':'application/json',...(csrf?{'X-CSRF-Token':this.token}:{})},body:body?JSON.stringify(body):undefined});const cookie=r.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return {status:r.status,...await r.json()};}
 async login(account){this.token=(await this.request('/auth/csrf')).data.csrfToken;const r=await this.request('/auth/login','POST',account);assert.equal(r.status,200);this.token=r.data.csrfToken;}
}
const admin=new Client(),teacher=new Client(),aux=new Client();
await admin.login(f.accounts.ADMINISTRADOR);await teacher.login(f.accounts.DOCENTE);await aux.login(f.accounts.AUXILIAR);
for(const client of [teacher,aux])for(const path of ['/estudiantes/eliminar?id=1','/usuarios/eliminar?id=1','/docentes/eliminar?id=1'])assert.equal((await client.request(path,'POST',{})).status,403);
const suffix=randomBytes(4).toString('hex');
const input={estudiante:{nombres:'Archivo',apellidos:'Prueba '+suffix,tipo_documento:'CE',numero_documento:'00Ab-'+suffix,codigo_estudiante:'NO-USAR',telefono:'987654321'},apoderado:{nombres:'Apoderado',apellidos:'Prueba '+suffix,tipo_documento:'CE',numero_documento:'A-'+suffix,telefono:'987654321',parentesco:'Madre',es_principal:true},matricula:{anio_escolar_id:f.catalog.year,nivel_id:f.catalog.level,grado_id:f.catalog.grade,seccion_id:f.catalog.section}};
for(const phone of ['12345678','1234567890','98765A321'])assert.equal((await admin.request('/estudiantes','POST',{...input,estudiante:{...input.estudiante,telefono:phone}})).status,422);
const created=await admin.request('/estudiantes','POST',input);assert.equal(created.status,201);assert.equal(created.data.estudiante.codigo_estudiante,input.estudiante.numero_documento);
const id=created.data.estudiante.id;
assert.equal((await admin.request('/estudiantes','POST',input)).status,409);
assert.equal((await admin.request(`/estudiantes/eliminar?id=${id}`,'POST',{revision:created.data.revision},false)).status,419);
const edited=await admin.request(`/estudiantes?id=${id}`,'PUT',{...input,matricula:undefined,revision:created.data.revision,estudiante:{...input.estudiante,numero_documento:'00Cd-'+suffix}});assert.equal(edited.status,200);assert.equal(edited.data.estudiante.codigo_estudiante,'00Cd-'+suffix);
assert.equal((await admin.request(`/estudiantes/eliminar?id=${id}`,'POST',{revision:created.data.revision})).status,409);
assert.equal((await admin.request(`/estudiantes/eliminar?id=${id}`,'POST',{revision:edited.data.revision})).status,200);
for(const client of [admin,aux]){assert.equal((await client.request(`/estudiantes/detalle?id=${id}`)).status,404);assert.equal((await client.request('/estudiantes?q='+suffix)).data.total,0);assert.equal((await client.request(`/estudiantes/qr?id=${id}`)).status,404);}
assert.equal((await admin.request(`/estudiantes?id=${id}`,'PUT',{...input,matricula:undefined,revision:edited.data.revision})).status,404);
assert.equal((await admin.request(`/estudiantes/desactivar?id=${id}`,'POST',{revision:edited.data.revision})).status,404);
// An actual issued QR and an authorized attendance payload must also stop working.
const qrStudent=f.qr.students.Browser.id;
const qrDetail=await admin.request(`/estudiantes/detalle?id=${qrStudent}`);assert.equal(qrDetail.status,200);
assert.equal((await admin.request(`/estudiantes/eliminar?id=${qrStudent}`,'POST',{revision:qrDetail.data.revision})).status,200);
assert.equal((await aux.request('/control-qr','POST',{token:f.qr.tokens.Browser})).status,409);
const enrollment=f.attendance.students[3];
const attendanceList=await teacher.request('/asistencias?'+new URLSearchParams(f.attendance.context));assert.equal(attendanceList.status,200);
const previous=attendanceList.data.items.find(row=>Number(row.matricula_id)===Number(enrollment.matricula));assert.ok(previous);
const enrollmentDetail=await admin.request(`/estudiantes/detalle?id=${enrollment.id}`);assert.equal(enrollmentDetail.status,200);
assert.equal((await admin.request(`/estudiantes/eliminar?id=${enrollment.id}`,'POST',{revision:enrollmentDetail.data.revision})).status,200);
assert.equal((await teacher.request('/asistencias','POST',{...f.attendance.context,registros:[{matricula_id:enrollment.matricula,estado:'PRESENTE',revision:previous.revision}]})).status,409);
const roles=(await admin.request('/usuarios/roles')).data.roles;const role=roles.find(r=>r.nombre.toUpperCase()==='DOCENTE').id;
const password=randomBytes(18).toString('hex');const account={username:'archive_'+suffix,password};
const user=await admin.request('/docentes','POST',{...account,password_confirmation:password,rol_id:role,persona:{nombres:'Docente',apellidos:'Temporal',tipo_documento:'CE',numero_documento:'U-'+suffix}});assert.equal(user.status,201);const uid=user.data.usuario.id;
const session=new Client();await session.login(account);
assert.equal((await admin.request(`/docentes/eliminar?id=${uid}`,'POST',{revision:user.data.revision})).status,200);
assert.equal((await session.request('/auth/me')).status,401);
for(const path of [`/usuarios/detalle?id=${uid}`,`/docentes/detalle?id=${uid}`])assert.equal((await admin.request(path)).status,404);
for(const path of ['/usuarios','/docentes'])assert.equal((await admin.request(path+'?q='+account.username)).data.total,0);
assert.equal((await admin.request(`/usuarios/estado?id=${uid}`,'POST',{estado:true,revision:user.data.revision})).status,404);
assert.equal((await session.request('/asistencias/catalogos')).status,401);
assert.equal((await session.request('/asistencias','POST',{registros:[]})).status,401);
session.token=(await session.request('/auth/csrf')).data.csrfToken;
assert.equal((await session.request('/auth/login','POST',account)).status,401); // Valid CSRF: rejection is account access, not token expiry.
for(const path of ['/usuarios/persona','/apoderados/buscar']) {
  const denied=await admin.request(path+'?'+new URLSearchParams({tipo_documento:'CE',numero_documento:'U-'+suffix}));
  assert.equal(denied.status,409);assert.equal(denied.data,undefined);
}

for(const client of [admin,teacher,aux])assert.equal((await client.request('/auth/logout','POST',{})).status,200);
console.log('PASS: archivo HTTP estudiantes/docentes, permisos, CSRF, revisión, ocultación de detalle/búsqueda/QR, rechazo de reactivación, revocación de sesión, teléfonos y código automático con formato conservado.');
