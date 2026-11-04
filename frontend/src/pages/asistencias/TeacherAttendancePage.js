import { attendanceService as service } from '../../services/attendanceService.js';
import { createModal } from '../../components/ui/Modal.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
import { formatearFecha } from '../../utils/formatDate.js';

const labels={PRESENTE:'Presente',TARDANZA:'Tardanza',FALTA:'Falta',JUSTIFICADO:'Justificado',PENDIENTE:'Sin registro'};
const tones={PRESENTE:'bg-emerald-50 text-emerald-800',TARDANZA:'bg-amber-50 text-amber-800',FALTA:'bg-rose-50 text-rose-800',JUSTIFICADO:'bg-blue-50 text-blue-800',PENDIENTE:'bg-slate-100 text-slate-600'};
const states=['PRESENTE','TARDANZA','FALTA'];

export async function renderTeacherAttendancePage(){
  const catalog=await service.catalog(),year=catalog.anios.find(y=>Number(y.id)===Number(catalog.anio_vigente_id));
  const page=document.createElement('section');page.className='space-y-4 min-w-0';
  let groups=[],date=catalog.fecha_actual,busy=false,disposed=false,version=0;
  const drafts=new Map();
  page.innerHTML=`<div><h2 class="text-xl font-bold">Mi aula y Mi asistencia</h2><p class="text-sm text-slate-500 mt-1">${year?'Año escolar '+esc(year.anio):'Periodo escolar no disponible'}</p></div><form class="grid sm:grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-white p-4"><label class="text-sm">Fecha<input class="form-input mt-1" type="date" name="fecha" required value="${esc(date)}" ${year?`min="${esc(year.fecha_inicio)}" max="${esc(year.fecha_fin<date?year.fecha_fin:date)}"`:''}></label><label class="text-sm">Estado<select class="form-input mt-1" name="estado"><option value="">Todos</option>${states.map(s=>`<option value="${s}">${labels[s]}</option>`).join('')}</select></label><label class="text-sm">Estudiante<input class="form-input mt-1" name="q" maxlength="100" placeholder="Buscar estudiante"></label><div class="sm:col-span-3 flex flex-wrap gap-2"><button class="student-secondary min-h-11" type="submit">Consultar fecha</button><button class="student-secondary min-h-11" type="button" data-clear>Limpiar búsqueda</button></div></form><p data-message role="status" class="text-sm"></p><div data-summary class="grid grid-cols-3 gap-2"></div><div data-list class="space-y-4"></div><div data-actions class="sticky bottom-2 z-10 rounded-xl border border-slate-200 bg-white p-3 shadow-md space-y-2"><p data-pending class="text-xs text-slate-600" role="status"></p><button data-save class="student-primary min-h-12 w-full sm:w-auto">Guardar asistencia</button></div>`;
  const form=page.querySelector('form'),list=page.querySelector('[data-list]'),button=page.querySelector('[data-save]');
  const message=(text,error=false)=>{const el=page.querySelector('[data-message]');el.textContent=text;el.className=error?'text-sm text-rose-700':'text-sm text-emerald-800';el.setAttribute('role',error?'alert':'status');};
  const editable=(row,group)=>group.permisos.marcar&&row.estudiante_estado==='ACTIVO'&&row.matricula_estado==='MATRICULADO'&&row.estado!=='JUSTIFICADO'&&!row.justificacion_id;
  const effective=row=>drafts.get(String(row.matricula_id))?.estado||row.estado||'PENDIENTE';
  const normalize=value=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
  function render(){
    const query=normalize(form.elements.q.value.trim()),filter=form.elements.estado.value,counts=Object.fromEntries(states.map(s=>[s,0]));
    list.innerHTML=groups.map(group=>{
      const c=group.contexto,s=c.seccion;
      const visible=group.items.filter(row=>{const state=effective(row);if(state in counts)counts[state]++;return (!filter||filter===state)&&(!query||normalize(row.nombres+' '+row.apellidos+' '+row.numero_documento).includes(query));});
      return `<section class="rounded-xl border border-slate-200 bg-white p-3 sm:p-5"><h3 class="font-semibold">${esc(s.nivel+' · '+s.grado+' · '+s.nombre)}</h3><p class="text-xs text-slate-500 mt-1">${esc(formatearFecha(date))} · ${group.items.length} estudiantes</p>${!group.permisos.marcar?`<p class="text-sm text-amber-800 mt-3">${esc(group.permisos.motivo)}</p>`:''}<ul class="divide-y divide-slate-100 mt-3">${visible.map(row=>{const id=String(row.matricula_id),state=effective(row),draft=drafts.has(id);return `<li class="py-4 space-y-3"><div class="flex flex-wrap items-center justify-between gap-2"><b class="font-medium text-sm break-words min-w-0">${esc(row.apellidos+', '+row.nombres)}</b><span class="text-xs rounded px-2 py-1 ${tones[state]||tones.PENDIENTE}">${esc(labels[state]||state)}${draft?' · Sin guardar':''}</span></div>${editable(row,group)?`<div class="grid grid-cols-3 gap-2" role="group" aria-label="Asistencia de ${esc(row.nombres+' '+row.apellidos)}">${states.map(status=>`<button type="button" data-id="${id}" data-state="${status}" aria-pressed="${state===status}" class="min-h-12 rounded-lg border px-1 sm:px-3 text-sm ${state===status?'border-violet-500 ring-1 ring-violet-500 '+tones[status]:'border-slate-200'}" ${busy?'disabled':''}>${labels[status]}</button>`).join('')}</div>`:`<p class="text-xs text-slate-500">${row.justificacion_id||row.estado==='JUSTIFICADO'?'Justificación conservada':'Solo consulta'}</p>`}</li>`;}).join('')||'<li class="py-5 text-sm text-slate-500">No hay estudiantes con estos filtros.</li>'}</ul></section>`;
    }).join('');
    page.querySelector('[data-summary]').innerHTML=states.map(s=>`<div class="rounded-xl p-3 ${tones[s]}"><span class="text-xs">${labels[s]}</span><b class="block text-xl">${counts[s]}</b></div>`).join('');
    page.querySelector('[data-pending]').textContent=`${drafts.size} marcas sin guardar en todas tus aulas, incluyendo las ocultas por la búsqueda. Los presentes iniciales se registran al guardar.`;
    button.disabled=busy||!drafts.size;button.textContent=busy?'Guardando…':`Guardar asistencia (${drafts.size})`;
  }
  async function load(selectedDate,{automatic=true}={}){
    const current=++version;busy=true;button.disabled=true;form.querySelector('[type=submit]').disabled=true;message('Consultando tus aulas…');
    try{
      const next=await Promise.all(catalog.secciones.map(section=>service.list({fecha:selectedDate,seccion_id:section.id})));
      if(disposed||current!==version)return;
      groups=next;date=selectedDate;drafts.clear();
      if(automatic&&date===catalog.fecha_actual)for(const group of groups)for(const row of group.items)if(!row.estado&&editable(row,group))drafts.set(String(row.matricula_id),{matricula_id:row.matricula_id,estado:'PRESENTE',revision:row.revision});
      message(groups.length?'':'No tienes aulas asignadas para el año escolar vigente.');
    }catch(error){if(!disposed){message(error.message,true);form.elements.fecha.value=date;}}
    finally{busy=false;if(!disposed){form.querySelector('[type=submit]').disabled=false;render();}}
  }
  list.onclick=event=>{
    const mark=event.target.closest('[data-state]');if(!mark||busy)return;
    for(const group of groups){const row=group.items.find(r=>String(r.matricula_id)===mark.dataset.id);if(!row||!editable(row,group))continue;
      if(row.estado===mark.dataset.state)drafts.delete(mark.dataset.id);else drafts.set(mark.dataset.id,{matricula_id:row.matricula_id,estado:mark.dataset.state,revision:row.revision});render();break;}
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
    modal.body.querySelector('[data-confirm]').onclick=()=>{modal.close();load(selectedDate);};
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
            const result=await service.save({anio_escolar_id:c.anio.id,seccion_id:c.seccion.id,fecha:date,registros:batch});saved+=result.guardados;
            for(const entry of batch){drafts.delete(String(entry.matricula_id));const row=group.items.find(r=>Number(r.matricula_id)===Number(entry.matricula_id));row.estado=entry.estado;}
          }
        }
        await load(date,{automatic:false});message(`${saved} registros guardados correctamente.`);
      }catch(error){message(`${saved?`${saved} registros ya guardados. `:''}${error.message} Las marcas pendientes se conservan; consulta nuevamente si hubo un cambio simultáneo.`,true);}
      finally{busy=false;if(!disposed){for(const field of form.elements)field.disabled=false;render();}}
    };
  };
  page.dispose=()=>{disposed=true;version++;page.querySelectorAll('dialog').forEach(d=>d.remove());};
  if(year)await load(date);else{message('No hay un único año escolar vigente para el año actual. Solicita revisar la configuración.',true);for(const field of form.elements)field.disabled=true;button.disabled=true;}
  return page;
}
