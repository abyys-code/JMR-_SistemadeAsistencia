import { studentRecordState } from '../../utils/studentTerminology.js';
import { sexOptions } from '../../utils/sexField.js';
import { studentService } from '../../services/studentService.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
import { createModal } from '../../components/ui/Modal.js';
import { esDniValido, esTextoNoVacio } from '../../utils/validators.js';

const labels = {nombres:'Nombres',apellidos:'Apellidos',tipo_documento:'Tipo de documento',numero_documento:'Número de documento',genero:'Sexo',tiene_discapacidad:'¿Tiene alguna discapacidad?',tipo_discapacidad:'Tipo de discapacidad',correo:'Correo electrónico',telefono:'Teléfono',codigo_estudiante:'Código del estudiante',parentesco:'Parentesco',direccion:'Dirección'};
const limits = {nombres:100,apellidos:100,tipo_documento:20,numero_documento:20,genero:20,correo:100,telefono:20,codigo_estudiante:20,parentesco:50,direccion:255};
function field(prefix, key, value = '', required = true) {
  if(key==='genero')return `<div><label class="block text-xs font-medium text-slate-600 mb-2" for="${prefix}-${key}">Sexo (opcional)</label><select class="form-input" id="${prefix}-${key}" name="${prefix}-${key}">${sexOptions(value)}</select></div>`;
  if (key === 'tipo_documento') {
    const types = [['DNI','DNI'],['CE','Documento de identidad extranjero']];
    if (value && !types.some(([code]) => code === value)) types.push([value,value]);
    return `<div><label class="block text-xs font-medium text-slate-600 mb-2" for="${prefix}-${key}">${labels[key]} *</label><select class="form-input" id="${prefix}-${key}" name="${prefix}-${key}" required>${types.map(([code,label])=>`<option value="${esc(code)}" ${code===(value || 'DNI') ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select></div>`;
  }
  return `<div><label class="block text-xs font-medium text-slate-600 mb-2" for="${prefix}-${key}">${labels[key]}${required ? ' *' : ' (opcional)'}</label><input class="form-input" id="${prefix}-${key}" name="${prefix}-${key}" value="${esc(value)}" maxlength="${limits[key]}" ${required ? 'required' : ''} ${key==='codigo_estudiante' ? 'readonly aria-readonly="true"' : ''} ${key==='telefono' ? 'pattern="[0-9]{9}" inputmode="numeric" title="Exactamente nueve dígitos"' : ''} ${key==='correo' ? 'type="email"' : key==='telefono' ? 'type="tel"' : 'type="text"'} ${key==='tipo_documento' ? 'placeholder="Por ejemplo: DNI"' : ''}></div>`;
}
function options(rows, valueKey = 'id', labelKey = 'nombre', prompt = 'Selecciona') {
  return `<option value="">${prompt}</option>` + rows.map(row => `<option value="${row[valueKey]}">${esc(row[labelKey])}</option>`).join('');
}
export function openStudentForm(parent, catalog, detail, onSaved) {
  const editing = !!detail;
  const student = detail?.estudiante || {};
  const principal = detail?.apoderados.find(a => Number(a.es_principal) === 1) || {};
  const modal = createModal(parent, editing ? 'Editar estudiante y apoderado principal' : 'Registro integral de estudiante');
  const localToday=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const current=detail?.matriculas.find(m=>!m.fecha_fin&&String(m.anio_escolar_id)===String(catalog.anio_vigente_id));
  let selectedGuardian = !!principal.persona_id;
  let guardianGender = principal.genero || null;
  let guardianAddress = principal.direccion ?? null;
  let processing = false;
  modal.body.innerHTML = `<form class="space-y-6" novalidate>
    <div id="form-fields" class="space-y-6">
    <section><h3 class="font-semibold text-sm mb-4">1. Datos del estudiante</h3><div class="grid sm:grid-cols-2 gap-4">${['nombres','apellidos','tipo_documento','numero_documento','genero','correo'].map(key => field('e',key,student[key],!['genero','correo','telefono'].includes(key))).join('')}</div><div class="grid sm:grid-cols-2 gap-4 mt-4"><label class="text-sm">¿Tiene alguna discapacidad?<select name="e-tiene_discapacidad" class="form-input mt-1"><option value="">No especificado</option><option value="1" ${Number(student.tiene_discapacidad)===1?'selected':''}>Sí</option><option value="0" ${student.tiene_discapacidad!=null&&Number(student.tiene_discapacidad)===0?'selected':''}>No</option></select></label><label class="text-sm" id="disability-type">Tipo de discapacidad (opcional)<input name="e-tipo_discapacidad" class="form-input mt-1" maxlength="100" value="${esc(student.tipo_discapacidad||'')}"></label></div></section>
    <section class="border-t border-slate-200 pt-5"><h3 class="font-semibold text-sm mb-4">2. Apoderado principal</h3><label class="flex items-center gap-2 text-sm mb-4"><input type="checkbox" name="include-guardian" ${principal.persona_id?'checked':''}> Registrar o vincular apoderado</label><fieldset id="guardian-fields"><p class="text-xs text-slate-500 mb-4">Busca por tipo y número de documento para reutilizar una persona. Sus datos compartidos se conservan.</p><div class="grid sm:grid-cols-2 gap-4">${['numero_documento','nombres','apellidos','telefono','direccion'].map(key => field('a',key,principal[key],!['correo','direccion'].includes(key))).join('')}</div>
    <input type="hidden" name="a-tipo_documento" value="DNI"><input type="hidden" name="a-correo" value="${esc(principal.correo||'')}"><input type="hidden" name="a-parentesco" value="${esc(principal.parentesco||'Apoderado')}"><div class="flex flex-wrap gap-3 mt-4"><button type="button" id="find-guardian" class="student-secondary">Buscar por documento</button><button type="button" id="change-guardian" class="student-secondary">Cambiar apoderado</button></div><div id="guardian-result" class="mt-3" role="status"></div><label class="flex gap-2 items-center text-sm mt-4"><input type="checkbox" checked disabled> Apoderado principal</label></fieldset></section>
    <section class="border-t border-slate-200 pt-5"><h3 class="font-semibold text-sm mb-4">3. Ubicación académica</h3>${editing ? `<p class="text-sm text-slate-500">Se conserva el historial académico. Un cambio de sección conserva las asistencias anteriores.</p><div class="mt-3 text-sm space-y-2">${detail.matriculas.map(m => `<p>${esc(m.anio)} · ${esc(m.nivel)} · ${esc(m.grado)} ${esc(m.seccion)} · ${m.fecha_fin?'Finalizada hasta '+esc(m.fecha_fin):esc(studentRecordState(m.estado))}</p>`).join('') || '<p>Sin registros académicos.</p>'}</div>${current?`<div class="grid sm:grid-cols-2 gap-4 mt-4"><label class="text-sm">Cambiar sección<select id="change-section" class="form-input mt-1">${catalog.secciones.filter(x=>catalog.secciones_periodos.some(p=>String(p.seccion_id)===String(x.id)&&String(p.anio_escolar_id)===String(current.anio_escolar_id)&&Number(p.estado)===1)).map(x=>{const g=catalog.grados.find(g=>String(g.id)===String(x.grado_id));return `<option value="${x.id}" ${String(x.id)===String(current.seccion_id)?'selected':''}>${esc(catalog.niveles.find(n=>String(n.id)===String(g?.nivel_id))?.nombre)} · ${esc(g?.nombre)} · ${esc(x.nombre)}</option>`;}).join('')}</select></label><label class="text-sm">Fecha efectiva<input id="change-date" type="date" class="form-input mt-1" value="${localToday()}" max="${localToday()}"></label></div>`:''}` : `<div class="grid sm:grid-cols-2 gap-4"><div><label class="block text-xs font-medium mb-2" for="year">Año escolar *</label><select required id="year" class="form-input">${options(catalog.anios.filter(a => a.permite_matricula),'id','anio')}</select></div><div><label class="block text-xs font-medium mb-2" for="level">Nivel educativo *</label><select required id="level" class="form-input">${options(catalog.niveles)}</select></div><div><label class="block text-xs font-medium mb-2" for="grade">Grado *</label><select required id="grade" class="form-input" disabled>${options([])}</select></div><div><label class="block text-xs font-medium mb-2" for="section">Sección *</label><select required id="section" class="form-input" disabled>${options([])}</select></div></div><p class="text-xs text-slate-500 mt-3">El periodo y la sección se registrarán junto con los datos del estudiante.</p>${!catalog.anios.some(a => a.permite_matricula) ? '<p class="text-sm text-amber-700 mt-3">No hay años habilitados para nuevos registros. Configura la estructura académica antes de registrar.</p>' : ''}`}</section>
    </div><section id="confirmation" class="hidden border-t border-slate-200 pt-5"><h3 class="font-semibold mb-4">4. Confirmación</h3><div id="summary" class="space-y-3 text-sm"></div><p class="text-xs text-slate-500 mt-4">Revisa los datos antes de guardar. Toda la operación se confirma en una única transacción.</p></section>
    <p id="student-form-error" role="alert" class="hidden p-3 rounded-lg bg-rose-50 text-rose-700 text-sm"></p><div class="flex flex-wrap gap-3 border-t border-slate-200 pt-5"><button type="button" id="review" class="student-primary">Revisar datos</button><button type="button" id="correct" class="student-secondary hidden">Corregir datos</button><button type="submit" id="save" class="student-primary hidden">${editing ? 'Guardar cambios' : 'Registrar estudiante'}</button><button type="button" id="cancel" class="student-secondary">Cancelar</button></div></form>`;
  const form = modal.body.querySelector('form');
  const get = name => form.elements.namedItem(name);
  const errorEl = modal.body.querySelector('#student-form-error');
  const error = message => { errorEl.textContent = message; errorEl.classList.toggle('hidden',!message); };
  const setSelected = selected => {
    selectedGuardian = selected;
    for (const key of ['nombres','apellidos','tipo_documento','numero_documento','telefono','correo']) { const control=get(`a-${key}`); if(control.tagName==='SELECT') control.disabled=selected; else control.readOnly=selected; }
    get('a-telefono').required = !selected;
  };
  setSelected(selectedGuardian);
  const guardianToggle=get('include-guardian'),guardianFields=form.querySelector('#guardian-fields');
  const syncGuardian=()=>{guardianFields.hidden=!guardianToggle.checked;guardianFields.disabled=!guardianToggle.checked;};guardianToggle.onchange=syncGuardian;syncGuardian();
  const syncDisability=()=>{const enabled=get('e-tiene_discapacidad').value==='1';form.querySelector('#disability-type').hidden=!enabled;if(!enabled)get('e-tipo_discapacidad').value='';};get('e-tiene_discapacidad').onchange=syncDisability;syncDisability();
  if (!editing) {
    const year = modal.body.querySelector('#year');
    if (catalog.anio_vigente_id && catalog.anios.some(a => Number(a.id) === catalog.anio_vigente_id && a.permite_matricula)) year.value = String(catalog.anio_vigente_id);
    const level = modal.body.querySelector('#level'), grade = modal.body.querySelector('#grade'), section = modal.body.querySelector('#section');
    level.onchange = () => { grade.innerHTML = options(catalog.grados.filter(g => String(g.nivel_id) === level.value)); grade.disabled = !level.value; section.innerHTML = options([]); section.disabled = true; };
    year.onchange=()=>{section.innerHTML=options([]);section.disabled=true;grade.value='';};
    grade.onchange = () => { section.innerHTML = options(catalog.secciones.filter(s => String(s.grado_id) === grade.value && catalog.secciones_periodos.some(p=>String(p.seccion_id)===String(s.id)&&String(p.anio_escolar_id)===year.value&&Number(p.estado)===1))); section.disabled = !grade.value; };
  }
  modal.body.querySelector('#change-guardian').onclick = () => { setSelected(false); guardianGender=null;guardianAddress=null; modal.body.querySelector('#guardian-result').textContent='Puedes introducir o buscar otro documento. Los datos actuales no se guardan automáticamente.'; };
  modal.body.querySelector('#find-guardian').onclick = async event => {
    if (processing) return;
    const type = get('a-tipo_documento').value.trim(), number = get('a-numero_documento').value.trim();
    if (!type || !number) { error('Introduce el tipo y número de documento del apoderado.'); return; }
    const button = event.currentTarget; button.disabled=true; error('');
    const result = modal.body.querySelector('#guardian-result');
    try {
      const data = await studentService.guardian(type,number); result.replaceChildren();
      if (!data.persona) { result.textContent='No existe una persona con ese documento. Completa los datos del nuevo apoderado.'; setSelected(false); guardianGender=null;guardianAddress=null; return; }
      const person = data.persona;
      result.innerHTML = `<div class="rounded-xl border border-brand-border bg-brand-soft p-4 text-sm"><b>${esc(person.nombres)} ${esc(person.apellidos)}</b><p class="mt-1">${esc(person.tipo_documento)} ${esc(person.numero_documento)}</p><p class="text-slate-500 mt-1">${esc(person.telefono || 'Sin teléfono')} · ${esc(person.correo || 'Sin correo')}<br>Dirección: ${esc(person.direccion || 'Sin información')}</p><p class="text-xs mt-2">${person.apoderado_id ? 'Apoderado existente' : 'Persona existente; se creará únicamente su registro de apoderado'}</p><button type="button" id="use-guardian" class="student-primary mt-3">Usar estos datos sin modificarlos</button></div>`;
      result.querySelector('#use-guardian').onclick = () => { for (const key of ['nombres','apellidos','tipo_documento','numero_documento','telefono','correo']) get(`a-${key}`).value = person[key] || ''; get('a-direccion').value=person.direccion||'';guardianAddress=person.direccion??null;guardianGender=person.genero; setSelected(true); result.textContent='Persona seleccionada. Se conservarán sus datos compartidos.'; };
    } catch (e) { error(e.message); }
    finally { button.disabled=false; }
  };
  function validate() {
    error('');
    if (!form.reportValidity()) return false;
    for (const input of form.querySelectorAll('input[required]')) {
      if(input.matches(':disabled'))continue;
      if (!esTextoNoVacio(input.value)) { error('Completa todos los campos obligatorios.'); input.focus(); return false; }
    }
    for (const prefix of (guardianToggle.checked?['e','a']:['e'])) {
      if (get(`${prefix}-tipo_documento`).value.trim().toUpperCase()==='DNI' && !esDniValido(get(`${prefix}-numero_documento`).value)) { error('Los documentos DNI deben tener ocho dígitos.'); get(`${prefix}-numero_documento`).focus(); return false; }
    }
    if (guardianToggle.checked && get('e-numero_documento').value.trim() === get('a-numero_documento').value.trim()) { error('El estudiante y su apoderado deben ser personas distintas.'); return false; }
    if (!editing && (!modal.body.querySelector('#grade').value || !modal.body.querySelector('#section').value)) { error('Selecciona el grado y la sección.'); return false; }
    return true;
  }
  function payload() {
    const estudiante={}, apoderado={};
    for (const key of ['nombres','apellidos','tipo_documento','numero_documento','genero','correo']) estudiante[key]=get(`e-${key}`).value.trim();
    for (const key of ['nombres','apellidos','tipo_documento','numero_documento','telefono','correo','parentesco']) apoderado[key]=get(`a-${key}`).value.trim();
    apoderado.direccion=get('a-direccion').value.trim();apoderado.direccion_anterior=guardianAddress;apoderado.es_principal=true; apoderado.genero=guardianGender;
    if(editing)estudiante.codigo_estudiante=student.codigo_estudiante;
    estudiante.telefono=student.telefono||null;estudiante.tiene_discapacidad=get('e-tiene_discapacidad').value===''?null:Number(get('e-tiene_discapacidad').value);estudiante.tipo_discapacidad=get('e-tipo_discapacidad').value.trim()||null;
    const data={estudiante,apoderado:guardianToggle.checked?apoderado:null};
    if (editing){data.revision=detail.revision;if(current&&modal.body.querySelector('#change-section').value!==String(current.seccion_id))data.cambio_seccion={seccion_id:modal.body.querySelector('#change-section').value,fecha_efectiva:modal.body.querySelector('#change-date').value};}
    else data.matricula={anio_escolar_id:modal.body.querySelector('#year').value,nivel_id:modal.body.querySelector('#level').value,grado_id:modal.body.querySelector('#grade').value,seccion_id:modal.body.querySelector('#section').value};
    return data;
  }
  const fields=modal.body.querySelector('#form-fields'), confirmation=modal.body.querySelector('#confirmation'), save=modal.body.querySelector('#save'), review=modal.body.querySelector('#review'), correct=modal.body.querySelector('#correct');
  review.onclick = () => {
    if (!validate()) return;
    const data=payload();
    modal.body.querySelector('#summary').innerHTML = `<div class="rounded-xl bg-slate-50 p-4"><b>Estudiante</b><dl class="mt-3 grid sm:grid-cols-2 gap-2">${Object.entries(data.estudiante).filter(([key])=>key!=='telefono').map(([key,value])=>`<div><dt class="text-xs text-slate-500">${labels[key]}</dt><dd>${esc(key==='tiene_discapacidad'?(value==null?'No especificada':value===1?'Sí':'No'):(value || 'Sin información'))}</dd></div>`).join('')}</dl></div><div class="rounded-xl bg-slate-50 p-4"><b>Apoderado principal</b><dl class="mt-3 grid sm:grid-cols-2 gap-2">${Object.entries(data.apoderado||{}).filter(([key])=>labels[key]).map(([key,value])=>`<div><dt class="text-xs text-slate-500">${labels[key]}</dt><dd>${esc(value || 'Sin información')}</dd></div>`).join('')}</dl></div><div class="rounded-xl bg-slate-50 p-4"><b>Ubicación académica</b><p class="mt-2">${editing ? (data.cambio_seccion?'Nueva sección: '+esc(modal.body.querySelector('#change-section').selectedOptions[0].textContent)+' · Desde '+esc(data.cambio_seccion.fecha_efectiva):'Se conserva todo el historial académico.') : ['#year','#level','#grade','#section'].map(id=>esc(modal.body.querySelector(id).selectedOptions[0]?.textContent)).join(' · ')}</p></div>`;
    fields.classList.add('hidden'); confirmation.classList.remove('hidden'); save.classList.remove('hidden'); correct.classList.remove('hidden'); review.classList.add('hidden'); save.focus();
  };
  correct.onclick = () => { fields.classList.remove('hidden'); confirmation.classList.add('hidden'); save.classList.add('hidden'); correct.classList.add('hidden'); review.classList.remove('hidden'); };
  modal.body.querySelector('#cancel').onclick = modal.close;
  form.onsubmit = async event => {
    event.preventDefault(); if (processing) return;
    if (confirmation.classList.contains('hidden')) { review.click(); return; }
    const data=payload(); processing=true; modal.busy(true); error('');
    const buttons=[...form.querySelectorAll('button')]; buttons.forEach(button=>button.disabled=true); save.textContent='Guardando…';
    try { const result = editing ? await studentService.update(student.id,data) : await studentService.create(data); modal.busy(false); modal.close(); await onSaved(result,editing); }
    catch (e) { error(e.message + (e.errors?.campos?.length ? ` Campos en conflicto: ${e.errors.campos.map(key=>labels[key] || key).join(', ')}.` : '') + (e.status===409 ? ' Puedes corregir los datos; el formulario se conserva.' : '')); }
    finally { processing=false; modal.busy(false); buttons.forEach(button=>button.disabled=false); save.textContent=editing ? 'Guardar cambios' : 'Registrar estudiante'; }
  };
  return modal;
}
export default openStudentForm;
