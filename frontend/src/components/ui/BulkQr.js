import {studentService} from '../../services/studentService.js';
import {qrService} from '../../services/qrService.js';
import {createModal} from './Modal.js';
import {escapeHtml as esc} from '../../utils/escapeHtml.js';
import {buildQrDocument,downloadDocument} from '../../utils/qrDocument.js';
export async function openBulkQr(parent){
  const modal=createModal(parent,'Códigos QR de estudiantes activos');
  modal.body.textContent='Consultando años escolares…';
  let catalog;try{catalog=await studentService.catalog();}catch(e){modal.body.textContent=e.message;return;}
  modal.body.innerHTML=`<p class="text-sm text-slate-600">Documento Word A4 organizado por nivel, grado y sección. Se conservan los códigos vigentes y se generan únicamente los aún no emitidos.</p><label class="block text-sm mt-4">Año escolar<select data-year class="form-input mt-1">${catalog.anios.map(y=>`<option value="${y.id}">${esc(y.anio)}</option>`).join('')}</select></label><label class="block text-sm mt-4">Grado<select data-grade class="form-input mt-1"><option value="">Todos los grados</option>${catalog.grados.map(g=>`<option value="${g.id}">${esc(catalog.niveles.find(n=>Number(n.id)===Number(g.nivel_id))?.nombre+' · '+g.nombre)}</option>`).join('')}</select></label><p role="status" class="text-sm mt-4" data-progress></p><p role="alert" class="text-sm text-rose-700 mt-3" data-error></p><button class="student-primary mt-5">Generar y descargar Word</button>`;
  if(catalog.anio_vigente_id)modal.body.querySelector('[data-year]').value=String(catalog.anio_vigente_id);
  const button=modal.body.querySelector('button'),progress=modal.body.querySelector('[data-progress]'),error=modal.body.querySelector('[data-error]');
  button.onclick=async()=>{
    button.disabled=true;modal.busy(true);error.textContent='';
    const option=modal.body.querySelector('[data-year]'),grade=modal.body.querySelector('[data-grade]');const yearId=option.value,gradeId=grade.value;option.disabled=true;grade.disabled=true;
    try{
      if(!yearId)throw new Error('Selecciona un año escolar.');
      const active=new Map();let page=1,response;
      do{progress.textContent='Consultando estudiantes activos…';response=await studentService.list({estado:'ACTIVO',anio_escolar_id:yearId,grado_id:gradeId,page});for(const student of response.items)if(student.estado==='ACTIVO')active.set(Number(student.id),student);page++;}while((page-1)*response.page_size<response.total&&response.items.length);
      const {default:QRCode}=await import('qrcode'),images=[],excluded=[];let done=0;
      for(const student of active.values()){
        if(!parent.isConnected)throw new Error('Se interrumpió la descarga al salir de la página.');
        progress.textContent=`Preparando ${++done} de ${active.size}…`;
        try{
          const detail=await studentService.detail(student.id);
          const enrollment=detail.matriculas.find(m=>String(m.anio_escolar_id)===yearId&&m.estado==='MATRICULADO'&&catalog.secciones_periodos.some(p=>String(p.anio_escolar_id)===yearId&&Number(p.seccion_id)===Number(m.seccion_id)&&Number(p.estado)===1));
          if(!enrollment){excluded.push(student);continue;}
          let data=await qrService.student(student.id);
          if(Number(data.estudiante.id)!==Number(student.id))throw new Error('El QR recibido no corresponde al estudiante.');
          if(data.estudiante.estado!=='ACTIVO'){excluded.push(student);continue;}
          if(!data.exportable&&!data.tiene_historial)data=await qrService.manage(student.id,'generar',data.revision);
          // Fetch again: honor removals, QR revocations and concurrent changes before export.
          data=await qrService.student(student.id);
          if(Number(data.estudiante.id)!==Number(student.id))throw new Error('El QR recibido no corresponde al estudiante.');
          if(!data.exportable||data.estudiante.estado!=='ACTIVO'){excluded.push(student);continue;}
          const canvas=document.createElement('canvas');await QRCode.toCanvas(canvas,data.token,{errorCorrectionLevel:'M',margin:4,scale:10,color:{dark:'#000000',light:'#ffffff'}});
          const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo preparar un QR.')),'image/png'));
          images.push({nivel:enrollment.nivel,grado:enrollment.grado,seccion:enrollment.seccion,anio:enrollment.anio,name:`${data.estudiante.nombres} ${data.estudiante.apellidos}`.trim(),png:new Uint8Array(await blob.arrayBuffer())});
        }catch(e){if(e.status===404||e.status===409){excluded.push(student);continue;}throw e;}
      }
      if(!images.length)throw new Error('No hay códigos disponibles. Revisa los estudiantes activos y los códigos desactivados.');
      if(!parent.isConnected)return;
      downloadDocument(buildQrDocument(images));progress.textContent=`Documento preparado: ${images.length} estudiantes.${excluded.length?` Se excluyeron ${excluded.length} registros sin un código vigente; revisa su ficha.`:''}`;
    }catch(e){error.textContent=e.message;progress.textContent='No se completó la descarga. Puedes reintentar; se conservarán los códigos ya emitidos.';}
    finally{button.disabled=false;option.disabled=false;grade.disabled=false;modal.busy(false);}
  };
}
