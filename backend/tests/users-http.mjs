import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
const fixture=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));
assert.match(fixture.database,/^sigae_test_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL || 'http://127.0.0.1:8001/api';
class Client {
  cookie='';token='';
  async request(path,method='GET',body,csrf=true){
    const headers={Accept:'application/json',Cookie:this.cookie};if(body)headers['Content-Type']='application/json';if(csrf && method!=='GET')headers['X-CSRF-Token']=this.token;
    const response=await fetch(base+path,{method,headers,body:body ? JSON.stringify(body) : undefined});
    const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];
    return {status:response.status,...await response.json()};
  }
  async login(account){this.token=(await this.request('/auth/csrf')).data.csrfToken;const result=await this.request('/auth/login','POST',account);assert.equal(result.status,200);this.token=result.data.csrfToken;return result;}
}
const anonymous=new Client();assert.equal((await anonymous.request('/usuarios')).status,401);assert.equal((await anonymous.request('/docentes')).status,401);
const admin=new Client(),auxiliary=new Client(),teacher=new Client();await admin.login(fixture.accounts.ADMINISTRADOR);await auxiliary.login(fixture.accounts.AUXILIAR);await teacher.login(fixture.accounts.DOCENTE);
// Cookie jars represent independent browser profiles/devices.
assert.equal(new Set([admin.cookie,auxiliary.cookie,teacher.cookie]).size,3);
assert.equal(new Set([admin.token,auxiliary.token,teacher.token]).size,3);
const identities=await Promise.all([admin,auxiliary,teacher].map(client=>client.request('/auth/me')));
for(const [index,role] of ['ADMINISTRADOR','AUXILIAR','DOCENTE'].entries()){
  assert.equal(identities[index].status,200);
  assert.equal(identities[index].data.user.id,fixture.accounts[role].id);
  assert.equal(identities[index].data.user.rol,role);
}
const forgedCsrf=await fetch(base+'/auth/logout',{method:'POST',headers:{Cookie:teacher.cookie,'X-CSRF-Token':admin.token}});
assert.equal(forgedCsrf.status,419);
for(const client of [auxiliary,teacher])for(const path of ['/usuarios','/docentes','/usuarios/roles','/usuarios/persona?tipo_documento=PRUEBA&numero_documento=XX'])assert.equal((await client.request(path)).status,403);
for(const client of [auxiliary,teacher]){assert.equal((await client.request('/usuarios','POST',{})).status,403);assert.equal((await client.request('/docentes','POST',{})).status,403);}
assert.equal((await admin.request('/usuarios','POST',{},false)).status,419);
const {data:catalog}=await admin.request('/usuarios/roles');const roles=Object.fromEntries(catalog.roles.map(r=>[r.nombre.toUpperCase(),r.id]));
const suffix=randomBytes(4).toString('hex'),password=randomBytes(18).toString('hex');
const data={persona:{nombres:'Prueba HTTP',apellidos:'Cuenta ficticia',tipo_documento:'PRUEBA',numero_documento:'HTTP-U-'+suffix},username:'http_'+suffix,rol_id:roles.DOCENTE,password,password_confirmation:password};
const created=await admin.request('/docentes','POST',data);assert.equal(created.status,201);const id=created.data.usuario.id;
assert.equal(Object.hasOwn(created.data.usuario,'password_hash'),false);assert.equal(JSON.stringify(created.data).includes(password),false);
assert.equal((await admin.request('/usuarios','POST',data)).status,409);
assert.equal((await admin.request(`/docentes?q=${data.username}`)).data.total,1);
const detail=await admin.request(`/docentes/detalle?id=${id}`);assert.equal(detail.status,200);
const accountSession=new Client();await accountSession.login({username:data.username,password});
const changed={...data,revision:detail.data.revision,persona:{...data.persona,nombres:'Cuenta editada'}};delete changed.password;delete changed.password_confirmation;
const updated=await admin.request(`/docentes?id=${id}`,'PUT',changed);assert.equal(updated.status,200);assert.equal(updated.data.usuario.nombres,'Cuenta editada');
assert.equal((await accountSession.request('/auth/me')).status,200);
assert.equal((await admin.request(`/docentes?id=${id}`,'PUT',changed)).status,409);
const newPassword=randomBytes(18).toString('hex');const reset={...changed,revision:updated.data.revision,password:newPassword,password_confirmation:newPassword};
const resetResult=await admin.request(`/usuarios?id=${id}`,'PUT',reset);assert.equal(resetResult.status,200);
assert.equal((await accountSession.request('/auth/me')).status,401);
await accountSession.login({username:data.username,password:newPassword});
const inactive=await admin.request(`/docentes/estado?id=${id}`,'POST',{estado:false,revision:resetResult.data.revision});assert.equal(inactive.status,200);
assert.equal((await accountSession.request('/auth/me')).status,401);
assert.equal((await admin.request(`/docentes/detalle?id=${id}`)).data.usuario.estado,0);
const active=await admin.request(`/docentes/estado?id=${id}`,'POST',{estado:true,revision:inactive.data.revision});assert.equal(active.status,200);
await accountSession.login({username:data.username,password:newPassword});
const roleChanged=await admin.request(`/usuarios?id=${id}`,'PUT',{...changed,rol_id:roles.AUXILIAR,revision:active.data.revision});assert.equal(roleChanged.status,200);
assert.equal((await accountSession.request('/auth/me')).status,401);
assert.equal((await admin.request(`/docentes/detalle?id=${id}`)).status,404);
assert.equal((await admin.request(`/docentes/detalle?id=${fixture.accounts.ADMINISTRADOR.id}`)).status,404);
const self=await admin.request(`/usuarios/detalle?id=${fixture.accounts.ADMINISTRADOR.id}`);
assert.equal((await admin.request(`/usuarios/estado?id=${fixture.accounts.ADMINISTRADOR.id}`,'POST',{estado:false,revision:self.data.revision})).status,409);
assert.equal((await admin.request('/usuarios?q=no-existe-'+suffix)).data.total,0);
// The generic users route also creates non-teacher accounts with the same model.
const other={...data,username:'aux_'+suffix,rol_id:roles.AUXILIAR,persona:{...data.persona,numero_documento:'HTTP-A-'+suffix}};
const otherCreated=await admin.request('/usuarios','POST',other);assert.equal(otherCreated.status,201);
const otherEdit={...other,revision:otherCreated.data.revision,persona:{...other.persona,apellidos:'Auxiliar editado'}};delete otherEdit.password;delete otherEdit.password_confirmation;
const otherUpdated=await admin.request(`/usuarios?id=${otherCreated.data.usuario.id}`,'PUT',otherEdit);assert.equal(otherUpdated.status,200);
assert.equal((await admin.request(`/usuarios/estado?id=${otherCreated.data.usuario.id}`,'POST',{estado:false,revision:otherUpdated.data.revision})).status,200);
const oldTeacherCookie=teacher.cookie;
assert.equal((await teacher.request('/auth/logout','POST',{})).status,200);
assert.equal((await teacher.request('/auth/me')).status,401);
const replay=await fetch(base+'/auth/me',{headers:{Cookie:oldTeacherCookie}});
assert.equal(replay.status,401);
for(const [client,role] of [[admin,'ADMINISTRADOR'],[auxiliary,'AUXILIAR']]){
  const identity=await client.request('/auth/me');
  assert.equal(identity.status,200);
  assert.equal(identity.data.user.id,fixture.accounts[role].id);
  assert.equal((await client.request('/auth/logout','POST',{})).status,200);
}
console.log('PASS: sesiones independientes, identidades simultáneas, CSRF aislado, logout sin interferencia y cookie anterior revocada.');
console.log('PASS: API usuarios/docentes: 401/403, CSRF, alta 201, detalle, filtros, duplicados 409, edición persistida, revisión antigua, contraseña segura, revocación de sesiones tras contraseña/rol/desactivación, reactivación, protección de propia cuenta, estado vacío, cuenta auxiliar y logout. Solo base aislada.');
