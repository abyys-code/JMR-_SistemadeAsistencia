import { institutionLogo } from '../../utils/institution.js';
import { authService } from '../../services/authService.js';
export function renderLoginPage(onLogin, initialError = '') {
  const page = document.createElement('main');
  page.className = 'login-page';
  page.innerHTML = `
    <section class="login-card" aria-labelledby="login-title">
      ${institutionLogo('institution-logo login-logo')}
      <header class="login-heading">
        <p class="login-institution">I.E. Juan María Rejas</p>
        <h1 id="login-title">Sistema de Gestión y Control de Asistencia</h1>
        <p>Ingresa tus credenciales para acceder al sistema</p>
      </header>
      <form class="space-y-5" novalidate>
        <div><label for="username" class="block text-sm font-medium mb-2">Usuario</label><input id="username" name="username" autocomplete="username" maxlength="50" required class="form-input" placeholder="Ingresa tu usuario"></div>
        <div><label for="password" class="block text-sm font-medium mb-2">Contraseña</label><div class="relative"><input id="password" name="password" type="password" autocomplete="current-password" required class="form-input login-password" placeholder="Ingresa tu contraseña"><button type="button" id="toggle-password" aria-label="Mostrar contraseña" aria-pressed="false" class="login-toggle">Mostrar</button></div></div>
        <p id="login-error" role="alert" class="hidden rounded-lg p-3 text-sm bg-rose-50 text-rose-700"></p>
        <button type="submit" class="login-submit">Iniciar sesión →</button>
      </form>
    </section>`;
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
