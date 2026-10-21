import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const f=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));assert.match(f.database,/^sigae_test_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8001/api';
class Client{
  cookie='';token='';
  async request(path,method='GET',body,csrf=true){const headers={Accept:'application/json',Cookie:this.cookie};if(body)headers['Content-Type']='application/json';if(csrf&&method!=='GET')headers['X-CSRF-Token']=this.token;const r=await fetch(base+path,{method,headers,body:body?JSON.stringify(body):undefined});const cookie=r.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return {status:r.status,...await r.json()};}
  async login(account){this.token=(await this.request('/auth/csrf')).data.csrfToken;const r=await this.request('/auth/login','POST',account);assert.equal(r.status,200);this.token=r.data.csrfToken;}
}
const anon=new Client();assert.equal((await anon.request('/asistencias/catalogos')).status,401);assert.equal((await anon.request('/asistencias')).status,401);
const teacher=new Client(),aux=new Client(),admin=new Client();await teacher.login(f.accounts.DOCENTE);await aux.login(f.accounts.AUXILIAR);await admin.login(f.accounts.ADMINISTRADOR);
for(const client of [teacher,aux,admin])assert.equal((await client.request('/asistencias/catalogos')).status,200);
assert.equal((await teacher.request('/asistencias','POST',{},false)).status,419);assert.equal((await admin.request('/asistencias','POST',{})).status,403);
const ctx=f.attendance.context,query=c=>'/asistencias?'+new URLSearchParams(c);const row=(list,id)=>list.data.items.find(r=>Number(r.matricula_id)===Number(id));
let list=await teacher.request(query(ctx));assert.equal(list.status,200);const mid=f.attendance.students[2].matricula;
let body={...ctx,registros:[{matricula_id:mid,estado:'PRESENTE',revision:null}]};assert.equal((await teacher.request('/asistencias','POST',body)).status,200);assert.equal((await teacher.request('/asistencias','POST',body)).status,409);
list=await teacher.request(query(ctx));body.registros[0]={...body.registros[0],estado:'FALTA',revision:row(list,mid).revision};assert.equal((await teacher.request('/asistencias','POST',body)).status,200);assert.equal((await teacher.request('/asistencias','POST',body)).status,409);
const auxList=await aux.request(query(ctx));const justification={...ctx,registros:[{matricula_id:mid,estado:'JUSTIFICADO',revision:row(auxList,mid).revision,motivo:'Justificación HTTP en base aislada'}]};assert.equal((await aux.request('/asistencias','POST',justification)).status,200);
assert.equal(row(await admin.request(query(ctx)),mid).estado,'JUSTIFICADO');
assert.equal((await teacher.request(query({...ctx,seccion_id:f.attendance.foreignSection}))).status,403);
assert.equal((await teacher.request('/asistencias','POST',{...ctx,fecha:f.attendance.off,registros:[{matricula_id:mid,estado:'PRESENTE',revision:null}]})).status,403);
assert.equal((await teacher.request('/asistencias','POST',{...ctx,seccion_id:f.attendance.secondary.section,registros:[{matricula_id:f.attendance.secondaryStudent.matricula,estado:'FALTA',revision:null}]})).status,403);
const virtualCtx={...ctx,seccion_id:f.attendance.secondary.section,fecha:f.attendance.virtual};const virtualList=await teacher.request(query(virtualCtx));assert.equal(virtualList.status,200);const virtualRow=row(virtualList,f.attendance.secondaryStudent.matricula);
assert.equal((await teacher.request('/asistencias','POST',{...virtualCtx,registros:[{matricula_id:virtualRow.matricula_id,estado:'TARDANZA',revision:virtualRow.revision}]})).status,200);
assert.equal((await teacher.request('/auth/logout','POST')).status,200);assert.equal((await teacher.request(query(ctx))).status,401);await teacher.login(f.accounts.DOCENTE);assert.equal(row(await teacher.request(query(ctx)),mid).estado,'JUSTIFICADO');
for(const path of ['/dashboard/docente','/asistencias/catalogos'])assert.equal((await teacher.request(path)).status,200);for(const path of ['/estudiantes','/usuarios','/academico/catalogos'])assert.equal((await admin.request(path)).status,200);
console.log('PASS: HTTP asistencia: sesión, CSRF, roles, Primaria, duplicados, correcciones, justificación, sección ajena, sin clases, Secundaria virtual, bloqueo presencial docente y persistencia tras logout/login.');
