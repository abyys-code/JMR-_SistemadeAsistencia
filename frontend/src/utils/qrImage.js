// La imagen incluye el nombre visible; el QR codifica exclusivamente el token opaco.
export async function createQrImage(data){
  if(!data.exportable||!data.token)throw new Error('No hay un código QR vigente exportable para este estudiante.');
  const {default:QRCode}=await import('qrcode');
  const qr=document.createElement('canvas');await QRCode.toCanvas(qr,data.token,{errorCorrectionLevel:'M',margin:4,scale:16,color:{dark:'#000000',light:'#ffffff'}});
  const name=`${data.estudiante.nombres} ${data.estudiante.apellidos}`.trim();
  const canvas=document.createElement('canvas'),width=Math.max(960,qr.width+120),ctx=canvas.getContext('2d');
  ctx.font='600 34px Arial, sans-serif';const lines=[];let line='';
  for(const word of name.split(/\s+/)){if(ctx.measureText((line?line+' ':'')+word).width<=width-100)line+=(line?' ':'')+word;else{if(line)lines.push(line);line='';for(const char of word){if(ctx.measureText(line+char).width>width-100){lines.push(line);line='';}line+=char;}}}if(line)lines.push(line);
  canvas.width=width;canvas.height=60+qr.height+30+Math.max(1,lines.length)*46+50;
  ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(qr,Math.floor((width-qr.width)/2),60);
  ctx.font='600 34px Arial, sans-serif';ctx.fillStyle='#111111';ctx.textAlign='center';ctx.textBaseline='top';lines.forEach((text,i)=>ctx.fillText(text,width/2,60+qr.height+30+i*46));
  return canvas;
}
export async function downloadQrImage(canvas, student){
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo crear la imagen PNG.')),'image/png'));
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=qrFilename(student);document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
export function qrFilename(student) {
  const name=`${student.nombres} ${student.apellidos}`.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'-').replace(/\s+/g,' ').replace(/[. ]+$/g,'').slice(0,150);
  return `QR-estudiante-${name || 'Sin nombre'}.png`;
}
