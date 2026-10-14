import { authService, roleLabels } from '../../services/authService.js';
import { getIcon } from '../../assets/icons/index.js';
import { escapeHtml as esc } from '../../utils/escapeHtml.js';
export function renderHeader() {
  const user = authService.getCurrentUser();
  const initials = user.nombre.split(' ').filter(Boolean).slice(0, 2).map(s => s[0]).join('');
  return `<header class="bg-white border-b border-slate-200 sticky top-0 z-20"><div class="px-4 sm:px-8 h-20 flex items-center justify-between gap-4">
    <div class="flex items-center gap-3"><button id="btn-toggle-sidebar" class="lg:hidden p-2" aria-label="Abrir menú" aria-expanded="false">${getIcon('menu')}</button><div><h1 id="header-page-title" class="text-lg font-semibold">Resumen general</h1><p class="hidden sm:block text-xs text-slate-500 mt-1">Sistema de Gestión de Asistencia Escolar</p></div></div>
    <details class="relative"><summary class="cursor-pointer list-none flex items-center gap-3"><span class="w-10 h-10 grid place-items-center bg-violet-100 text-[#6356d8] rounded-full font-bold">${esc(initials)}</span><span class="hidden sm:block"><b class="block text-sm font-semibold">${esc(user.nombre)}</b><span class="text-xs text-slate-500">${esc(roleLabels[user.rol])}</span></span><span aria-hidden="true">⌄</span></summary><div class="absolute right-0 top-14 w-64 bg-white border border-slate-200 rounded-xl shadow-lg p-4"><p class="font-semibold text-sm">${esc(user.nombre)}</p><p class="text-xs text-slate-500 mt-1">${esc(roleLabels[user.rol])}</p><button id="btn-logout" class="w-full text-left mt-4 text-rose-600 text-sm font-semibold p-2 rounded hover:bg-rose-50">Cerrar sesión</button><p id="logout-error" role="alert" class="text-xs text-rose-600 mt-2"></p></div></details>
    </div></header>`;
}
export function updateHeaderTitle(title) { const el = document.getElementById('header-page-title'); if (el) el.textContent = title; }
export function initHeaderEvents() {
  const button = document.getElementById('btn-logout');
  button.onclick = async () => {
    button.disabled = true; button.textContent = 'Cerrando sesión…';
    try { await authService.logout(); }
    catch (error) { document.getElementById('logout-error')?.replaceChildren(document.createTextNode(error.message)); }
    finally { button.disabled = false; button.textContent = 'Cerrar sesión'; }
  };
}
