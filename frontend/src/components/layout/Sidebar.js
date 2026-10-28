import { institutionLogo } from '../../utils/institution.js';
import { routes } from '../../router/routes.js';
import { getIcon } from '../../assets/icons/index.js';
import { authService, roleLabels } from '../../services/authService.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
export function renderSidebar() {
  const user = authService.getCurrentUser();
  return `<div id="sidebar-overlay" class="fixed inset-0 bg-slate-900/50 z-30 hidden lg:hidden"></div>
    <aside id="main-sidebar" class="fixed inset-y-0 left-0 w-64 bg-[#111936] text-slate-300 z-40 -translate-x-full lg:translate-x-0 transition-transform flex flex-col">
    <div class="h-24 px-6 flex items-center gap-3 border-b border-white/10">${institutionLogo('institution-logo sidebar-logo')}<div><b class="text-xl text-white tracking-widest">42036</b><p class="text-[10px] mt-1 text-slate-400">I. E. Juan María Rejas</p></div></div>
    <nav class="flex-1 overflow-y-auto p-4 space-y-1" aria-label="Menú principal"><p class="text-[10px] tracking-widest font-semibold text-slate-500 px-3 py-4">MENÚ PRINCIPAL</p>${routes.filter(r => r.roles.includes(user.rol)).map(r => `<a href="${r.path}" data-nav-path="${r.path}" class="nav-link flex items-center gap-3 px-3 py-3 rounded-lg text-sm hover:bg-white/5">${getIcon(r.icon)}<span>${r.title}${!r.render ? '<small class="block text-[10px] text-slate-400">Próxima fase</small>' : ''}</span></a>`).join('')}</nav>
    <div class="p-5 border-t border-white/10"><p class="text-sm text-white font-medium">${esc(user.nombre)}</p><p class="text-xs text-slate-400 mt-1">${esc(roleLabels[user.rol])}</p></div></aside>`;
}
export function updateSidebarActiveLink(path) {
  document.querySelectorAll('[data-nav-path]').forEach(link => {
    const active = link.dataset.navPath === path;
    link.classList.toggle('bg-[#6356d8]', active); link.classList.toggle('text-white', active);
    if (active) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current');
  });
  closeMobileSidebar();
}
function closeMobileSidebar() {
  document.getElementById('main-sidebar')?.classList.add('-translate-x-full');
  document.getElementById('sidebar-overlay')?.classList.add('hidden');
  document.getElementById('btn-toggle-sidebar')?.setAttribute('aria-expanded', 'false');
}
export function initSidebarEvents() {
  const toggle = document.getElementById('btn-toggle-sidebar');
  toggle.onclick = () => {
    const closed = document.getElementById('main-sidebar').classList.toggle('-translate-x-full');
    document.getElementById('sidebar-overlay').classList.toggle('hidden', closed);
    toggle.setAttribute('aria-expanded', String(!closed));
  };
  document.getElementById('sidebar-overlay').onclick = closeMobileSidebar;
  document.getElementById('main-sidebar').onkeydown = event => { if (event.key === 'Escape') { closeMobileSidebar(); toggle.focus(); } };
}
