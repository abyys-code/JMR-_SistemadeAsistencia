import { routes, homeRoute } from './routes.js';
import { authService } from '../services/authService.js';
import { renderLoginPage } from '../pages/auth/LoginPage.js';
import { renderUnlockPage } from '../pages/auth/UnlockPage.js';
import { renderLayout, initLayout } from '../components/layout/Layout.js';
import { updateSidebarActiveLink } from '../components/layout/Sidebar.js';
import { updateHeaderTitle } from '../components/layout/Header.js';
export class HashRouter {
  constructor(rootId) { this.root = document.getElementById(rootId); this.version = 0; this.layoutUser = null; this.dispose = null; }
  async init() {
    this.root.textContent = 'Conectando con SIGAE…';
    let error = '';
    try { await authService.restore(); } catch (e) { error = e.message; }
    window.addEventListener('hashchange', () => this.handleRouting());
    window.addEventListener('sigae:profile-updated', () => { this.layoutUser=null; this.handleRouting(); });
    window.addEventListener('sigae:station-locked',async()=>{try{await authService.restore();this.handleRouting();}catch{this.showLogin('No se pudo comprobar la sesión.');}});
    for (const name of ['sigae:unauthorized', 'sigae:logged-out']) window.addEventListener(name, () => {
      authService.clear(); this.showLogin(name === 'sigae:unauthorized' ? 'Tu sesión terminó. Inicia sesión nuevamente.' : '');
    });
    if (error) this.showLogin(error); else this.handleRouting();
  }
  showLogin(message = '') {
    this.dispose?.(); this.dispose=null;
    this.version++; this.layoutUser = null;
    history.replaceState(null, '', '#/auth/login'); document.title = 'Iniciar sesión - SIGAE';
    this.root.replaceChildren(renderLoginPage(() => { location.hash = homeRoute(authService.getCurrentUser()); }, message));
  }
  async handleRouting() {
    this.dispose?.(); this.dispose=null;
    if (!authService.isAuthenticated()) { this.showLogin(); return; }
    if (!location.hash || location.hash === '#/' || location.hash === '#/auth/login') { location.hash = homeRoute(authService.getCurrentUser()); return; }
    const user = authService.getCurrentUser();
    if(user.rol==='DOCENTE'&&location.hash==='#/asistencias'){history.replaceState(null,'','#/mis-secciones');}
    const requested=routes.find(r=>r.path===location.hash);
    if(user.rol==='AUXILIAR'&&user.qr_locked&&requested?.path!=='#/control-qr'){
      this.version++;this.layoutUser=null;document.title='Confirmar contraseña - SIGAE';
      const page=renderUnlockPage(()=>this.handleRouting());this.root.replaceChildren(page);this.dispose=()=>page.dispose?.();page.mount();return;
    }
    if(requested?.standalone && requested.roles.includes(user.rol)){
      this.layoutUser=null;const version=++this.version;document.title=`${requested.title} - SIGACE`;this.root.textContent='Consultando control de ingreso…';
      try{const page=await requested.render();if(version===this.version){this.root.replaceChildren(page);this.dispose=()=>page.dispose?.();page.mount?.();}else page.dispose?.();}
      catch(error){if(version===this.version)this.message(this.root,'No se pudo abrir el control de ingreso',error.message);}return;
    }
    if (this.layoutUser !== `${user.id}:${user.rol}`) {
      this.root.innerHTML = renderLayout(); initLayout(); this.layoutUser = `${user.id}:${user.rol}`;
    }
    const view = document.getElementById('app-view-container');
    const route = routes.find(r => r.path === location.hash);
    const version = ++this.version;
    updateSidebarActiveLink(location.hash);
    const title = route?.title || 'Página no encontrada'; updateHeaderTitle(title); document.title = `${title} - SIGAE`;
    if (!route) { this.message(view, 'Página no encontrada', 'La dirección no corresponde a una página de SIGAE.'); return; }
    if (!route.roles.includes(user.rol)) { this.message(view, 'Acceso denegado', 'Tu perfil no tiene permiso para acceder a esta sección.'); return; }
    if (!route.render) { this.message(view, 'Disponible en una próxima fase', 'Este módulo está previsto para tu perfil. Sus operaciones aún no están implementadas.'); return; }
    view.textContent = 'Consultando información…'; view.setAttribute('aria-busy', 'true');
    try {
      const page = await route.render();
      if (version === this.version) {view.replaceChildren(page);this.dispose=()=>page.dispose?.();page.mount?.();}else page.dispose?.();
    } catch (error) {
      if (version === this.version) {
        this.message(view, 'No se pudieron cargar los datos', error.message);
        const retry = document.createElement('button'); retry.className = 'mt-4 text-[#6356d8] font-semibold'; retry.textContent = 'Reintentar'; retry.onclick = () => this.handleRouting(); view.append(retry);
      }
    } finally { if (version === this.version) view.removeAttribute('aria-busy'); }
  }
  message(view, title, message) {
    view.replaceChildren(); const section = document.createElement('section'); section.className = 'rounded-xl border border-slate-200 bg-white p-8';
    const heading = document.createElement('h2'); heading.className = 'font-bold text-xl'; heading.textContent = title;
    const paragraph = document.createElement('p'); paragraph.className = 'mt-3 text-slate-500'; paragraph.textContent = message;
    const link = document.createElement('a'); link.href = homeRoute(authService.getCurrentUser()); link.className = 'block mt-5 text-[#6356d8]'; link.textContent = 'Ir al inicio';
    section.append(heading, paragraph, link); view.append(section);
  }
  navigate(path) { location.hash = path; }
}
