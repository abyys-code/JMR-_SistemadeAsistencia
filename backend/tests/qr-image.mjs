import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';import {createRequire} from 'node:module';
const require=createRequire(new URL('../../frontend/package.json',import.meta.url));const QRCode=require('qrcode'),{PNG}=require('pngjs'),ZXing=require('@zxing/library');
const f=JSON.parse(await readFile(new URL('../../.temp/student-tests/fixture.json',import.meta.url),'utf8'));assert.match(f.database,/^sigae_test_[a-z0-9_]+$/);
const buffer=process.argv[2]?await readFile(process.argv[2]):await QRCode.toBuffer(f.qr.tokens.Browser,{errorCorrectionLevel:'M',scale:16,margin:4});
const png=PNG.sync.read(buffer);const luminance=new Uint8ClampedArray(png.width*png.height);for(let i=0;i<luminance.length;i++)luminance[i]=(png.data[i*4]+2*png.data[i*4+1]+png.data[i*4+2])/4;
const bitmap=new ZXing.BinaryBitmap(new ZXing.HybridBinarizer(new ZXing.RGBLuminanceSource(luminance,png.width,png.height)));const result=new ZXing.QRCodeReader().decode(bitmap);assert.equal(result.getText(),f.qr.tokens.Browser);assert.match(result.getText(),/^SIGACE1\.[a-f0-9]{64}$/);assert.ok(png.width>=640);
console.log('PASS: PNG de alta resolución decodifica exactamente el token opaco del estudiante seleccionado, sin documentos ni nombres.');
