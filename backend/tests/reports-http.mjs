import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const f=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));assert.match(f.database,/^sigae_test_[a-z0-9_]+$/);
const base=process.env.SIGAE_TEST_URL||'http://127.0.0.1:8001/api';
class Client{
  cookie='';token='';
  async request(path,body){const response=await fetch(base+path,{method:body?'POST':'GET',headers:{Cookie:this.cookie,'Content-Type':'application/json',...(body?{'X-CSRF-Token':this.token}:{})},body:body?JSON.stringify(body):undefined});const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return response;}
  async login(role){this.token=(await(await this.request('/auth/csrf')).json()).data.csrfToken;const r=await this.request('/auth/login',f.accounts[role]);assert.equal(r.status,200);this.token=(await r.json()).data.csrfToken;}
}
const params=new URLSearchParams({anio_escolar_id:f.attendance.context.anio_escolar_id,fecha_inicio:f.attendance.virtual,fecha_fin:f.attendance.context.fecha,tipo:'rango'});
const paths=['/reportes/catalogos','/reportes/estudiantes?'+params,'/reportes?'+params,'/reportes/excel?'+params];
const anonymous=new Client();for(const path of paths)assert.equal((await anonymous.request(path)).status,401);
const teacher=new Client();await teacher.login('DOCENTE');for(const path of paths)assert.equal((await teacher.request(path)).status,403);
for(const role of ['ADMINISTRADOR','AUXILIAR']){const c=new Client();await c.login(role);assert.equal((await c.request(paths[0])).status,200);const response=await c.request('/reportes?'+params);assert.equal(response.status,200);const report=(await response.json()).data;assert.ok(report.items.length);assert.equal((await c.request('/reportes/excel?'+params+'&revision=incorrecta')).status,409);const exportResponse=await c.request('/reportes/excel?'+params+'&revision='+report.revision);assert.equal(exportResponse.status,200);assert.match(exportResponse.headers.get('content-type'),/spreadsheetml.sheet/);const bytes=Buffer.from(await exportResponse.arrayBuffer());assert.equal(bytes.subarray(0,2).toString(),'PK');await writeFile(new URL('../../.temp/report-tests/http-'+role+'.xlsx',import.meta.url),bytes);await c.request('/auth/logout',{});assert.equal((await c.request('/reportes?'+params)).status,401);}
console.log('PASS: reportes HTTP, roles, sesión, versión y XLSX binario de ambos perfiles');
