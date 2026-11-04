import { authService } from '../../services/authService.js';

export function renderUnlockPage(onUnlocked){
  const page=document.createElement('main');page.className='login-page';
  page.innerHTML='<section class="login-card"><h1 class="text-xl font-semibold">Volver al panel</h1><p class="text-sm text-slate-600 mt-3">Confirma tu contraseña para salir del control de ingreso.</p><form class="space-y-4 mt-5"><label class="block text-sm">Contraseña<input type="password" name="password" class="form-input mt-2" autocomplete="current-password" required></label><p role="alert" class="text-sm text-rose-700"></p><button class="login-submit min-h-12">Desbloquear panel</button></form><a href="#/control-qr" class="student-secondary block text-center mt-4 min-h-11">Continuar en el escáner</a><button data-logout class="text-sm text-rose-700 mt-5 min-h-11">Cerrar sesión</button></section>';
  const form=page.querySelector('form');let busy=false,disposed=false;
  form.onsubmit=async event=>{event.preventDefault();if(busy)return;busy=true;form.querySelector('button').disabled=true;form.querySelector('[role=alert]').textContent='';try{await authService.station(true,form.elements.password.value);if(!disposed)onUnlocked();}catch(error){if(!disposed)form.querySelector('[role=alert]').textContent=error.message;}finally{form.elements.password.value='';busy=false;form.querySelector('button').disabled=false;}};
  page.querySelector('[data-logout]').onclick=async()=>{try{await authService.logout();}catch(error){form.querySelector('[role=alert]').textContent=error.message;}};
  page.mount=()=>form.elements.password.focus();page.dispose=()=>{disposed=true;form.elements.password.value='';};return page;
}
