/**
 * Layout principal del sistema: Estructura contenedora reusable
 */

import { renderHeader, initHeaderEvents } from './Header.js';
import { renderSidebar, initSidebarEvents } from './Sidebar.js';

export function renderLayout() {
  return `
    <div class="min-h-screen bg-[#f5f6fa] flex">
      <!-- Sidebar fijo a la izquierda -->
      ${renderSidebar()}

      <!-- Contenedor Derecho (Header + Contenido de Vista) -->
      <div class="flex-1 flex flex-col lg:pl-64 min-w-0">
        ${renderHeader()}

        <!-- Contenedor dinámico de la página SPA -->
        <main class="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <div id="app-view-container"></div>
        </main>
      </div>
    </div>
  `;
}

export function initLayout() {
  initSidebarEvents();
  initHeaderEvents();
}
