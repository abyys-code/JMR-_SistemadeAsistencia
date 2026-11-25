import assert from 'node:assert/strict';

import QRCode from 'qrcode';
import {createHash} from 'node:crypto';
import {formatearFecha,formatearFechaHora,fechaISO} from '../src/utils/formatDate.js';
import {qrFilename} from '../src/utils/qrImage.js';
import {buildQrDocument} from '../src/utils/qrDocument.js';
assert.equal(formatearFecha('2026-01-02'),'02/01/2026');
assert.equal(formatearFecha('2026-10-21 00:00:00'),'21/10/2026');
assert.equal(formatearFechaHora('2026-01-02 23:15:01'),'02/01/2026 23:15');
assert.equal(fechaISO('29/02/2024'),'2024-02-29');assert.equal(fechaISO('29/02/2026'),'');
assert.equal(fechaISO('12/31/2026'),'');assert.equal(fechaISO('31/12/2026'),'2026-12-31');
assert.equal(qrFilename({nombres:'José Luis',apellidos:'Quispe / Rojas'}),'QR-estudiante-José Luis Quispe - Rojas.png');

const token='SIGACE1.'+createHash('sha256').update('muestra de impresion QR institucional').digest('hex');
const png=new Uint8Array(await QRCode.toBuffer(token,{errorCorrectionLevel:'M',margin:4,scale:10}));
const names=['José Luis Quispe Rojas','María de los Ángeles Fernández de la Cruz Huamán','Valeria Núñez','Mateo & Lucía <Prueba>'];
const entries=Array.from({length:25},(_,i)=>({name:names[i%names.length]+' '+(i+1),png}));
const doc=await buildQrDocument(entries);assert.ok((await doc.arrayBuffer()).byteLength>1000);
console.log('PASS: fechas sin desplazamiento de día, formato peruano, validación bisiesta, nombre PNG seguro y documento de 25 códigos.');
