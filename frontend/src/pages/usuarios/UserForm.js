import { authService } from '../../services/authService.js';
import { sexOptions } from '../../utils/sexField.js';
import { academicService } from '../../services/academicService.js';
import { userService } from '../../services/userService.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
import { esDniValido, esTextoNoVacio } from '../../utils/validators.js';
import { createModal } from '../../components/ui/Modal.js';

const personFields={nombres:['Nombres',100,true],apellidos:['Apellidos',100,true],tipo_documento:['Tipo de documento',20,true],numero_documento:['Número de documento',20,true],genero:['Sexo',20,false],correo:['Correo electrónico',100,false],telefono:['Teléfono',20,false]};
export function openUserForm(parent,roles,detail,teachers,onSaved) {
  const editing=!!detail, reactivating=!!detail?.reactivating,user=detail?.usuario || {};
  const modal=createModal(parent,`${reactivating?'Reactivar':editing ? 'Editar' : 'Registrar'} ${teachers ? 'docente' : 'usuario'}`);
  const allowedRoles=roles.filter(r=>!teachers || r.nombre.toUpperCase()==='DOCENTE');
  const selectedRoles=allowedRoles.filter(r=>r.nombre.toUpperCase()==='DOCENTE');
  const defaultRole=editing ? user.rol_id : teachers && selectedRoles.length===1 ? selectedRoles[0].id : '';
  const own=editing&&!reactivating&&Number(user.id)===Number(authService.getCurrentUser()?.id);
  let processing=false,lookupVersion=0,selectedPerson=false,lookupTimer=null;
  const personalDraft={};
  modal.body.innerHTML=`<form class="space-y-6"><section><h3 class="text-sm font-semibold mb-4">Datos personales</h3><div class="grid sm:grid-cols-2 gap-4">${Object.entries(personFields).map(([key,[label,max,required]])=>`<div><label for="u-${key}" class="block text-xs text-slate-600 mb-2">${label}${required ? ' *' : ' (opcional)'}</label>${key==='genero'?`<select id="u-${key}" name="${key}" class="form-input">${sexOptions(user[key])}</select>`:`<input id="u-${key}" name="${key}" value="${esc(user[key])}" class="form-input" maxlength="${max}" ${required ? 'required' : ''} type="${key==='correo' ? 'email' : key==='telefono' ? 'tel' : 'text'}">`}</div>`).join('')}</div>${!editing ? '<div class="flex flex-wrap gap-3 mt-4"><button type="button" id="lookup-person" class="student-secondary" hidden>Revisar persona existente</button></div><div id="person-result" class="mt-3 text-sm" role="status"></div>' : detail.persona_compartida ? '<p class="text-sm text-amber-700 mt-4">Esta persona también es estudiante o apoderado. Sus datos compartidos se conservan; puedes editar su cuenta.</p>' : ''}</section>
    <section class="border-t border-slate-200 pt-5"><h3 class="text-sm font-semibold mb-4">Cuenta de acceso</h3><div class="grid sm:grid-cols-2 gap-4"><div><label for="u-username" class="block text-xs mb-2">Usuario *</label><input id="u-username" name="username" class="form-input" maxlength="50" required value="${esc(user.username)}" autocomplete="off"></div><div><label for="u-role" class="block text-xs mb-2">Rol *</label><select id="u-role" name="rol_id" class="form-input" required><option value="">Selecciona un rol</option>${allowedRoles.map(r=>`<option value="${r.id}" ${Number(defaultRole)===Number(r.id) ? 'selected' : ''}>${esc(r.nombre)}</option>`).join('')}</select></div>
    ${own?'<div><label for="u-current-password" class="block text-xs mb-2">Contraseña actual (solo si cambias la contraseña)</label><input id="u-current-password" name="current_password" type="password" autocomplete="current-password" maxlength="1024" class="form-input"></div>':''}<div><label for="u-password" class="block text-xs mb-2">${editing&&!reactivating ? 'Nueva contraseña (opcional)' : 'Nueva contraseña *'}</label><input id="u-password" name="password" type="password" autocomplete="new-password" minlength="6" maxlength="72" class="form-input" ${editing&&!reactivating ? '' : 'required'}></div><div><label for="u-confirm" class="block text-xs mb-2">Confirmar contraseña${editing ? ' (si cambia)' : ' *'}</label><input id="u-confirm" name="password_confirmation" type="password" autocomplete="new-password" maxlength="72" class="form-input" ${editing&&!reactivating ? '' : 'required'}></div></div><p class="text-xs text-slate-500 mt-3">Al menos 6 caracteres, máximo 72 bytes. ${reactivating?'La nueva contraseña invalidará accesos anteriores.':editing ? 'Deja ambos campos vacíos para conservar la contraseña.' : 'La cuenta se creará habilitada.'} La contraseña no se muestra ni se recupera desde el servidor.</p></section>
    <section id="tutor-fields" class="hidden space-y-3 border-t border-slate-200 pt-5"><h3 class="text-sm font-semibold">Tutoría (opcional)</h3><p class="text-xs text-slate-500">Selecciona nivel, año y aula. Se conserva el historial y la tutoría del otro nivel. La reactivación no modifica tutorías.</p><label class="block text-sm">Año escolar<select name="tutor_year" class="form-input mt-1"><option value="">Sin cambios de tutoría</option></select></label><label class="block text-sm">Nivel<select name="tutor_level" class="form-input mt-1"></select></label><label class="block text-sm">Grado y sección<select name="tutor_section" class="form-input mt-1"><option value="">Sin tutoría en este año</option></select></label></section>
    ${teachers ? '<p class="rounded-xl bg-brand-soft p-4 text-sm text-brand">El docente utiliza esta misma cuenta de acceso. Las tutorías existentes se conservan y se consultan en el detalle.</p>' : ''}
    <p id="user-form-error" class="hidden bg-rose-50 text-rose-700 rounded-lg p-3 text-sm" role="alert"></p><div class="flex gap-3 border-t border-slate-200 pt-5"><button class="student-primary" type="submit">${reactivating?'Reactivar cuenta':editing ? 'Guardar cambios' : 'Registrar cuenta'}</button><button class="student-secondary" id="cancel-user" type="button">Cancelar</button></div></form>`;
  const form=modal.body.querySelector('form'), errorEl=modal.body.querySelector('#user-form-error');
  const error=message=>{errorEl.textContent=message;errorEl.classList.toggle('hidden',!message);};
  let tutorCatalog=null;
  const syncRole=()=>{const teacher=!reactivating&&roles.find(r=>String(r.id)===form.elements.rol_id.value)?.nombre.toUpperCase()==='DOCENTE';form.querySelector('#tutor-fields').classList.toggle('hidden',!teacher);};form.elements.rol_id.onchange=syncRole;syncRole();
  const syncTutor=()=>{if(!tutorCatalog)return;const y=form.elements.tutor_year.value;const existing=detail?.tutorias.find(t=>String(t.anio_escolar_id)===y&&!t.finalizado_en&&String(tutorCatalog.niveles.find(n=>n.nombre===t.nivel)?.id)===form.elements.tutor_level.value);form.elements.tutor_section.innerHTML='<option value="">Sin tutoría en este año</option>'+tutorCatalog.secciones.filter(s=>{const g=tutorCatalog.grados.find(g=>Number(g.id)===Number(s.grado_id));return String(g?.nivel_id)===form.elements.tutor_level.value&&tutorCatalog.secciones_periodos.some(p=>Number(p.seccion_id)===Number(s.id)&&String(p.anio_escolar_id)===y&&Number(p.estado)===1);}).map(s=>`<option value="${s.id}">${esc(tutorCatalog.grados.find(g=>Number(g.id)===Number(s.grado_id))?.nombre)} · ${esc(s.nombre)}</option>`).join('');if(existing)form.elements.tutor_section.value=String(existing.seccion_id);};
  form.elements.tutor_year.onchange=form.elements.tutor_level.onchange=syncTutor;
  academicService.catalog().then(c=>{tutorCatalog=c;form.elements.tutor_level.innerHTML=c.niveles.map(n=>`<option value="${n.id}">${esc(n.nombre)}</option>`).join('');form.elements.tutor_year.innerHTML+=[...c.anios_escolares].filter(y=>Number(y.estado)===1).map(y=>`<option value="${y.id}">${esc(y.anio)}</option>`).join('');syncTutor();}).catch(e=>error('No se pudieron cargar las tutorías: '+e.message));
  const lockPerson=value=>Object.keys(personFields).forEach(key=>{const field=form.elements[key];if(!editing&&['tipo_documento','numero_documento'].includes(key))return;if(field.tagName==='SELECT')field.disabled=value;else field.readOnly=value;});
  if (editing && (detail.persona_compartida||reactivating)) lockPerson(true);
  modal.body.querySelector('#cancel-user').onclick=modal.close;
  if(!editing){
    const lookupButton=form.querySelector('#lookup-person'),target=form.querySelector('#person-result');
    const checkDocument=async()=>{const type=form.elements.tipo_documento.value.trim(),document=form.elements.numero_documento.value.trim();if(!type||!document||(type.toUpperCase()==='DNI'&&!esDniValido(document)))return;const version=++lookupVersion;
      try{const {persona}=await userService.person(type,document);if(version!==lookupVersion||!form.isConnected||form.elements.tipo_documento.value.trim()!==type||form.elements.numero_documento.value.trim()!==document)return;
        if(persona&&!persona.usuario_id){lookupButton.hidden=false;target.textContent='Ya existe una persona con este documento. Puedes revisar sus datos antes de crear la cuenta.';}
        else if(persona?.usuario_id){target.textContent='Este documento ya tiene una cuenta. Búscala en el listado de usuarios para consultarla o activarla.';}
      }catch(e){if(version===lookupVersion&&form.isConnected&&e.status===409)target.textContent=e.message;}
    };
    for(const key of ['tipo_documento','numero_documento'])form.elements[key].oninput=()=>{clearTimeout(lookupTimer);lookupVersion++;lookupButton.hidden=true;target.textContent='';lockPerson(false);if(selectedPerson){form.elements.genero.innerHTML=sexOptions(personalDraft.genero);Object.keys(personalDraft).forEach(k=>form.elements[k].value=personalDraft[k]);selectedPerson=false;}lookupTimer=setTimeout(checkDocument,450);};
  }
  modal.body.querySelector('#lookup-person')?.addEventListener('click',async event=>{
    if(processing)return;
    const type=form.elements.tipo_documento.value.trim(), document=form.elements.numero_documento.value.trim();
    if(!type || !document){error('Completa el tipo y número de documento.');return;}
    const button=event.currentTarget,version=++lookupVersion;button.disabled=true;error('');
    const current=()=>version===lookupVersion&&form.isConnected&&form.elements.tipo_documento.value.trim()===type&&form.elements.numero_documento.value.trim()===document;
    try {
      const {persona}=await userService.person(type,document);if(!current())return;const target=modal.body.querySelector('#person-result');
      if(!persona){target.textContent='Persona no encontrada. Se registrará junto con su cuenta.';lockPerson(false);return;}
      target.innerHTML=`<div class="bg-brand-soft border border-brand-border rounded-xl p-4"><b>${esc(persona.nombres)} ${esc(persona.apellidos)}</b><p class="mt-2">${esc(persona.tipo_documento)} ${esc(persona.numero_documento)}</p><p class="mt-2 text-xs">${persona.usuario_id ? 'Esta persona ya tiene una cuenta; consulta o edita esa cuenta.' : 'Puedes reutilizar sus datos sin sobrescribirlos.'}</p>${persona.usuario_id&&Number(persona.usuario_estado)!==1?'<p class="mt-3 text-xs">Activa esta cuenta desde el listado de usuarios, seleccionando Deshabilitados.</p>':''}${!persona.usuario_id ? '<button type="button" class="student-primary mt-3" id="select-person">Usar esta persona</button>' : ''}</div>`;
      target.querySelector('#select-person')?.addEventListener('click',()=>{if(!current())return;Object.keys(personFields).filter(k=>!['tipo_documento','numero_documento'].includes(k)).forEach(k=>personalDraft[k]=form.elements[k].value);selectedPerson=true;button.hidden=true;form.elements.genero.innerHTML=sexOptions(persona.genero);Object.keys(personFields).forEach(key=>form.elements[key].value=persona[key] || '');lockPerson(true);target.textContent='Persona seleccionada. Se conservarán sus datos existentes.';});
    }catch(e){if(current())error(e.message);}finally{button.disabled=false;}
  });
  form.onsubmit=async event=>{
    event.preventDefault();if(processing)return;error('');
    for(const input of form.querySelectorAll('input[required]'))if(!esTextoNoVacio(input.value)){error('Completa los campos obligatorios.');input.focus();return;}
    if(form.elements.tipo_documento.value.trim().toUpperCase()==='DNI' && !esDniValido(form.elements.numero_documento.value)){error('El DNI debe tener ocho dígitos.');return;}
    const password=form.elements.password.value, confirmation=form.elements.password_confirmation.value;
    if(password!==confirmation){error('La confirmación de contraseña no coincide.');return;}
    if(password && (Array.from(password).length<6 || new TextEncoder().encode(password).length>72)){error('La contraseña debe tener al menos 6 caracteres y un máximo de 72 bytes.');return;}
    const persona={};Object.keys(personFields).forEach(key=>persona[key]=form.elements[key].value.trim());
    const data={persona,username:form.elements.username.value.trim(),rol_id:form.elements.rol_id.value};
    if(password&&own&&!form.elements.current_password.value){error('Introduce tu contraseña actual.');return;}
    if(password&&own)data.current_password=form.elements.current_password.value;
    if(password){data.password=password;data.password_confirmation=confirmation;}
    if(editing)data.revision=detail.revision;
    if(!reactivating&&form.elements.tutor_year.value&&roles.find(r=>String(r.id)===data.rol_id)?.nombre.toUpperCase()==='DOCENTE')data.tutoria={anio_escolar_id:form.elements.tutor_year.value,nivel_id:form.elements.tutor_level.value,seccion_id:form.elements.tutor_section.value||null};
    processing=true;modal.busy(true);const buttons=[...form.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
    const submit=form.querySelector('[type=submit]');submit.textContent='Guardando…';
    try{const result=reactivating?await userService.reactivate(user.id,data):editing ? await userService.update(user.id,data,teachers) : await userService.create(data,teachers);modal.busy(false);modal.close();await onSaved(result);}
    catch(e){error(e.message+(e.errors?.campos?.length ? ' Campos: '+e.errors.campos.map(key=>personFields[key]?.[0] || key).join(', ')+'.' : ''));}
    finally{processing=false;modal.busy(false);buttons.forEach(b=>b.disabled=false);submit.textContent=reactivating?'Reactivar cuenta':editing ? 'Guardar cambios' : 'Registrar cuenta';}
  };
  return modal;
}
export default openUserForm;
