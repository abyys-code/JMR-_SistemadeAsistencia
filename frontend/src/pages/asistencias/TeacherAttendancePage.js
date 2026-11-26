import { openStudentDetail } from '../../components/ui/StudentDetail.js';
import { studentService } from '../../services/studentService.js';
import {showNotice} from '../../components/ui/Notice.js';
import {authService} from '../../services/authService.js';
import {cached,read,write,prefix,queue,jobs,run} from '../../services/attendanceSync.js';
import { attendanceService as service } from '../../services/attendanceService.js';
import { createModal } from '../../components/ui/Modal.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
import { formatearFecha } from '../../utils/formatDate.js';

const labels={PRESENTE:'Presente',TARDANZA:'Tardanza',FALTA:'Falta',JUSTIFICADO:'Justificado',PENDIENTE:'Sin registro'};
const tones={PRESENTE:'bg-emerald-50 text-emerald-800',TARDANZA:'bg-amber-50 text-amber-800',FALTA:'bg-rose-50 text-rose-800',JUSTIFICADO:'bg-blue-50 text-blue-800',PENDIENTE:'bg-slate-100 text-slate-600'};
const states=['PRESENTE','TARDANZA','FALTA','JUSTIFICADO'];
const icons={PRESENTE:'✓',TARDANZA:'◷',FALTA:'✕',JUSTIFICADO:'✓'};

export async function renderTeacherAttendancePage(){
  const owner=authService.getCurrentUser().id;
  const catalog=await cached(owner,'catalog',()=>service.catalog()),year=catalog.anios.find(y=>Number(y.id)===Number(catalog.anio_vigente_id));
  const page=document.createElement('section');page.className='space-y-4 min-w-0';
  let groups=[],date=catalog.fecha_actual,busy=false,disposed=false,version=0;
  const drafts=new Map();let persist=Promise.resolve(),localStatus='',pendingStates=new Map();
  const primary=g=>g.contexto.seccion.nivel.toLocaleLowerCase('es')==='primaria';
  const draftKey=()=>prefix(owner)+'draft:'+date;
  function persistDraft(){const key=draftKey(),entries=[...drafts.values()].filter(e=>groups.some(g=>primary(g)&&g.items.some(r=>Number(r.matricula_id)===Number(e.matricula_id))));persist=persist.catch(()=>{}).then(()=>write(key,entries)).then(()=>{if(entries.length)localStatus='Guardado en este dispositivo';if(!disposed)indicator();}).catch(error=>{localStatus='Error de guardado local: '+error.message;if(!disposed)indicator();throw error;});persist.catch(()=>{});}
  async function indicator(){try{const pending=await jobs(owner);if(disposed)return;pendingStates=new Map(pending.filter(r=>r.value.body.fecha===date).flatMap(r=>r.value.body.registros.map(e=>[String(e.matricula_id),e.estado])));page.querySelector('[data-offline]').textContent=pending.length?`${pending.length} pendientes de sincronizar${pending.some(r=>r.value.error)?' · Error: '+pending.find(r=>r.value.error).value.error:''}`:localStatus;render();}catch(error){if(!disposed)page.querySelector('[data-offline]').textContent='Error de almacenamiento local: '+error.message;}}

  page.innerHTML=`<div><h2 class="text-xl font-bold">Mi aula y Mi asistencia</h2><p class="text-sm text-slate-500 mt-1">${year?'Año escolar '+esc(year.anio):'Periodo escolar no disponible'}</p></div><form class="grid sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-white p-4"><label class="text-sm">Fecha<input class="form-input mt-1" type="date" name="fecha" required value="${esc(date)}" ${year?`min="${esc(year.fecha_inicio)}" max="${esc(year.fecha_fin<date?year.fecha_fin:date)}"`:''}></label><label class="text-sm">Estado<select class="form-input mt-1" name="estado"><option value="">Todos</option>${states.map(s=>`<option value="${s}">${labels[s]}</option>`).join('')}</select></label><label class="text-sm">Estudiante<input class="form-input mt-1" name="q" maxlength="100" placeholder="Buscar estudiante"></label><div class="sm:col-span-3 flex flex-wrap gap-2"><button class="student-secondary min-h-11" type="submit">Consultar fecha</button><button class="student-secondary min-h-11" type="button" data-clear>Limpiar búsqueda</button></div></form><p data-message role="status" class="text-sm"></p><div data-summary class="grid grid-cols-2 sm:grid-cols-4 gap-2"></div><p class="text-xs text-slate-600">Para justificar, primero guarda y sincroniza la falta; después ingresa el motivo con conexión.</p><div data-list class="space-y-4"></div><div data-actions class="sticky bottom-2 z-10 rounded-xl border border-slate-200 bg-white p-3 shadow-md space-y-2"><p data-offline role="status" class="text-xs text-slate-600"></p><p data-pending class="text-xs text-slate-600" role="status"></p><button data-save class="student-primary min-h-12 w-full sm:w-auto">Guardar asistencia</button></div>`;
  const form=page.querySelector('form'),list=page.querySelector('[data-list]'),button=page.querySelector('[data-save]');
  const message=(text,error=false)=>showNotice(page.querySelector('[data-message]'),text,{type:error?'error':'success'});
  const editable=(row,group)=>group.permisos.marcar&&row.estudiante_estado==='ACTIVO'&&row.matricula_estado==='MATRICULADO'&&row.estado!=='JUSTIFICADO'&&!row.justificacion_id&&!pendingStates.has(String(row.matricula_id));
  const effective=row=>drafts.get(String(row.matricula_id))?.estado||pendingStates.get(String(row.matricula_id))||row.estado||'PENDIENTE';
  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
  function render(){
    const query=normalize(form.elements.q.value.trim()),filter=form.elements.estado.value,counts=Object.fromEntries(states.map(s=>[s,0]));
    list.innerHTML=groups.map(group=>{
      const c=group.contexto,s=c.seccion;
      const visible=group.items.filter(row=>{const state=effective(row);if(state in counts)counts[state]++;return (!filter||filter===state)&&(!query||normalize(row.nombres+' '+row.apellidos+' '+row.numero_documento).includes(query));});
      return `<section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-5"><h3 class="font-semibold">${esc(s.nivel+' · '+s.grado+' · '+s.nombre)}</h3><p class="text-xs text-slate-500 mt-1">${esc(formatearFecha(date))} · ${group.items.length} estudiantes</p>${!group.permisos.marcar?`<p class="text-sm text-amber-800 mt-3">${esc(group.permisos.motivo)}</p>`:''}<ul class="divide-y divide-slate-100 mt-3">${visible.map(row=>{const id=String(row.matricula_id),state=effective(row),draft=drafts.has(id);return `<li class="py-4 space-y-3"><div class="flex flex-wrap items-center justify-between gap-2"><button type="button" data-student="${row.estudiante_id}" class="text-brand text-sm underline">Ver ficha</button><b class="font-medium text-sm break-words min-w-0">${esc(row.apellidos+', '+row.nombres)}</b><span class="text-xs rounded px-2 py-1 ${tones[state]||tones.PENDIENTE}">${esc(labels[state]||state)}${draft?' · Sin guardar':''}</span></div>${editable(row,group)?`<div class="grid grid-cols-2 sm:grid-cols-4 gap-2" role="group" aria-label="Asistencia de ${esc(row.nombres+' '+row.apellidos)}">${states.map(status=>`<button type="button" data-id="${id}" data-state="${status}" aria-pressed="${state===status}" class="min-h-12 rounded-lg border px-2 sm:px-3 text-sm font-medium ${state===status?'border-brand ring-1 ring-brand '+tones[status]:'border-slate-200 '+tones[status]} disabled:opacity-50" ${busy||(status==='JUSTIFICADO'&&(!primary(group)||row.estado!=='FALTA'||draft||!navigator.onLine))?'disabled':''}><span aria-hidden="true" class="mr-1">${icons[status]}</span>${labels[status]}</button>`).join('')}</div>`:`<p class="text-xs text-slate-500">${row.justificacion_id||row.estado==='JUSTIFICADO'?'Justificación conservada':pendingStates.has(id)?'Pendiente de sincronización; espera la confirmación antes de modificar.':'Solo consulta'}</p>`}</li>`;}).join('')||'<li class="py-5 text-sm text-slate-500">No hay estudiantes con estos filtros.</li>'}</ul></section>`;
    }).join('');
    page.querySelector('[data-summary]').innerHTML=states.map(s=>`<div class="rounded-xl p-3 ${tones[s]}"><span class="text-xs">${labels[s]}</span><b class="block text-xl">${counts[s]}</b></div>`).join('');
    page.querySelector('[data-pending]').textContent=`${drafts.size} marcas sin guardar en todas tus aulas, incluyendo las ocultas por la búsqueda. Los presentes iniciales se registran al guardar.`;
    button.disabled=busy||!drafts.size;button.textContent=busy?'Guardando…':`Guardar asistencia (${drafts.size})`;
  }
  async function load(selectedDate,{automatic=true}={}){
    const current=++version;busy=true;button.disabled=true;form.querySelector('[type=submit]').disabled=true;message('Consultando tus aulas…');
    try{
      const results=await Promise.all(catalog.secciones.map(section=>section.nivel.toLocaleLowerCase('es')==='primaria'?cached(owner,`list:${selectedDate}:${section.id}`,()=>service.list({fecha:selectedDate,seccion_id:section.id})):service.list({fecha:selectedDate,seccion_id:section.id}).catch(error=>{if(error.retryable)return null;throw error;})));const next=results.filter(Boolean);
      if(disposed||current!==version)return;
      groups=next;date=selectedDate;drafts.clear();
      if(automatic&&date===catalog.fecha_actual)for(const group of groups)for(const row of group.items)if(!row.estado&&editable(row,group))drafts.set(String(row.matricula_id),{matricula_id:row.matricula_id,estado:'PRESENTE',revision:row.revision});
      try{const saved=await read(draftKey()),pending=await jobs(owner);for(const entry of saved||[])if(groups.some(g=>primary(g)&&g.items.some(r=>Number(r.matricula_id)===Number(entry.matricula_id)&&editable(r,g))))drafts.set(String(entry.matricula_id),entry);for(const job of pending)if(job.value.body.fecha===date)for(const entry of job.value.body.registros)drafts.delete(String(entry.matricula_id));persistDraft();}catch(error){localStatus='Error de almacenamiento local: '+error.message;}indicator();message(groups.length?'':'No tienes aulas asignadas para el año escolar vigente.');
    }catch(error){if(!disposed){message(error.message,true);form.elements.fecha.value=date;}}
    finally{busy=false;if(!disposed){form.querySelector('[type=submit]').disabled=false;render();}}
  }
  list.onclick=async event=>{
    const detail=event.target.closest('[data-student]');if(detail){detail.disabled=true;try{const data=await studentService.detail(detail.dataset.student);if(!disposed)openStudentDetail(page,data,{studentPhone:true});}catch(error){message(error.message,true);}finally{detail.disabled=false;}return;}

    const mark=event.target.closest('[data-state]');if(!mark||busy)return;
    for(const group of groups){const row=group.items.find(r=>String(r.matricula_id)===mark.dataset.id);if(!row||!editable(row,group))continue;
      if(mark.dataset.state==='JUSTIFICADO'){
        if(!primary(group)||row.estado!=='FALTA'||drafts.has(mark.dataset.id)||pendingStates.has(mark.dataset.id)||!navigator.onLine)return;
        const modal=createModal(page,'Justificar falta',false);
        modal.body.innerHTML=`<p class="text-sm mb-3">${esc(row.nombres+' '+row.apellidos)} · ${esc(formatearFecha(date))}</p><form class="space-y-4"><label class="block text-sm">Motivo de justificación<textarea name="motivo" class="form-input mt-1" maxlength="1000" required></textarea></label><p role="alert" class="text-sm text-rose-700"></p><p class="text-xs text-slate-500">La justificación requiere conexión y se guarda directamente en el servidor.</p><div class="flex gap-2"><button type="button" data-cancel class="student-secondary min-h-11">Cancelar</button><button type="submit" class="student-primary min-h-11">Guardar justificación</button></div></form>`;
        const jf=modal.body.querySelector('form');jf.querySelector('[data-cancel]').onclick=modal.close;
        jf.onsubmit=async e=>{e.preventDefault();if(jf.getAttribute('aria-busy')==='true')return;const reason=jf.elements.motivo.value.trim(),alert=jf.querySelector('[role=alert]');if(!reason){alert.textContent='Introduce el motivo de justificación.';return;}jf.setAttribute('aria-busy','true');for(const el of jf.elements)el.disabled=true;try{await service.save({anio_escolar_id:group.contexto.anio.id,seccion_id:group.contexto.seccion.id,fecha:date,registros:[{matricula_id:row.matricula_id,estado:'JUSTIFICADO',revision:row.revision,motivo:reason}]});modal.close();await load(date,{automatic:false});message('Justificación guardada correctamente.');}catch(error){alert.textContent=error.retryable?'No se pudo confirmar el resultado. Conéctate y consulta la asistencia antes de reintentar.':error.message;}finally{jf.removeAttribute('aria-busy');for(const el of jf.elements)el.disabled=false;}};return;
      }
      if(row.estado===mark.dataset.state)drafts.delete(mark.dataset.id);else drafts.set(mark.dataset.id,{matricula_id:row.matricula_id,estado:mark.dataset.state,revision:row.revision});persistDraft();render();break;}
  };
  form.elements.q.oninput=form.elements.estado.onchange=render;
  form.querySelector('[data-clear]').onclick=()=>{form.elements.q.value='';form.elements.estado.value='';render();};
  form.onsubmit=event=>{
    event.preventDefault();if(busy||!form.reportValidity())return;
    const selectedDate=form.elements.fecha.value;
    if(!drafts.size){load(selectedDate);return;}
    const modal=createModal(page,'Cambios sin guardar',false);
    modal.body.innerHTML='<p class="text-sm">Consultar otra fecha descartará las marcas sin guardar.</p><div class="flex flex-wrap gap-2 mt-5"><button data-cancel class="student-secondary min-h-11">Conservar marcas</button><button data-confirm class="student-primary min-h-11">Descartar y consultar</button></div>';
    modal.body.querySelector('[data-cancel]').onclick=()=>{form.elements.fecha.value=date;modal.close();};
    modal.body.querySelector('[data-confirm]').onclick=()=>{modal.close();drafts.clear();persistDraft();load(selectedDate);};
  };
  button.onclick=()=>{
    if(busy||!drafts.size)return;
    if(form.elements.fecha.value!==date){message('Consulta la fecha seleccionada antes de guardar. Se conservan tus marcas.',true);return;}
    const totals=Object.fromEntries(states.map(s=>[s,0]));for(const entry of drafts.values())totals[entry.estado]++;
    const modal=createModal(page,'Confirmar asistencia',false);
    modal.body.innerHTML=`<p class="text-sm">Se registrarán ${drafts.size} marcas del ${esc(formatearFecha(date))}, incluyendo estudiantes ocultos por los filtros.</p><ul class="text-sm space-y-2 mt-4">${states.map(s=>`<li>${labels[s]}: <b>${totals[s]}</b></li>`).join('')}</ul>${totals.FALTA||totals.TARDANZA?'<p class="text-sm text-amber-800 mt-4">Revisa las faltas y tardanzas antes de confirmar.</p>':''}<div class="flex flex-wrap gap-2 mt-5"><button data-cancel class="student-secondary min-h-11">Cancelar</button><button data-confirm class="student-primary min-h-11">Confirmar y guardar</button></div>`;
    modal.body.querySelector('[data-cancel]').onclick=modal.close;
    modal.body.querySelector('[data-confirm]').onclick=async()=>{
      if(busy)return;modal.close();busy=true;for(const field of form.elements)field.disabled=true;render();let saved=0;
      try{
        for(const group of groups){
          const entries=group.items.map(r=>drafts.get(String(r.matricula_id))).filter(Boolean);
          for(let offset=0;offset<entries.length;offset+=200){
            const batch=entries.slice(offset,offset+200),c=group.contexto;
            if(primary(group)){
              const payload={anio_escolar_id:c.anio.id,seccion_id:c.seccion.id,fecha:date,registros:batch};await persist;
              try{const result=await service.save(payload);saved+=result.guardados;for(const entry of batch){const row=group.items.find(r=>Number(r.matricula_id)===Number(entry.matricula_id));row.estado=entry.estado;}}
              catch(error){if(!error.retryable)throw error;await queue(owner,payload);}
            }else{const result=await service.save({anio_escolar_id:c.anio.id,seccion_id:c.seccion.id,fecha:date,registros:batch});saved+=result.guardados;}
            for(const entry of batch){drafts.delete(String(entry.matricula_id));const row=group.items.find(r=>Number(r.matricula_id)===Number(entry.matricula_id));if(!primary(group))row.estado=entry.estado;}
          }
        }
        persistDraft();await persist;await run();const remaining=await jobs(owner);localStatus=remaining.length?'Hay marcas pendientes de sincronización.':'Sincronizado';await load(date,{automatic:false});message(saved?`${saved} registros guardados correctamente.`:'Marcas confirmadas. El indicador muestra su estado de sincronización.');
      }catch(error){message(`${saved?`${saved} registros ya guardados. `:''}${error.message} Las marcas pendientes se conservan; consulta nuevamente si hubo un cambio simultáneo.`,true);}
      finally{busy=false;if(!disposed){for(const field of form.elements)field.disabled=false;render();}}
    };
  };
  const synced=async()=>{const hadPending=pendingStates.size;await indicator();if(hadPending&&!pendingStates.size&&!drafts.size&&!busy&&!disposed)load(date,{automatic:false});};window.addEventListener('sigae:attendance-sync',synced);
  page.dispose=()=>{window.removeEventListener('sigae:attendance-sync',synced);disposed=true;version++;page.querySelectorAll('dialog').forEach(d=>d.remove());};
  if(year)await load(date);else{message('No hay un único año escolar vigente para el año actual. Solicita revisar la configuración.',true);for(const field of form.elements)field.disabled=true;button.disabled=true;}
  return page;
}
