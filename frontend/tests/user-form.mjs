import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

// Ejecuta el formulario real con un DOM mínimo: no usa cuentas ni datos reales.
const source=(await readFile(new URL('../src/pages/usuarios/UserForm.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'').replace('export function openUserForm','function openUserForm').replace('export default openUserForm;','');
function node(){return {value:'',textContent:'',innerHTML:'',tagName:'INPUT',disabled:false,readOnly:false,classList:{toggle(){}},addEventListener(type,fn){this[type]=fn;},focus(){}};}
function setup(){
 const elements=Object.fromEntries(['nombres','apellidos','tipo_documento','numero_documento','genero','correo','telefono','username','rol_id','password','password_confirmation','tutor_year','tutor_level','tutor_section'].map(k=>[k,node()]));
 elements.genero.tagName=elements.rol_id.tagName='SELECT';
 const nodes=new Map();const get=key=>{if(!nodes.has(key))nodes.set(key,node());return nodes.get(key);};
 const form={elements,isConnected:true,querySelector:get,querySelectorAll:()=>[]};
 const target=get('#person-result');target.querySelector=get;
 const modal={body:{querySelector:key=>key==='form'?form:get(key)},busy(){},close(){form.isConnected=false;}};
 let lookup=async()=>({persona:null}),sent=null;
 const context=vm.createContext({TextEncoder,Array,Object,String,Number,createModal:()=>modal,sexOptions:()=>'',esc:v=>v??'',esTextoNoVacio:v=>!!v.trim(),esDniValido:v=>/^\d{8}$/.test(v),academicService:{catalog:()=>new Promise(()=>{})},userService:{person:(...a)=>lookup(...a),create:async data=>{sent=data;throw new Error('Validación del servidor');}}});
 vm.runInContext(source+';openUserForm({},[{id:1,nombre:"AUXILIAR"}],null,false,()=>{});',context);
 return {form,e:elements,get,lookup:fn=>{lookup=fn;},sent:()=>sent,search:()=>get('#lookup-person').click({currentTarget:get('#lookup-person')})};
}
for(const order of ['name-first','document-first']){
 const t=setup();t.e.tipo_documento.value='DNI';t.e.tipo_documento.oninput();
 if(order==='name-first')t.e.nombres.value='Ana';
 for(const digit of '81234567'){t.e.numero_documento.value+=digit;t.e.numero_documento.oninput();}
 if(order==='document-first')t.e.nombres.value='Ana';
 t.e.apellidos.value='Prueba';t.e.correo.value='ana@example.test';
 await t.search();assert.equal(t.e.nombres.value,'Ana');assert.equal(t.e.correo.value,'ana@example.test');
 t.e.username.value='ana';t.e.rol_id.value='1';t.e.password.value=t.e.password_confirmation.value='Abc123';
 await t.form.onsubmit({preventDefault(){}});
 assert.equal(t.sent().persona.nombres,'Ana');assert.equal(t.sent().persona.numero_documento,'81234567');assert.equal(t.sent().persona.correo,'ana@example.test');
 assert.equal(t.e.nombres.value,'Ana','Error del servidor conserva los datos personales');
 assert.equal(t.e.password.value,'Abc123','Error de validación conserva la contraseña dentro del formulario abierto');
}
const stale=setup();stale.e.tipo_documento.value='DNI';stale.e.numero_documento.value='81234567';
let resolve;stale.lookup(()=>new Promise(r=>{resolve=r;}));const searching=stale.search();
stale.e.numero_documento.value='89999999';stale.e.numero_documento.oninput();resolve({persona:{nombres:'Antigua',apellidos:'Persona'}});await searching;
assert.ok(!stale.get('#person-result').innerHTML.includes('Antigua'),'Se descarta respuesta obsoleta');
const reuse=setup();reuse.e.tipo_documento.value='DNI';reuse.e.numero_documento.value='81234567';reuse.e.nombres.value='Borrador';
reuse.lookup(async()=>({persona:{nombres:'Existente',apellidos:'Persona',tipo_documento:'DNI',numero_documento:'81234567',genero:'Femenino'}}));await reuse.search();reuse.get('#select-person').click();assert.equal(reuse.e.nombres.value,'Existente');assert.equal(reuse.e.nombres.readOnly,true);
reuse.e.numero_documento.value='89999999';reuse.e.numero_documento.oninput();assert.equal(reuse.e.nombres.value,'Borrador');assert.equal(reuse.e.nombres.readOnly,false);
console.log('PASS: orden de escritura, búsqueda vacía, respuesta tardía, reutilización, error del servidor y payload sin pérdida de datos.');
