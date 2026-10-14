/**
 * Vista de Calendario
 */

import { createCard } from '../../components/ui/Card.js';

export function renderCalendarioPage() {
  const container = document.createElement('div');
  container.className = 'space-y-6';

  const content = `
    <div class="text-center py-10 space-y-3">
      <div class="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
        📅
      </div>
      <h4 class="text-base font-semibold text-slate-800">Calendario Escolar y Modalidades</h4>
      <p class="text-xs text-slate-500 max-w-md mx-auto">
        Configuración de jornadas (Presencial, Virtual, Sin clases / Feriados) vinculadas a la tabla <code>calendario_escolar</code>.
      </p>
    </div>
  `;

  container.innerHTML = createCard({
    title: 'Calendario Escolar',
    subtitle: 'Navegación Hash funcional (#/calendario)',
    content
  });

  return container;
}
