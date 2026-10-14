/**
 * Vista de Asistencias
 */

import { createCard } from '../../components/ui/Card.js';

export function renderAsistenciasPage() {
  const container = document.createElement('div');
  container.className = 'space-y-6';

  const content = `
    <div class="text-center py-10 space-y-3">
      <div class="w-12 h-12 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
        📋
      </div>
      <h4 class="text-base font-semibold text-slate-800">Módulo de Asistencias</h4>
      <p class="text-xs text-slate-500 max-w-md mx-auto">
        Estructura preparada para la toma docente (Primaria/Virtual) y consulta/modificación de la auxiliar (Secundaria/Justificaciones).
      </p>
    </div>
  `;

  container.innerHTML = createCard({
    title: 'Control y Registro de Asistencias',
    subtitle: 'Navegación Hash funcional (#/asistencias)',
    content
  });

  return container;
}
