/**
 * Vista de Reportes
 */

import { createCard } from '../../components/ui/Card.js';

export function renderReportesPage() {
  const container = document.createElement('div');
  container.className = 'space-y-6';

  const content = `
    <div class="text-center py-10 space-y-3">
      <div class="w-12 h-12 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
        📊
      </div>
      <h4 class="text-base font-semibold text-slate-800">Generador de Reportes y Exportación</h4>
      <p class="text-xs text-slate-500 max-w-md mx-auto">
        Filtros de asistencia por fecha, grado, sección y estudiante con soporte previsto para exportación a Excel.
      </p>
    </div>
  `;

  container.innerHTML = createCard({
    title: 'Reportes de Asistencia',
    subtitle: 'Navegación Hash funcional (#/reportes)',
    content
  });

  return container;
}
