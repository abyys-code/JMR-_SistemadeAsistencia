import {showNotice} from '../../components/ui/Notice.js';
import { lastAccess } from '../../utils/lastAccess.js';
import { downloadBlob } from '../../utils/download.js';
import { userService } from '../../services/userService.js';
import { authService } from '../../services/authService.js';
import { createCard } from '../../components/ui/Card.js';
import { createModal } from '../../components/ui/Modal.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
import { openUserForm } from './UserForm.js';

export async function renderUsuariosPage(){
  const {roles}=await userService.roles();
  const page=document.createElement('div');page.className='space-y-5';const teachers=false;let number=1,version=0;
  page.innerHTML=`<div class="flex flex-wrap justify-between items-center gap-4"><div><h2 class="text-2xl font-bold">Usuarios y docentes</h2><p class="text-sm text-slate-500 mt-2">Cuentas de acceso y datos personales del personal</p></div><div class="flex flex-wrap gap-2"><button id="users-pdf" class="student-secondary">Descargar PDF</button><button id="new-user" class="student-primary">+ Registrar usuario</button></div></div><p id="users-notice" role="status" class="hidden bg-emerald-50 text-emerald-800 p-4 rounded-xl text-sm"></p><div id="users-stats" class="grid sm:grid-cols-3 gap-4"></div><form id="user-filters" class="grid sm:grid-cols-2 xl:grid-cols-4 gap-3 bg-white border border-slate-200 rounded-xl p-4"><div><label for="users-q" class="text-xs text-slate-500">Buscar</label><input id="users-q" name="q" class="form-input mt-1" maxlength="100" placeholder="Nombre, usuario o documento"></div><div><label for="users-role" class="text-xs text-slate-500">Rol</label><select id="users-role" name="rol_id" class="form-input mt-1"><option value="">Todos</option>${roles.map(r=>`<option value="${r.id}">${esc(r.nombre)}</option>`).join('')}</select></div><div><label for="users-state" class="text-xs text-slate-500">Estado</label><select id="users-state" name="estado" class="form-input mt-1"><option value="">Todos</option><option value="1" selected>Habilitados</option><option value="0">Deshabilitados</option></select></div><div class="flex gap-2 items-end"><button type="submit" class="student-primary">Buscar</button><button id="reset-users" type="button" class="student-secondary">Limpiar</button></div></form><div id="users-list"></div>`;
  const filter=page.querySelector('form');
  page.querySelector('#users-pdf').onclick=async event=>{const button=event.currentTarget;button.disabled=true;try{downloadBlob(await userService.pdf(Object.fromEntries(new FormData(filter)),teachers),teachers?'docentes.pdf':'usuarios.pdf');}catch(error){notice(error.message,true);}finally{button.disabled=false;}};
  const notice=(message,error=false)=>showNotice(page.querySelector('#users-notice'),message,{type:error?'error':'success'});

  async function refresh(){
    const current=++version,list=page.querySelector('#users-list');list.textContent='Consultando cuentas…';list.setAttribute('aria-busy','true');
    try{
      const data=await userService.list({...Object.fromEntries(new FormData(filter)),page:number},teachers);
      if(current!==version)return;number=data.page;
      page.querySelector('#users-stats').innerHTML=[['Total de cuentas',data.resumen.total],['Usuarios habilitados',data.resumen.activos],['Docentes registrados',data.resumen.docentes]].map(([label,value])=>`<div class="bg-white border border-slate-200 rounded-xl p-5"><p class="text-xs text-slate-500">${label}</p><p class="text-2xl font-bold mt-2">${esc(value)}</p></div>`).join('');
      list.innerHTML=createCard({title:teachers ? 'Directorio de docentes' : 'Directorio de usuarios',subtitle:`${data.total} resultados`,content:data.items.length ? `<div class="overflow-x-auto"><table class="w-full text-left text-sm"><thead class="text-xs text-slate-500"><tr><th class="pb-4 pr-4">Usuario</th><th class="pb-4 pr-4">Rol</th><th class="pb-4 pr-4">Asignaciones</th><th class="pb-4 pr-4">Último acceso</th><th class="pb-4">Acciones</th></tr></thead><tbody>${data.items.map(u=>`<tr class="border-t border-slate-100"><td class="py-4 pr-4 min-w-44"><b class="font-medium">${esc(u.nombres)} ${esc(u.apellidos)}</b>${Number(u.estado)!==1?'<span class="inline-block ml-2 rounded bg-slate-100 px-2 py-1 text-xs text-slate-500">'+(Number(u.estado)===2?'Archivado':'Deshabilitado')+'</span>':''}<p class="text-xs text-slate-500 mt-1">${esc(u.username)}</p><p class="text-xs text-slate-400 mt-1">${esc(u.correo || 'Sin correo')}</p></td><td class="pr-4">${esc(u.rol)}</td><td class="pr-4 text-xs">${Number(u.asignaciones)} cursos · ${Number(u.tutorias)} tutorías</td><td class="pr-4 text-xs leading-5">${esc(lastAccess(u.ultimo_acceso_en))}</td><td><div class="flex gap-3 text-xs"><button data-id="${u.id}" data-archived="${Number(u.estado)===2}" data-action="detail" class="text-brand font-semibold">Detalle</button>${Number(u.estado)===2?'':`<button data-id="${u.id}" data-action="edit" class="text-brand font-semibold">Editar</button><button data-id="${u.id}" data-action="state" class="text-rose-600 font-semibold disabled:opacity-40" ${Number(u.id)===authService.getCurrentUser().id ? 'disabled title="No puedes eliminar tu propia cuenta"' : ''}>Eliminar</button>`}${Number(u.estado)!==1?`<button data-id="${u.id}" data-archived="${Number(u.estado)===2}" data-action="activate" class="text-brand font-semibold">Activar</button>`:''}</div></td></tr>`).join('')}</tbody></table></div><div class="flex justify-between gap-3 mt-5 items-center"><span class="text-xs text-slate-500">Página ${data.page} de ${Math.max(1,Math.ceil(data.total/20))}</span><div class="flex gap-2"><button id="prev-users" class="student-secondary" ${data.page<=1 ? 'disabled' : ''}>Anterior</button><button id="next-users" class="student-secondary" ${data.page*20>=data.total ? 'disabled' : ''}>Siguiente</button></div></div>` : '<p class="text-sm text-center text-slate-500 py-10">No se encontraron cuentas con estos filtros.</p>'});
      list.querySelector('#prev-users')?.addEventListener('click',()=>{number--;refresh();});list.querySelector('#next-users')?.addEventListener('click',()=>{number++;refresh();});
    }catch(e){if(current===version){list.replaceChildren();const p=document.createElement('p');p.className='p-4 bg-rose-50 text-rose-700 rounded-xl text-sm';p.textContent=e.message;const b=document.createElement('button');b.className='student-secondary mt-3';b.textContent='Reintentar';b.onclick=refresh;list.append(p,b);page.querySelector('#users-stats').replaceChildren();}}
    finally{if(current===version)list.removeAttribute('aria-busy');}
  }
  function showDetail(data){
    const u=data.usuario,modal=createModal(page,'Detalle de la cuenta');
    const labels={nombres:'Nombres',apellidos:'Apellidos',tipo_documento:'Tipo de documento',numero_documento:'Número de documento',genero:'Sexo',correo:'Correo electrónico',telefono:'Teléfono',username:'Usuario',rol:'Rol'};
    modal.body.innerHTML=`<div class="space-y-5"><dl class="grid sm:grid-cols-2 gap-4 text-sm">${Object.entries(labels).map(([key,label])=>`<div><dt class="text-xs text-slate-500">${label}</dt><dd class="mt-1 break-words">${esc(u[key] || 'Sin información')}</dd></div>`).join('')}</dl><p class="text-sm">Estado: ${Number(u.estado)===1 ? 'Habilitado' : Number(u.estado)===2 ? 'Archivado' : 'Deshabilitado'}</p><section class="border-t border-slate-200 pt-4"><h3 class="font-semibold text-sm mb-3">Asignaciones docentes</h3>${data.asignaciones.length ? data.asignaciones.map(a=>`<p class="rounded-lg bg-slate-50 p-3 mt-2 text-sm">${esc(a.anio)} · ${esc(a.curso)} · ${esc(a.nivel)} · ${esc(a.grado)} ${esc(a.seccion)}</p>`).join('') : '<p class="text-sm text-slate-500">Sin asignaciones registradas.</p>'}</section><section class="border-t border-slate-200 pt-4"><h3 class="font-semibold text-sm mb-3">Tutorías</h3>${data.tutorias.length ? data.tutorias.map(t=>`<p class="rounded-lg bg-slate-50 p-3 mt-2 text-sm">${esc(t.anio)} · ${esc(t.nivel)} · ${esc(t.grado)} ${esc(t.seccion)}</p>`).join('') : '<p class="text-sm text-slate-500">Sin tutorías registradas.</p>'}</section></div>`;
  }
  async function saved(data){
    if(data.requiere_login){authService.clear();window.dispatchEvent(new Event('sigae:logged-out'));return;}
    if(Number(data.usuario.id)===authService.getCurrentUser().id){await authService.restore();window.dispatchEvent(new Event('sigae:profile-updated'));return;}
    notice('Cuenta guardada correctamente.');await refresh();if(page.isConnected)showDetail(data);
  }
  filter.onsubmit=event=>{event.preventDefault();number=1;refresh();};
  page.querySelector('#reset-users').onclick=()=>{filter.reset();number=1;refresh();};
  page.querySelector('#new-user').onclick=()=>openUserForm(page,roles,null,teachers,saved);
  page.querySelector('#users-list').onclick=async event=>{
    const button=event.target.closest('[data-action]');if(!button || button.disabled)return;button.disabled=true;
    const scope=teachers;
    try{
      const data=await (button.dataset.archived==='true'?userService.recovery(button.dataset.id):userService.detail(button.dataset.id,scope));if(!page.isConnected)return;
      if(button.dataset.action==='detail')showDetail(data);
      else if(button.dataset.action==='edit')openUserForm(page,roles,data,scope,saved);
      else if(button.dataset.action==='activate'){
        const modal=createModal(page,'Activar cuenta',false);
        modal.body.innerHTML=`<p class="text-sm">${esc(data.usuario.nombres)} ${esc(data.usuario.apellidos)} · ${esc(data.usuario.username)}</p><p class="text-sm text-slate-500 mt-3">Se habilitará el acceso con la contraseña y el rol actuales. Se conservarán sus datos, tutorías e historial.</p><p role="alert" class="text-sm text-rose-700 mt-3"></p><div class="flex flex-wrap gap-3 mt-5"><button data-confirm class="student-primary">Confirmar activación</button><button data-cancel class="student-secondary">Cancelar</button></div>`;
        modal.body.querySelector('[data-cancel]').onclick=modal.close;
        const confirm=modal.body.querySelector('[data-confirm]');confirm.onclick=async()=>{confirm.disabled=true;modal.busy(true);try{await userService.activate(data.usuario.id,data.revision);modal.busy(false);modal.close();notice('Cuenta activada correctamente.');await refresh();}catch(e){modal.body.querySelector('[role=alert]').textContent=e.message;}finally{confirm.disabled=false;modal.busy(false);}};
      }
      else{
        const modal=createModal(page,'Eliminar cuenta',false);
        modal.body.innerHTML=`<p class="text-sm">${esc(data.usuario.nombres)} ${esc(data.usuario.apellidos)} · ${esc(data.usuario.username)}</p><p class="text-sm text-slate-500 mt-3">Se retirará de la gestión operativa y se bloqueará su acceso. Sus datos, asignaciones y asistencias históricas se conservarán.</p><p role="alert" class="text-sm text-rose-700 mt-3"></p><button class="student-primary mt-5">Confirmar eliminación</button>`;
        const confirm=modal.body.querySelector('button');confirm.onclick=async()=>{confirm.disabled=true;modal.busy(true);try{await userService.archive(data.usuario.id,data.revision,scope);modal.busy(false);modal.close();notice('Cuenta eliminada de la gestión operativa.');await refresh();}catch(e){modal.body.querySelector('[role=alert]').textContent=e.message;}finally{confirm.disabled=false;modal.busy(false);}};
      }
    }catch(e){notice(e.message,true);}finally{button.disabled=false;}
  };
  window.addEventListener('hashchange',()=>{version++;page.querySelectorAll('dialog').forEach(d=>d.close());},{once:true});
  await refresh();return page;
}
export default renderUsuariosPage;
