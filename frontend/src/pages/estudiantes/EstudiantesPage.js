import { studentMessage } from '../../utils/studentTerminology.js';
import { openStudentDetail } from '../../components/ui/StudentDetail.js';
import {showNotice} from '../../components/ui/Notice.js';
import { downloadBlob } from '../../utils/download.js';
import { openBulkQr } from '../../components/ui/BulkQr.js';
import { formatearFecha, formatearFechaHora } from '../../utils/formatDate.js';
import { studentService } from '../../services/studentService.js';
import { attachStudentQr } from '../../components/ui/StudentQrSection.js';
import { authService } from '../../services/authService.js';
import { createCard } from '../../components/ui/Card.js';
import { createModal } from '../../components/ui/Modal.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
import { openStudentForm } from './StudentForm.js';
import './studentFilters.css';

function choices(rows, label='nombre', empty='Todos') {
  return `<option value="">${empty}</option>` + rows.map(row=>`<option value="${row.id}">${esc(row[label])}</option>`).join('');
}
export async function renderEstudiantesPage() {
  const catalog=await studentService.catalog();
  const admin=authService.getCurrentUser().rol==='ADMINISTRADOR', auxiliary=authService.getCurrentUser().rol==='AUXILIAR';
  const page=document.createElement('div'); page.className='space-y-5';
  let requestVersion=0, pageNumber=1;
  page.innerHTML = `<div class="flex flex-wrap justify-between items-center gap-4"><div><h2 class="text-2xl font-bold">Registro de estudiantes</h2><p class="text-sm text-slate-500 mt-2">Datos personales, apoderados y ubicación académica</p></div>${admin ? '<div class="flex flex-wrap gap-2"><button id="import-students" class="student-secondary">Importar datos</button><button id="bulk-qr" class="student-secondary">Descargar QR activos</button><button id="new-student" class="student-primary">+ Registrar estudiante</button></div>' : '<span class="text-xs text-slate-500">Consulta de estudiantes</span>'}</div><p id="student-notice" role="status" class="hidden rounded-xl p-4 text-sm bg-emerald-50 text-emerald-800"></p>
    <div class="student-filter-panel"><form id="student-filters" ${auxiliary?'class="student-filters-auxiliary"':''}>
      <div><label for="student-query" class="text-xs text-slate-500">Buscar</label><input id="student-query" name="q" class="form-input mt-1" maxlength="100" placeholder="Nombre, documento o código"></div>
      <div><label for="filter-year" class="text-xs text-slate-500">Año escolar</label><select id="filter-year" name="anio_escolar_id" class="form-input mt-1">${choices(catalog.anios,'anio',auxiliary?'Selecciona un año':'Todos los estudiantes')}</select></div>
      ${auxiliary?`<select id="filter-level" name="nivel_id" hidden>${choices(catalog.niveles)}</select>`:`<div><label for="filter-level" class="text-xs text-slate-500">Nivel</label><select id="filter-level" name="nivel_id" class="form-input mt-1">${choices(catalog.niveles)}</select></div>`}
      <div><label for="filter-grade" class="text-xs text-slate-500">Grado</label><select id="filter-grade" name="grado_id" class="form-input mt-1" disabled>${choices([])}</select></div>
      <div><label for="filter-section" class="text-xs text-slate-500">Sección</label><select id="filter-section" name="seccion_id" class="form-input mt-1" disabled>${choices([])}</select></div>
      <div><label for="filter-disability" class="text-xs text-slate-500">Discapacidad</label><select id="filter-disability" name="discapacidad" class="form-input mt-1"><option value="">Todas</option><option value="1">Sí</option><option value="0">No</option><option value="sin_dato">No especificada</option></select></div>
      <div class="student-filter-actions"><button class="student-primary" type="submit">Buscar</button><button class="student-secondary" id="clear-filters" type="button">Limpiar</button></div>
    </form></div><p class="text-xs text-slate-500">${auxiliary?'Consulta de estudiantes de Secundaria del año seleccionado; la ficha muestra su historial académico.':`${catalog.anio_vigente_id ? 'Se seleccionó el único año escolar vigente.' : 'No hay un año escolar vigente inequívoco. Selecciona un periodo para consultar sus estudiantes registrados.'} Sin año seleccionado se muestran todos los estudiantes; consulta el detalle para ver su historial de secciones y años escolares.`}</p><div id="student-list"></div>`;
  const filter=page.querySelector('#student-filters');
  const year=filter.elements.anio_escolar_id, level=filter.elements.nivel_id, grade=filter.elements.grado_id, section=filter.elements.seccion_id;
  if (catalog.anio_vigente_id) year.value=String(catalog.anio_vigente_id);
  level.onchange=()=>{ grade.innerHTML=choices(catalog.grados.filter(g=>String(g.nivel_id)===level.value)); grade.disabled=!level.value; section.innerHTML=choices([]); section.disabled=true; };
  if(auxiliary&&catalog.niveles.length===1){level.value=String(catalog.niveles[0].id);level.onchange();}
  grade.onchange=()=>{ section.innerHTML=choices(catalog.secciones.filter(s=>String(s.grado_id)===grade.value)); section.disabled=!grade.value; };
  const notice=(message,error=false)=>showNotice(page.querySelector('#student-notice'),message,{type:error?'error':'success'});

  async function refresh() {
    const version=++requestVersion;
    const list=page.querySelector('#student-list'); list.setAttribute('aria-busy','true');
    list.textContent='Consultando estudiantes…';
    try {
      const filters=Object.fromEntries(new FormData(filter));
      if (!year.value && ((!auxiliary && level.value) || grade.value || section.value)) throw new Error('Selecciona un año escolar para filtrar por nivel, grado o sección.');
      const data=await studentService.list({...filters,page:pageNumber});
      if (version!==requestVersion) return;
      list.innerHTML=createCard({title:'Padrón de estudiantes',subtitle:`${data.total} resultados`,content:data.items.length ? `<div class="overflow-x-auto"><table class="w-full text-sm text-left"><thead class="text-xs text-slate-500"><tr><th class="pb-4 pr-4">Estudiante</th><th class="pb-4 pr-4">Documento</th><th class="pb-4 pr-4">Registro del periodo</th><th class="pb-4 pr-4">Sexo</th><th class="pb-4">Acciones</th></tr></thead><tbody>${data.items.map(s=>`<tr class="border-t border-slate-100"><td class="py-4 pr-4 min-w-44"><b class="font-medium">${esc(s.apellidos)}, ${esc(s.nombres)}</b><p class="text-xs text-slate-400 mt-1">Código ${esc(s.codigo_estudiante)}</p></td><td class="pr-4 text-xs">${esc(s.tipo_documento)} ${esc(s.numero_documento)}</td><td class="pr-4 text-xs">${s.seccion ? `${esc(s.nivel)} · ${esc(s.grado)} ${esc(s.seccion)}` : 'Consultar detalle'}</td><td class="pr-4"><span class="text-xs rounded px-2 py-1 bg-slate-100 text-slate-600">${esc(s.genero||'Sin información')}</span></td><td><div class="flex gap-3 text-xs"><button data-action="detail" data-id="${s.id}" class="text-brand font-semibold">Detalle</button>${admin ? `<button data-action="edit" data-id="${s.id}" class="text-brand font-semibold">Editar</button><button data-action="deactivate" data-id="${s.id}" class="text-rose-600 font-semibold">Eliminar estudiante</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div><div class="flex justify-between items-center mt-5 gap-3"><span class="text-xs text-slate-500">Página ${data.page} de ${Math.max(1,Math.ceil(data.total/20))}</span><div class="flex gap-2"><button id="previous-page" class="student-secondary" ${data.page<=1 ? 'disabled' : ''}>Anterior</button><button id="next-page" class="student-secondary" ${data.page*20>=data.total ? 'disabled' : ''}>Siguiente</button></div></div>` : '<p class="py-10 text-center text-sm text-slate-500">No se encontraron estudiantes. Prueba otros filtros.</p>'});
      list.querySelector('#previous-page')?.addEventListener('click',()=>{pageNumber--; refresh();});
      list.querySelector('#next-page')?.addEventListener('click',()=>{pageNumber++; refresh();});
    } catch (error) {
      if (version!==requestVersion) return;
      list.replaceChildren(); const text=document.createElement('p'); text.className='p-5 rounded-xl bg-rose-50 text-rose-700 text-sm'; text.textContent=error.message;
      const retry=document.createElement('button'); retry.textContent='Reintentar'; retry.className='student-secondary mt-3'; retry.onclick=refresh; list.append(text,retry);
    } finally { if (version===requestVersion) list.removeAttribute('aria-busy'); }
  }
  filter.onsubmit=event=>{event.preventDefault();pageNumber=1;refresh();};
  page.querySelector('#clear-filters').onclick=()=>{filter.reset();grade.innerHTML=choices([]);grade.disabled=true;section.innerHTML=choices([]);section.disabled=true;if(auxiliary&&catalog.niveles.length===1){level.value=String(catalog.niveles[0].id);level.onchange();}pageNumber=1;refresh();};
  function showDetail(data) {
    const student=data.estudiante,modal=openStudentDetail(page,data);
    let fichaActions=null;
    if(admin){fichaActions=document.createElement('div');const label=document.createElement('p');label.className='text-xs text-slate-500 mb-2';label.textContent='Ficha del estudiante';const button=document.createElement('button');button.className='student-secondary min-h-11';button.textContent='Descargar ficha PDF';const error=document.createElement('p');error.className='text-sm text-rose-700 mt-2';error.setAttribute('role','alert');fichaActions.append(label,button,error);button.onclick=async()=>{button.disabled=true;error.textContent='';try{downloadBlob(await studentService.pdf(student.id),`ficha-estudiante-${student.id}.pdf`);}catch(e){error.textContent=e.message;}finally{button.disabled=false;}};}
    const selectedYear=year.value||catalog.anio_vigente_id;
    const secondary=data.matriculas.some(m=>String(m.anio_escolar_id)===String(selectedYear)&&m.nivel==='Secundaria');
    if(secondary)attachStudentQr(modal.body,student.id,fichaActions,selectedYear);
    else if(fichaActions)modal.body.append(fichaActions);
  }
  page.querySelector('#import-students')?.addEventListener('click',()=>{
    const modal=createModal(page,'Importar estudiantes desde Excel');
    const eligible=catalog.anios.filter(y=>y.permite_matricula);
    modal.body.innerHTML=`<form class="space-y-4"><p class="text-sm text-slate-600">El archivo debe identificar nivel, grado y sección para cada estudiante. Use sección Única solo cuando esté configurada. Guarde documentos y códigos como texto para conservar ceros iniciales. Los estudiantes nuevos requieren código; los apoderados incompletos se informarán sin crear identidades.</p><p class="text-sm text-slate-600">Para apoderados use <code>apoderados_nombres</code>. En <code>tiene_discapacidad_estudiante</code> escriba SI, NO o deje la celda vacía si no se conoce. Complete <code>tipo_discapacidad_estudiante</code> solo cuando sea SI; puede quedar vacío si aún no se conoce el tipo.</p><label class="block text-sm">Año académico<select name="anio_escolar_id" required class="form-input mt-2">${choices(eligible,'anio','Selecciona un año')}</select></label><label class="block text-sm">Archivo Excel<input type="file" name="archivo" accept=".xlsx" required class="form-input mt-2"></label><p role="alert" class="text-sm text-rose-700"></p><div data-result class="text-sm space-y-2"></div><div class="flex gap-2"><button type="submit" class="student-primary">Validar archivo</button><button type="button" data-confirm class="student-primary" hidden>Confirmar importación</button></div></form>`;
    const f=modal.body.querySelector('form'),validate=f.querySelector('[type=submit]'),confirm=f.querySelector('[data-confirm]'),output=f.querySelector('[data-result]');let verified=false,receipt=null;
    const reset=()=>{verified=false;receipt=null;confirm.hidden=true;output.replaceChildren();};f.elements.archivo.onchange=reset;f.elements.anio_escolar_id.onchange=reset;
    async function run(mode){if(!f.reportValidity()||(mode==='confirmar'&&!verified))return;const body=new FormData(f);body.set('modo',mode);if(mode==='confirmar')body.set('validacion',receipt||'');validate.disabled=confirm.disabled=true;f.elements.archivo.disabled=f.elements.anio_escolar_id.disabled=true;modal.busy(true);f.querySelector('[role=alert]').textContent='';
      try{const r=await studentService.import(body);const errors=r.errores||[];const year=eligible.find(y=>String(y.id)===f.elements.anio_escolar_id.value);output.innerHTML=`<p role="status">Año ${esc(year?.anio)} · ${Number(r.total)} registros. ${errors.length} filas con errores.</p>${errors.map(x=>`<p class="text-rose-700">Fila ${Number(x.fila)}: ${esc(studentMessage(x.mensaje))}</p>`).join('')}${r.acciones?`<p>Nuevos: ${Number(r.acciones.nuevo||0)} · Continuidad: ${Number(r.acciones.continuidad||0)} · Ya registrados: ${Number(r.acciones.existente||0)}</p>`:''}${(r.filas||[]).map(x=>`<div class="rounded-lg border border-slate-200 p-3 break-words"><p class="font-medium">Fila ${Number(x.fila)}${x.nombre?' · '+esc(x.nombre):''} · Estudiante: ${esc(x.estudiante)}${x.codigo?' · Código: '+esc(x.codigo):''}</p><p>Ubicación: ${esc(x.ubicacion)} · Apoderado: ${esc(x.apoderado)} · Relación: ${esc(x.relacion)} · Dirección: ${esc(x.direccion)}</p>${(x.avisos||[]).map(a=>`<p class="text-amber-800">${esc(a)}</p>`).join('')}</div>`).join('')}`;receipt=r.validacion||null;verified=mode==='validar'&&!errors.length&&!!receipt;confirm.hidden=!verified;if(mode==='confirmar'&&!errors.length){output.insertAdjacentHTML('beforeend','<p class="text-emerald-700">Importación completada.</p>');await refresh();}}
      catch(err){verified=false;receipt=null;confirm.hidden=true;f.querySelector('[role=alert]').textContent=err.message;output.innerHTML=(err.errors?.filas||[]).map(x=>`<p class="text-rose-700">Fila ${Number(x.fila)}: ${esc(studentMessage(x.mensaje))}</p>`).join('');}finally{validate.disabled=confirm.disabled=false;f.elements.archivo.disabled=f.elements.anio_escolar_id.disabled=false;modal.busy(false);}}
    f.onsubmit=e=>{e.preventDefault();run('validar');};confirm.onclick=()=>run('confirmar');
  });
  async function saved(data, editing) {
    notice(editing ? 'Cambios guardados. Se conservó el historial académico.' : 'Estudiante registrado correctamente.');
    pageNumber=1; await refresh(); if (page.isConnected) showDetail(data);
  }
  page.querySelector('#bulk-qr')?.addEventListener('click',()=>openBulkQr(page));
  page.querySelector('#new-student')?.addEventListener('click',()=>openStudentForm(page,catalog,null,saved));
  page.querySelector('#student-list').onclick=async event=>{
    const button=event.target.closest('[data-action]'); if (!button || button.disabled) return;
    button.disabled=true;
    try {
      const data=await studentService.detail(button.dataset.id,year.value); if (!page.isConnected) return;
      if (button.dataset.action==='detail') showDetail(data);
      else if (button.dataset.action==='edit') {
        if (data.apoderados.filter(a=>Number(a.es_principal)===1).length>1) throw new Error('Este estudiante tiene varios apoderados principales. Revisa el detalle y regulariza las relaciones antes de editar.');
        openStudentForm(page,catalog,data,saved);
      }
      else {
        const modal=createModal(page,'Eliminar estudiante',false);
        modal.body.innerHTML=`<p class="text-sm">${esc(data.estudiante.nombres)} ${esc(data.estudiante.apellidos)} dejará de aparecer en la gestión operativa.</p><p class="text-sm text-slate-500 mt-3">Se conservarán sus datos, apoderados, historial de secciones, asistencias y justificaciones. No se podrá asignar a nuevas secciones ni registrar su asistencia después de eliminarlo.</p><p role="alert" class="text-rose-700 text-sm mt-3"></p><button class="student-primary mt-5">Eliminar estudiante</button>`;
        const confirm=modal.body.querySelector('button'); confirm.onclick=async()=>{
          confirm.disabled=true;modal.busy(true);
          try { await studentService.archive(data.estudiante.id,data.revision); modal.busy(false);modal.close();notice('Estudiante eliminado de la gestión operativa. Su historial permanece intacto.');await refresh(); }
          catch(error) { modal.body.querySelector('[role=alert]').textContent=error.message; }
          finally { confirm.disabled=false;modal.busy(false); }
        };
      }
    } catch(error) { notice(error.message,true); }
    finally { button.disabled=false; }
  };
  window.addEventListener('hashchange',()=>{requestVersion++;page.querySelectorAll('dialog').forEach(d=>d.close());},{once:true});
  await refresh(); return page;
}
export default renderEstudiantesPage;
