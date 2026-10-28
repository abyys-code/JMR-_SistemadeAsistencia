import {studentService} from '../../services/studentService.js';
import {qrService} from '../../services/qrService.js';
import {createModal} from './Modal.js';
import {buildQrDocument,downloadDocument} from '../../utils/qrDocument.js';
export function openBulkQr(parent){
  const modal=createModal(parent,'Códigos QR de estudiantes activos');
  modal.body.innerHTML='<p class="text-sm text-slate-600">Descarga un documento Word A4 con hasta 12 códigos por página, nombres y espacio para recortar. Se crearán los códigos que todavía no se hayan emitido; los códigos vigentes se conservarán.</p><label class="flex items-start gap-2 text-sm mt-4"><input type="checkbox" data-reissue class="mt-1"><span>Reemitir también los QR desactivados. Se crearán códigos nuevos; los anteriores seguirán sin ser válidos.</span></label><p role="status" class="text-sm mt-4" data-progress></p><p role="alert" class="text-sm text-rose-700 mt-3" data-error></p><button class="student-primary mt-5">Generar y descargar Word</button>';
  const button=modal.body.querySelector('button'),progress=modal.body.querySelector('[data-progress]'),error=modal.body.querySelector('[data-error]');
  button.onclick=async()=>{
    button.disabled=true;modal.busy(true);error.textContent='';
    const option=modal.body.querySelector('[data-reissue]'),reissue=option.checked;option.disabled=true;
    try{
      const active=new Map();let page=1,response;
      do{progress.textContent='Consultando estudiantes activos…';response=await studentService.list({estado:'ACTIVO',page});for(const student of response.items)if(student.estado==='ACTIVO')active.set(Number(student.id),student);page++;}while((page-1)*response.page_size<response.total&&response.items.length);
      const {default:QRCode}=await import('qrcode'),images=[],excluded=[];let done=0;
      for(const student of active.values()){
        if(!parent.isConnected)throw new Error('Se interrumpió la descarga al salir de la página.');
        progress.textContent=`Preparando ${++done} de ${active.size}…`;
        try{
          let data=await qrService.student(student.id);
          if(Number(data.estudiante.id)!==Number(student.id))throw new Error('El QR recibido no corresponde al estudiante.');
          if(data.estudiante.estado!=='ACTIVO'){excluded.push(student);continue;}
          if(!data.exportable&&!data.tiene_historial)data=await qrService.manage(student.id,'generar',data.revision);
          else if(!data.exportable&&!data.qr&&!data.aviso&&reissue)data=await qrService.manage(student.id,'regenerar',data.revision,'Reemisión de QR desactivado para impresión masiva de estudiantes activos');
          // Fetch again: honor removals, QR revocations and concurrent changes before export.
          data=await qrService.student(student.id);
          if(Number(data.estudiante.id)!==Number(student.id))throw new Error('El QR recibido no corresponde al estudiante.');
          if(!data.exportable||data.estudiante.estado!=='ACTIVO'){excluded.push(student);continue;}
          const canvas=document.createElement('canvas');await QRCode.toCanvas(canvas,data.token,{errorCorrectionLevel:'M',margin:4,scale:10,color:{dark:'#000000',light:'#ffffff'}});
          const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo preparar un QR.')),'image/png'));
          images.push({name:`${data.estudiante.nombres} ${data.estudiante.apellidos}`.trim(),png:new Uint8Array(await blob.arrayBuffer())});
        }catch(e){if(e.status===404||e.status===409){excluded.push(student);continue;}throw e;}
      }
      if(!images.length)throw new Error('No hay códigos disponibles. Revisa los estudiantes activos y los códigos desactivados.');
      if(!parent.isConnected)return;
      downloadDocument(buildQrDocument(images));progress.textContent=`Documento preparado: ${images.length} estudiantes.${excluded.length?` Se excluyeron ${excluded.length} registros sin un código vigente; revisa su ficha o la opción de reemisión.`:''}`;
    }catch(e){error.textContent=e.message;progress.textContent='No se completó la descarga. Puedes reintentar; se conservarán los códigos ya emitidos.';}
    finally{button.disabled=false;option.disabled=false;modal.busy(false);}
  };
}
