import { authService } from '../../services/authService.js';
import { getIcon } from '../../assets/icons/index.js';
export function renderLoginPage(onLogin, initialError = '') {
  const page = document.createElement('main');
  page.className = 'min-h-screen grid md:grid-cols-2 bg-white';
  page.innerHTML = `
    <section class="hidden md:flex flex-col justify-between p-12 lg:p-16 text-white bg-[#111936] relative overflow-hidden">
      <div class="absolute w-96 h-96 rounded-full bg-violet-600/20 blur-3xl -right-32 bottom-16"></div>
      <div class="flex gap-3 items-center"><div class="bg-[#6356d8] p-3 rounded-xl">${getIcon('school')}</div><div><b class="text-2xl tracking-widest">SIGAE</b><p class="text-slate-400 text-sm">Gestión de Asistencia Escolar</p></div></div>
      <div class="relative my-16"><p class="text-violet-300 text-xs tracking-widest font-bold mb-5">I.E. JUAN MARÍA REJAS</p><h1 class="text-4xl lg:text-6xl font-bold tracking-tight leading-tight">Asistencia escolar,<br>clara y oportuna.</h1><p class="text-slate-300 mt-6 leading-relaxed max-w-md">Una plataforma para acompañar cada jornada educativa y consultar la información de nuestra institución.</p><div class="mt-10 border border-white/15 bg-white/5 rounded-2xl p-6"><p class="font-semibold">Cada jornada cuenta</p><p class="text-sm text-slate-400 mt-2">Primaria y Secundaria · Una comunidad conectada</p></div></div>
      <small class="text-slate-400 relative">I.E. Juan María Rejas</small>
    </section>
    <section class="flex items-center justify-center p-6 sm:p-12 min-h-screen"><form class="w-full max-w-md space-y-6" novalidate>
      <div class="md:hidden font-bold tracking-widest text-[#6356d8] text-xl">SIGAE · I.E. Juan María Rejas</div>
      <div><p class="text-xs font-bold tracking-widest text-[#6356d8]">ACCESO SEGURO</p><h2 class="text-3xl font-bold mt-3 tracking-tight">Bienvenido de nuevo</h2><p class="text-slate-500 mt-3 text-sm">Ingresa tus credenciales para acceder al sistema.</p></div>
      <div><label for="username" class="block text-sm font-medium mb-2">Usuario</label><input id="username" name="username" autocomplete="username" maxlength="50" required class="form-input" placeholder="Ingresa tu usuario"></div>
      <div><label for="password" class="block text-sm font-medium mb-2">Contraseña</label><div class="relative"><input id="password" name="password" type="password" autocomplete="current-password" required class="form-input pr-24" placeholder="Ingresa tu contraseña"><button type="button" id="toggle-password" aria-label="Mostrar contraseña" aria-pressed="false" class="absolute right-3 inset-y-0 text-xs text-[#6356d8] font-semibold">Mostrar</button></div></div>
      <p id="login-error" role="alert" class="hidden rounded-lg p-3 text-sm bg-rose-50 text-rose-700"></p>
      <button type="submit" class="w-full bg-[#6356d8] hover:bg-[#5145c0] text-white font-semibold rounded-lg p-3 disabled:opacity-60">Iniciar sesión →</button>
      <p class="text-xs text-slate-400 text-center">Acceso para personal autorizado de la institución</p>
    </form></section>`;
  const form = page.querySelector('form');
  const errorEl = page.querySelector('#login-error');
  const showError = message => { errorEl.textContent = message; errorEl.classList.toggle('hidden', !message); };
  showError(initialError);
  const password = page.querySelector('#password');
  page.querySelector('#toggle-password').onclick = event => {
    const show = password.type === 'password'; password.type = show ? 'text' : 'password';
    event.target.textContent = show ? 'Ocultar' : 'Mostrar'; event.target.setAttribute('aria-pressed', String(show));
    event.target.setAttribute('aria-label', show ? 'Ocultar contraseña' : 'Mostrar contraseña');
  };
  form.onsubmit = async event => {
    event.preventDefault();
    const username = form.elements.username.value.trim();
    if (!username || !password.value) { showError('Completa el usuario y la contraseña.'); (!username ? form.elements.username : password).focus(); return; }
    const button = form.querySelector('[type=submit]'); button.disabled = true; button.textContent = 'Iniciando sesión…'; form.setAttribute('aria-busy', 'true'); showError('');
    try { await authService.login(username, password.value); password.value = ''; onLogin(); }
    catch (error) { showError(error.message); password.value = ''; password.focus(); }
    finally { button.disabled = false; button.textContent = 'Iniciar sesión →'; form.removeAttribute('aria-busy'); }
  };
  return page;
}
export default renderLoginPage;
