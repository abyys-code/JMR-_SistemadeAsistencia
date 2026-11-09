import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {jsPDF} from '../node_modules/jspdf/dist/jspdf.es.min.js';
import QRCode from '../node_modules/qrcode/lib/index.js';
const source=await readFile(new URL('../src/utils/qrDocument.js',import.meta.url),'utf8');
const mod=await import('data:text/javascript;base64,'+Buffer.from(source.replace(/^import .*;$/gm,'')).toString('base64'));
const fonts=await Promise.all(['Regular','Bold'].map(async style=>(await readFile(new URL(`../src/assets/fonts/Carlito-${style}.ttf`,import.meta.url))).toString('base64')));
const png=await QRCode.toBuffer('SIGAE-FICTICIO-PRUEBA-QR',{errorCorrectionLevel:'M',margin:4,scale:10});
const item={anio:2026,nivel:'Primaria',grado:'1er Grado',seccion:'A',name:'Muñoz Pérez, María José ÁÉÍÓÚ ü',png:new Uint8Array(png)};
for(const [count,expected] of [[1,1],[12,1],[13,2]]){const pdf=mod.composeQrPdf(Array.from({length:count},()=>({...item})),jsPDF,fonts);assert.equal(pdf.getNumberOfPages(),expected);assert.equal(pdf.internal.pageSize.getWidth(),595.3);assert.match(pdf.output(),/^%PDF/);}
assert.equal(mod.composeQrPdf([item,{...item,seccion:'B'},{...item,anio:2027}],jsPDF,fonts).getNumberOfPages(),3);
assert.throws(()=>mod.composeQrPdf([],jsPDF,fonts));
const long={...item,name:'María José Muñoz Pérez de los Ángeles '.repeat(2)};
assert.equal(mod.composeQrPdf(Array.from({length:12},()=>long),jsPDF,fonts).getNumberOfPages(),1);
await mkdir(new URL('../../.temp/',import.meta.url),{recursive:true});
await writeFile(new URL('../../.temp/qr-ficticio.pdf',import.meta.url),new Uint8Array(mod.composeQrPdf([item],jsPDF,fonts).output('arraybuffer')));
console.log('PASS PDF: 1/12/13 tarjetas, grupos/años, A4, nombres españoles y largos, PDF ficticio generado.');

// Exercise the real modal handler with controlled services; no network or real QR writes.
const values={'[data-year]':{value:'2026'},'[data-level]':{value:'1'},'button':{},'[data-progress]':{},'[data-error]':{}};
const modal={body:{querySelector:s=>values[s]},busy(){}};
const catalog={anios:[{id:2026,anio:2026}],anio_vigente_id:2026,niveles:[{id:1,nombre:'Primaria'},{id:2,nombre:'Secundaria'}],grados:[{id:1,nivel_id:1}],secciones:[{id:1,grado_id:1}],secciones_periodos:[{anio_escolar_id:2026,seccion_id:1,estado:1}]};
let generated=0,reads=0,downloads=[],listCalls=[],revoked=false,fail=false;
const state=new Map([[1,{exportable:true,tiene_historial:true,token:'activo-original'}],[2,{exportable:false,tiene_historial:false}],[3,{exportable:false,tiene_historial:true}]]);
const services={studentService:{catalog:async()=>catalog,list:async f=>{listCalls.push(f);return {items:[{id:f.page,estado:'ACTIVO'}],page_size:1,total:3};},detail:async()=>({matriculas:[{anio_escolar_id:2026,seccion_id:1,estado:'MATRICULADO',nivel:'Primaria'}]})},qrService:{student:async id=>{reads++;if(fail)throw new Error('fallo controlado');return {...state.get(id),exportable:revoked?false:state.get(id).exportable,estudiante:{id,estado:'ACTIVO',nombres:'María',apellidos:'Muñoz'}};},manage:async id=>{generated++;state.set(id,{exportable:true,tiene_historial:true,token:'nuevo-estable'});}}};
globalThis.__qrTest={...services,modal,downloads,build:async images=>images};
globalThis.document={createElement:()=>({toBlob:cb=>cb(new Blob([png]))})};
let bulk=await readFile(new URL('../src/components/ui/BulkQr.js',import.meta.url),'utf8');
bulk=bulk.replace(/^import .*;$/gm,'').replace("await import('qrcode')","{default:{toCanvas:async()=>{}}}");
bulk='const {studentService,qrService,modal,downloads,build:buildQrDocument}=globalThis.__qrTest; const createModal=()=>modal; const esc=s=>s; const downloadDocument=b=>downloads.push(b);\n'+bulk;
const {openBulkQr}=await import('data:text/javascript;base64,'+Buffer.from(bulk).toString('base64'));
await openBulkQr({isConnected:true});assert.ok(!modal.body.innerHTML.includes('data-grade'));assert.ok(modal.body.innerHTML.includes('data-level'));
await values.button.onclick();assert.equal(generated,1);assert.equal(downloads[0].length,2);assert.equal(reads,6);assert.ok(listCalls.every(f=>f.nivel_id==='1'&&!('grado_id' in f)));
await values.button.onclick();assert.equal(generated,1);assert.equal(state.get(1).token,'activo-original');assert.equal(downloads[1].length,2);
revoked=true;await values.button.onclick();assert.equal(downloads.length,2);assert.match(values['[data-error]'].textContent,/No hay códigos/);
revoked=false;fail=true;await values.button.onclick();assert.equal(downloads.length,2);assert.equal(values.button.disabled,false);
values['[data-level]'].value='';await values.button.onclick();assert.match(values['[data-error]'].textContent,/nivel académico/);
console.log('PASS flujo real con dobles: generación faltante, reutilización, segunda descarga, paginación filtrada, revocación, errores y nivel obligatorio.');
delete globalThis.__qrTest;delete globalThis.document;
